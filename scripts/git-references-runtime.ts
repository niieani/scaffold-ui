import { lstat, mkdir, readlink, realpath, rename, rm, symlink } from "node:fs/promises";

import type {
  GitReferencesFileSystem,
  GitReferencesProcessRunner,
  RunProcessInput,
  RunProcessResult,
} from "./git-references-ports.ts";

/** Grace period between cooperative termination and forced process-group kill. */
const PROCESS_TERMINATION_GRACE_MILLISECONDS = 250;

/** Identifies filesystem absence without weakening other IO failures. */
function isMissingPathError(error: unknown): boolean {
  return error instanceof Error && "code" in error && error.code === "ENOENT";
}

/** Runs one bounded Bun subprocess and captures all diagnostics. */
async function runBunProcess({
  command,
  cwd,
  timeoutMilliseconds,
}: RunProcessInput): Promise<RunProcessResult> {
  const subprocess = cwd
    ? Bun.spawn([...command], {
        cwd,
        detached: true,
        stderr: "pipe",
        stdout: "pipe",
      })
    : Bun.spawn([...command], {
        detached: true,
        stderr: "pipe",
        stdout: "pipe",
      });
  let timedOut = false;
  let forceKillTimeout: ReturnType<typeof setTimeout> | undefined;
  const killProcessGroup = (signal: NodeJS.Signals): void => {
    try {
      process.kill(-subprocess.pid, signal);
    } catch {
      subprocess.kill(signal);
    }
  };
  const timeout = setTimeout(() => {
    timedOut = true;
    killProcessGroup("SIGTERM");
    forceKillTimeout = setTimeout(() => {
      killProcessGroup("SIGKILL");
    }, PROCESS_TERMINATION_GRACE_MILLISECONDS);
  }, timeoutMilliseconds);
  try {
    const [exitCode, stderr, stdout] = await Promise.all([
      subprocess.exited,
      new Response(subprocess.stderr).text(),
      new Response(subprocess.stdout).text(),
    ]);
    return { exitCode, stderr, stdout, timedOut };
  } finally {
    clearTimeout(timeout);
    if (forceKillTimeout) {
      clearTimeout(forceKillTimeout);
    }
  }
}

/** Real filesystem adapter for the preparation CLI. */
export const nodeGitReferencesFileSystem: GitReferencesFileSystem = {
  createDirectorySymlink: async (target, linkPath) => {
    await symlink(target, linkPath, "dir");
  },
  ensureDirectory: async (path) => {
    await mkdir(path, { recursive: true });
  },
  isSymbolicLink: async (path) => {
    const pathStats = await lstat(path);
    return pathStats.isSymbolicLink();
  },
  pathExists: async (path) => {
    try {
      await lstat(path);
      return true;
    } catch (error) {
      if (isMissingPathError(error)) {
        return false;
      }
      throw error;
    }
  },
  readLink: (path) => readlink(path),
  realPath: (path) => realpath(path),
  removeTree: async (path) => {
    await rm(path, { force: true, recursive: true });
  },
  rename: async (source, target) => {
    await rename(source, target);
  },
};

/** Bounded Bun process adapter for Git and SSH configuration commands. */
export const bunGitReferencesProcessRunner: GitReferencesProcessRunner = {
  run: runBunProcess,
};

import { dirname, isAbsolute, join, relative, resolve, sep } from "node:path";

import {
  normalizeSparsePath,
  type GitReferenceRepositoryConfig,
  type GitReferencesConfig,
} from "./git-references-config.ts";
import type {
  GitReferencesFileSystem,
  GitReferencesProcessRunner,
  RunProcessResult,
} from "./git-references-ports.ts";
import { repositoryUrlsMatch } from "./git-remote-identity.ts";

/** Maximum duration of one Git command before installation fails explicitly. */
const GIT_TIMEOUT_MILLISECONDS = 60_000;

/** Minimal logging surface for preparation status and non-destructive skips. */
export interface GitReferencesLogger {
  info: (message: string) => void;
  warn: (message: string) => void;
}

/** Inputs controlling repository placement and preparation. */
export interface PrepareGitReferencesInput {
  config: GitReferencesConfig;
  externalBaseDirectory?: string;
  fileSystem: GitReferencesFileSystem;
  logger?: GitReferencesLogger;
  processRunner: GitReferencesProcessRunner;
  projectRoot: string;
}

/** One argument-array Git invocation with an optional working directory. */
interface GitCommandInput {
  args: readonly string[];
  cwd?: string;
  processRunner: GitReferencesProcessRunner;
}

/** Repository properties required to make a non-destructive update decision. */
interface ExistingRepositoryState {
  branch: string;
  isDirty: boolean;
  isShallow: boolean;
  originUrl: string;
  sparsePaths: readonly string[];
}

/** Default console-backed logger used by the CLI. */
const consoleLogger: GitReferencesLogger = {
  info: (message) => console.info(message),
  warn: (message) => console.warn(message),
};

/** Formats unknown failures without unsafe assertions. */
function formatUnknownError(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/** Runs a bounded process and raises deterministic failure diagnostics. */
async function runProcess({
  command,
  cwd,
  processRunner,
  timeoutMilliseconds,
}: {
  command: readonly string[];
  cwd?: string;
  processRunner: GitReferencesProcessRunner;
  timeoutMilliseconds: number;
}): Promise<RunProcessResult> {
  const result = await processRunner.run({
    command,
    ...(cwd ? { cwd } : {}),
    timeoutMilliseconds,
  });
  if (result.timedOut) {
    throw new Error(`${command.join(" ")} timed out after ${timeoutMilliseconds}ms`);
  }
  return result;
}

/** Runs Git and raises an explicit failure containing command diagnostics. */
async function runGit({ args, cwd, processRunner }: GitCommandInput): Promise<string> {
  const result = await runProcess({
    command: ["git", ...args],
    ...(cwd ? { cwd } : {}),
    processRunner,
    timeoutMilliseconds: GIT_TIMEOUT_MILLISECONDS,
  });
  if (result.exitCode !== 0) {
    throw new Error(`git ${args.join(" ")} failed (${result.exitCode}): ${result.stderr.trim()}`);
  }
  return result.stdout.trim();
}

/** Reads sparse-checkout directories, treating disabled sparse mode as empty. */
async function readSparsePaths({
  processRunner,
  repositoryPath,
}: {
  processRunner: GitReferencesProcessRunner;
  repositoryPath: string;
}): Promise<string[]> {
  const result = await runProcess({
    command: ["git", "sparse-checkout", "list"],
    cwd: repositoryPath,
    processRunner,
    timeoutMilliseconds: GIT_TIMEOUT_MILLISECONDS,
  });
  if (result.exitCode !== 0) {
    return [];
  }
  return result.stdout
    .split(/\r?\n/gu)
    .map((path) => normalizeSparsePath(path.trim()))
    .filter((path) => path.length > 0)
    .toSorted();
}

/** Reads safety-critical repository state before any update mutation. */
async function readExistingRepositoryState({
  processRunner,
  repositoryPath,
}: {
  processRunner: GitReferencesProcessRunner;
  repositoryPath: string;
}): Promise<ExistingRepositoryState> {
  const run = (args: readonly string[]) => runGit({ args, cwd: repositoryPath, processRunner });
  if ((await run(["rev-parse", "--is-inside-work-tree"])) !== "true") {
    throw new Error(`Reference path is not a Git worktree: ${repositoryPath}`);
  }
  const [branch, dirtyStatus, isShallow, originUrl, sparsePaths] = await Promise.all([
    run(["branch", "--show-current"]),
    run([
      "--no-optional-locks",
      "status",
      "--porcelain=v1",
      "--untracked-files=normal",
      "--ignore-submodules=none",
    ]),
    run(["rev-parse", "--is-shallow-repository"]),
    run(["remote", "get-url", "origin"]),
    readSparsePaths({ processRunner, repositoryPath }),
  ]);
  if (!branch) {
    throw new Error(`Reference repository has detached HEAD: ${repositoryPath}`);
  }
  return {
    branch,
    isDirty: dirtyStatus.length > 0,
    isShallow: isShallow === "true",
    originUrl,
    sparsePaths,
  };
}

/** Compares normalized sparse path sets without declaration-order coupling. */
function sparsePathsMatch({
  actual,
  expected,
}: {
  actual: readonly string[];
  expected: readonly string[];
}): boolean {
  return actual.toSorted().join("\n") === expected.toSorted().join("\n");
}

/** Clones into a temporary sibling and atomically publishes a complete checkout. */
async function cloneReferenceRepository({
  fileSystem,
  processRunner,
  repository,
  targetPath,
}: {
  fileSystem: GitReferencesFileSystem;
  processRunner: GitReferencesProcessRunner;
  repository: GitReferenceRepositoryConfig;
  targetPath: string;
}): Promise<void> {
  await fileSystem.ensureDirectory(dirname(targetPath));
  const temporaryPath = `${targetPath}.clone-${crypto.randomUUID()}`;
  const cloneArguments = [
    "clone",
    "--single-branch",
    "--branch",
    repository.branch,
    "--filter=blob:none",
    "--sparse",
    ...(repository.shallow ? ["--depth", "1"] : []),
    "--",
    repository.url,
    temporaryPath,
  ];
  try {
    await runGit({ args: cloneArguments, processRunner });
    await runGit({
      args: ["sparse-checkout", "set", "--cone", "--", ...repository.sparse],
      cwd: temporaryPath,
      processRunner,
    });
    await fileSystem.rename(temporaryPath, targetPath);
  } catch (error) {
    await fileSystem.removeTree(temporaryPath);
    throw error;
  }
}

/** Validates and updates one existing checkout without touching dirty work. */
async function updateReferenceRepository({
  external,
  logger,
  processRunner,
  repository,
  targetPath,
}: {
  external: boolean;
  logger: GitReferencesLogger;
  processRunner: GitReferencesProcessRunner;
  repository: GitReferenceRepositoryConfig;
  targetPath: string;
}): Promise<void> {
  const state = await readExistingRepositoryState({
    processRunner,
    repositoryPath: targetPath,
  });
  if (
    !(await repositoryUrlsMatch({
      actualUrl: state.originUrl,
      configuredUrl: repository.url,
      processRunner,
    }))
  ) {
    throw new Error(`Reference "${repository.name}" has unexpected origin ${state.originUrl}`);
  }
  if (state.branch !== repository.branch) {
    throw new Error(
      `Reference "${repository.name}" is on branch ${state.branch}; expected ${repository.branch}`,
    );
  }
  if (state.originUrl !== repository.url && external) {
    logger.warn(
      `[git-references] ${repository.name}: equivalent origin URL differs from config; leaving it unchanged`,
    );
  }
  if (state.isShallow !== repository.shallow) {
    if (!external) {
      throw new Error(`Reference "${repository.name}" shallow setting differs from config`);
    }
    logger.warn(
      `[git-references] ${repository.name}: shallow setting differs from config; leaving external checkout unchanged`,
    );
  }
  const sparseMatches = sparsePathsMatch({
    actual: state.sparsePaths,
    expected: repository.sparse.map(normalizeSparsePath),
  });
  if (!sparseMatches) {
    if (!external) {
      throw new Error(`Reference "${repository.name}" sparse checkout differs from config`);
    }
    logger.warn(
      `[git-references] ${repository.name}: sparse checkout differs from config; leaving external checkout unchanged`,
    );
  }
  if (state.isDirty) {
    logger.warn(`[git-references] ${repository.name}: checkout is dirty; skipping update`);
    return;
  }
  await runGit({
    args: ["pull", "--ff-only", "origin", repository.branch],
    cwd: targetPath,
    processRunner,
  });
  logger.info(`[git-references] ${repository.name}: up to date`);
}

/** Creates or validates the ignored project-local link to an external checkout. */
async function ensureExternalLink({
  fileSystem,
  linkPath,
  targetPath,
}: {
  fileSystem: GitReferencesFileSystem;
  linkPath: string;
  targetPath: string;
}): Promise<void> {
  await fileSystem.ensureDirectory(dirname(linkPath));
  if (await fileSystem.pathExists(linkPath)) {
    if (!(await fileSystem.isSymbolicLink(linkPath))) {
      throw new Error(`Reference path exists and is not a symlink: ${linkPath}`);
    }
    const currentTarget = resolve(dirname(linkPath), await fileSystem.readLink(linkPath));
    try {
      if ((await fileSystem.realPath(currentTarget)) !== (await fileSystem.realPath(targetPath))) {
        throw new Error(`Reference "${linkPath}" is an unexpected symlink`);
      }
    } catch (error) {
      throw new Error(
        `Reference "${linkPath}" is an unexpected symlink: ${formatUnknownError(error)}`,
        { cause: error },
      );
    }
    return;
  }
  await fileSystem.createDirectorySymlink(relative(dirname(linkPath), targetPath), linkPath);
}

/** Resolves a path through its nearest existing ancestor and any symlinks. */
async function resolveCanonicalPath({
  fileSystem,
  path,
}: {
  fileSystem: GitReferencesFileSystem;
  path: string;
}): Promise<string> {
  let existingAncestor = path;
  while (!(await fileSystem.pathExists(existingAncestor))) {
    const parent = dirname(existingAncestor);
    if (parent === existingAncestor) {
      throw new Error(`Cannot resolve an existing ancestor for ${path}`);
    }
    existingAncestor = parent;
  }
  return resolve(await fileSystem.realPath(existingAncestor), relative(existingAncestor, path));
}

/** Validates that shared checkouts cannot resolve inside the project tree. */
async function resolveExternalBase({
  externalBaseDirectory,
  fileSystem,
  projectRoot,
}: {
  externalBaseDirectory: string;
  fileSystem: GitReferencesFileSystem;
  projectRoot: string;
}): Promise<string> {
  if (!isAbsolute(externalBaseDirectory)) {
    throw new Error("REFERENCE_REPO must be an absolute path");
  }
  const resolvedExternalBase = resolve(externalBaseDirectory);
  const [canonicalExternalBase, canonicalProjectRoot] = await Promise.all([
    resolveCanonicalPath({ fileSystem, path: resolvedExternalBase }),
    resolveCanonicalPath({ fileSystem, path: projectRoot }),
  ]);
  if (
    resolvedExternalBase === projectRoot ||
    resolvedExternalBase.startsWith(`${projectRoot}${sep}`) ||
    canonicalExternalBase === canonicalProjectRoot ||
    canonicalExternalBase.startsWith(`${canonicalProjectRoot}${sep}`)
  ) {
    throw new Error("REFERENCE_REPO must be outside the project directory");
  }
  return resolvedExternalBase;
}

/** Prepares every configured checkout and optional project-local symlink. */
export async function prepareGitReferences({
  config,
  externalBaseDirectory,
  fileSystem,
  logger = consoleLogger,
  processRunner,
  projectRoot,
}: PrepareGitReferencesInput): Promise<void> {
  const resolvedProjectRoot = resolve(projectRoot);
  const projectReferencesDirectory = join(resolvedProjectRoot, "references");
  const resolvedExternalBase = externalBaseDirectory
    ? await resolveExternalBase({
        externalBaseDirectory,
        fileSystem,
        projectRoot: resolvedProjectRoot,
      })
    : undefined;
  for (const repository of config.repositories) {
    const external = resolvedExternalBase !== undefined;
    const targetPath = join(resolvedExternalBase ?? projectReferencesDirectory, repository.name);
    if (await fileSystem.pathExists(targetPath)) {
      if (!external && (await fileSystem.isSymbolicLink(targetPath))) {
        throw new Error(`Managed reference path must not be a symlink: ${targetPath}`);
      }
      await updateReferenceRepository({
        external,
        logger,
        processRunner,
        repository,
        targetPath,
      });
    } else {
      logger.info(`[git-references] ${repository.name}: cloning`);
      await cloneReferenceRepository({
        fileSystem,
        processRunner,
        repository,
        targetPath,
      });
    }
    if (external) {
      await ensureExternalLink({
        fileSystem,
        linkPath: join(projectReferencesDirectory, repository.name),
        targetPath,
      });
    }
  }
}

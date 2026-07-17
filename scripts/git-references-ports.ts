/** Portable filesystem operations required by Git-reference orchestration. */
export interface GitReferencesFileSystem {
  createDirectorySymlink: (target: string, linkPath: string) => Promise<void>;
  ensureDirectory: (path: string) => Promise<void>;
  isSymbolicLink: (path: string) => Promise<boolean>;
  pathExists: (path: string) => Promise<boolean>;
  readLink: (path: string) => Promise<string>;
  realPath: (path: string) => Promise<string>;
  removeTree: (path: string) => Promise<void>;
  rename: (source: string, target: string) => Promise<void>;
}

/** One process invocation with a mandatory bounded execution time. */
export interface RunProcessInput {
  command: readonly string[];
  cwd?: string;
  timeoutMilliseconds: number;
}

/** Captured process outcome, including whether the runner terminated it. */
export interface RunProcessResult {
  exitCode: number;
  stderr: string;
  stdout: string;
  timedOut: boolean;
}

/** Process execution boundary used by Git-reference orchestration. */
export interface GitReferencesProcessRunner {
  run: (input: RunProcessInput) => Promise<RunProcessResult>;
}

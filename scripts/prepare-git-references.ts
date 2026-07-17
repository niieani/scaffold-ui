import { join, resolve } from "node:path";

import { parseGitReferencesConfig } from "./git-references-config.ts";
import {
  bunGitReferencesProcessRunner,
  nodeGitReferencesFileSystem,
} from "./git-references-runtime.ts";
import { prepareGitReferences } from "./git-references.ts";

/** Formats unknown CLI failures without unsafe assertions. */
function formatUnknownError(error: unknown): string {
  if (error instanceof Error) {
    return error.message;
  }
  return String(error);
}

/** Loads repository config and runs preparation from the package root. */
async function runCli(): Promise<void> {
  const projectRoot = resolve(import.meta.dir, "..");
  const configPath = join(projectRoot, ".config", "git-references.toml");
  const source = await Bun.file(configPath).text();
  const config = parseGitReferencesConfig({ source });
  const externalBaseDirectory = process.env.REFERENCE_REPO;
  await prepareGitReferences({
    config,
    fileSystem: nodeGitReferencesFileSystem,
    ...(externalBaseDirectory ? { externalBaseDirectory } : {}),
    processRunner: bunGitReferencesProcessRunner,
    projectRoot,
  });
}

try {
  await runCli();
} catch (error) {
  console.error(`[git-references] ${formatUnknownError(error)}`);
  process.exitCode = 1;
}

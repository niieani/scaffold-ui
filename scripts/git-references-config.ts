import { isAbsolute } from "node:path";

import { type as arktype } from "arktype";

/** Supported Git-reference configuration version. */
const GIT_REFERENCES_CONFIG_VERSION = 1;

/** Safe generated-checkout name accepted below `references/`. */
const REPOSITORY_NAME_PATTERN = /^[a-z0-9][a-z0-9._-]*$/u;

/** Printable punctuation forbidden anywhere in a Git reference name. */
const FORBIDDEN_REF_CHARACTER_PATTERN = /[~^:?*[\]\\]/u;

/** Sparse-path characters that invoke non-cone or parent traversal semantics. */
const UNSAFE_SPARSE_PATH_PATTERN = /(^|\/)\.\.?($|\/)|[*?[\\]/u;

/** ArkType validator for one raw TOML repository entry. */
const rawRepositoryType = arktype({
  "+": "reject",
  branch: "string",
  name: "string",
  shallow: "boolean",
  sparse: "string[]",
  url: "string",
});

/** ArkType validator for the top-level raw TOML document. */
const rawConfigType = arktype({
  "+": "reject",
  repository: rawRepositoryType.array(),
  version: "1",
});

/** One generated or externally managed Git reference repository. */
export interface GitReferenceRepositoryConfig {
  branch: string;
  name: string;
  shallow: boolean;
  sparse: readonly string[];
  url: string;
}

/** Validated Git-reference configuration consumed by preparation. */
export interface GitReferencesConfig {
  repositories: readonly GitReferenceRepositoryConfig[];
  version: 1;
}

/** Inputs for parsing a TOML configuration string. */
export interface ParseGitReferencesConfigInput {
  source: string;
}

/** Formats unknown parser failures without unsafe assertions. */
function formatUnknownError(error: unknown): string {
  if (error instanceof Error) {
    return error.message;
  }
  return String(error);
}

/** Normalizes configured sparse directories for stable comparisons. */
export function normalizeSparsePath(path: string): string {
  return path.replaceAll(/\/+$/gu, "");
}

/** Applies Git's branch-name constraints before any clone command runs. */
function isValidBranchName(branch: string): boolean {
  const containsControlOrSpace = [...branch].some((character) => {
    const codePoint = character.codePointAt(0);
    return codePoint !== undefined && (codePoint <= 32 || codePoint === 127);
  });
  if (
    branch.length === 0 ||
    branch === "@" ||
    branch.startsWith("-") ||
    branch.startsWith("/") ||
    branch.endsWith("/") ||
    branch.endsWith(".") ||
    branch.includes("//") ||
    branch.includes("..") ||
    branch.includes("@{") ||
    containsControlOrSpace ||
    FORBIDDEN_REF_CHARACTER_PATTERN.test(branch)
  ) {
    return false;
  }
  return branch
    .split("/")
    .every((component) => !component.startsWith(".") && !component.endsWith(".lock"));
}

/** Validates semantic constraints beyond the TOML object shape. */
function validateRepositoryConfig(repository: GitReferenceRepositoryConfig): void {
  if (!REPOSITORY_NAME_PATTERN.test(repository.name)) {
    throw new TypeError(`unsafe repository name "${repository.name}"`);
  }
  if (!isValidBranchName(repository.branch)) {
    throw new TypeError(`unsafe branch "${repository.branch}"`);
  }
  let repositoryUrl: URL;
  try {
    repositoryUrl = new URL(repository.url);
  } catch (error) {
    throw new TypeError(`invalid URL for "${repository.name}": ${formatUnknownError(error)}`, {
      cause: error,
    });
  }
  if (repositoryUrl.protocol !== "https:") {
    throw new TypeError(`repository "${repository.name}" must use a public HTTPS URL`);
  }
  if (repository.sparse.length === 0) {
    throw new TypeError(`repository "${repository.name}" must declare sparse directories`);
  }
  const uniqueSparsePaths = new Set<string>();
  for (const sparsePath of repository.sparse) {
    const normalizedPath = normalizeSparsePath(sparsePath);
    if (
      normalizedPath.length === 0 ||
      isAbsolute(normalizedPath) ||
      UNSAFE_SPARSE_PATH_PATTERN.test(normalizedPath)
    ) {
      throw new TypeError(`unsafe sparse path "${sparsePath}" for "${repository.name}"`);
    }
    if (uniqueSparsePaths.has(normalizedPath)) {
      throw new TypeError(`duplicate sparse path "${sparsePath}" for "${repository.name}"`);
    }
    uniqueSparsePaths.add(normalizedPath);
  }
}

/** Parses and strictly validates the repository-owned TOML configuration. */
export function parseGitReferencesConfig({
  source,
}: ParseGitReferencesConfigInput): GitReferencesConfig {
  let rawConfig: object;
  try {
    rawConfig = Bun.TOML.parse(source);
  } catch (error) {
    throw new TypeError(`Invalid Git references config: ${formatUnknownError(error)}`, {
      cause: error,
    });
  }
  const validatedConfig = rawConfigType(rawConfig);
  if (validatedConfig instanceof arktype.errors) {
    throw new TypeError(`Invalid Git references config: ${formatUnknownError(validatedConfig)}`);
  }
  const repositories = validatedConfig.repository.map((repository) => ({
    branch: repository.branch,
    name: repository.name,
    shallow: repository.shallow,
    sparse: repository.sparse.map(normalizeSparsePath),
    url: repository.url,
  }));
  const repositoryNames = new Set<string>();
  try {
    for (const repository of repositories) {
      validateRepositoryConfig(repository);
      if (repositoryNames.has(repository.name)) {
        throw new TypeError(`duplicate repository name "${repository.name}"`);
      }
      repositoryNames.add(repository.name);
    }
  } catch (error) {
    throw new TypeError(`Invalid Git references config: ${formatUnknownError(error)}`, {
      cause: error,
    });
  }
  return {
    repositories,
    version: GIT_REFERENCES_CONFIG_VERSION,
  };
}

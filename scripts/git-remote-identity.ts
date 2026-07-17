import type { GitReferencesProcessRunner } from "./git-references-ports.ts";

/** Maximum duration of SSH alias resolution before preparation fails. */
const SSH_CONFIG_TIMEOUT_MILLISECONDS = 5000;

/** Canonical endpoint and complete path identifying one remote repository. */
interface RepositoryIdentity {
  hasExplicitPort: boolean;
  host: string;
  path: string;
  port: number;
  sshAlias?: string;
  transport: "https" | "ssh";
}

/** Normalizes Git suffix syntax while retaining case-sensitive full paths. */
function normalizeRepositoryPath(path: string): string {
  return path.replaceAll(/^\/+|\/+$/gu, "").replace(/\.git$/u, "");
}

/** Parses a remote URL without collapsing distinct authorities or path prefixes. */
function parseRepositoryIdentity(url: string): RepositoryIdentity {
  const scpLikeMatch = url.includes("://") ? undefined : url.match(/^(?:[^@]+@)?([^:]+):(.+)$/u);
  if (scpLikeMatch?.[1] && scpLikeMatch[2]) {
    return {
      hasExplicitPort: false,
      host: scpLikeMatch[1].toLowerCase(),
      path: normalizeRepositoryPath(scpLikeMatch[2]),
      port: 22,
      sshAlias: scpLikeMatch[1],
      transport: "ssh",
    };
  }
  let parsedUrl: URL;
  try {
    parsedUrl = new URL(url);
  } catch (error) {
    throw new Error(`Unsupported Git remote URL ${url}`, { cause: error });
  }
  if (!parsedUrl.hostname) {
    throw new Error(`Git remote URL has no host: ${url}`);
  }
  if (parsedUrl.protocol !== "https:" && parsedUrl.protocol !== "ssh:") {
    throw new Error(`Unsupported Git remote protocol ${parsedUrl.protocol}`);
  }
  const isSsh = parsedUrl.protocol === "ssh:";
  const defaultPort = isSsh ? 22 : 443;
  const resolvedPort = parsedUrl.port ? Number(parsedUrl.port) : defaultPort;
  return {
    hasExplicitPort: parsedUrl.port.length > 0,
    host: parsedUrl.hostname.toLowerCase(),
    path: normalizeRepositoryPath(parsedUrl.pathname),
    port: resolvedPort,
    ...(isSsh ? { sshAlias: parsedUrl.hostname } : {}),
    transport: isSsh ? "ssh" : "https",
  };
}

/** Resolves a direct SSH alias through the user's effective SSH configuration. */
async function resolveSshAlias({
  alias,
  processRunner,
}: {
  alias: string;
  processRunner: GitReferencesProcessRunner;
}): Promise<{ host: string; port: number }> {
  const result = await processRunner.run({
    command: ["ssh", "-G", alias],
    timeoutMilliseconds: SSH_CONFIG_TIMEOUT_MILLISECONDS,
  });
  if (result.timedOut) {
    throw new Error(`ssh -G ${alias} timed out after ${SSH_CONFIG_TIMEOUT_MILLISECONDS}ms`);
  }
  if (result.exitCode !== 0) {
    throw new Error(`ssh -G ${alias} failed (${result.exitCode}): ${result.stderr.trim()}`);
  }
  const hostname = result.stdout.match(/^hostname\s+(\S+)$/imu)?.[1];
  const portSource = result.stdout.match(/^port\s+(\d+)$/imu)?.[1];
  const proxyCommand = result.stdout.match(/^proxycommand\s+(.+)$/imu)?.[1];
  if (!hostname || !portSource) {
    throw new Error(`ssh -G ${alias} did not report a hostname and port`);
  }
  if (proxyCommand && proxyCommand !== "none") {
    throw new Error(`SSH alias ${alias} uses a proxy command and cannot be matched safely`);
  }
  return { host: hostname.toLowerCase(), port: Number(portSource) };
}

/** Allows equivalence only between identical transports or standard SSH/HTTPS. */
function endpointsMatch({
  actual,
  configured,
}: {
  actual: RepositoryIdentity;
  configured: RepositoryIdentity;
}): boolean {
  if (actual.host !== configured.host) {
    return false;
  }
  const pathsMatch =
    actual.host === "github.com"
      ? actual.path.toLowerCase() === configured.path.toLowerCase()
      : actual.path === configured.path;
  if (!pathsMatch) {
    return false;
  }
  if (actual.transport === configured.transport) {
    return actual.port === configured.port;
  }
  const httpsEndpoint = actual.transport === "https" ? actual : configured;
  const sshEndpoint = actual.transport === "ssh" ? actual : configured;
  return httpsEndpoint.port === 443 && sshEndpoint.port === 22;
}

/** Resolves an SSH alias without replacing an explicit URL port. */
async function resolveRepositoryEndpoint({
  identity,
  processRunner,
}: {
  identity: RepositoryIdentity;
  processRunner: GitReferencesProcessRunner;
}): Promise<RepositoryIdentity> {
  if (!identity.sshAlias) {
    return identity;
  }
  const resolvedAlias = await resolveSshAlias({
    alias: identity.sshAlias,
    processRunner,
  });
  return {
    ...identity,
    host: resolvedAlias.host,
    port: identity.hasExplicitPort ? identity.port : resolvedAlias.port,
  };
}

/** Confirms two remote forms identify the same safe endpoint and repository. */
export async function repositoryUrlsMatch({
  actualUrl,
  configuredUrl,
  processRunner,
}: {
  actualUrl: string;
  configuredUrl: string;
  processRunner: GitReferencesProcessRunner;
}): Promise<boolean> {
  if (actualUrl === configuredUrl) {
    return true;
  }
  const actual = parseRepositoryIdentity(actualUrl);
  const configured = parseRepositoryIdentity(configuredUrl);
  const [actualEndpoint, configuredEndpoint] = await Promise.all([
    resolveRepositoryEndpoint({ identity: actual, processRunner }),
    resolveRepositoryEndpoint({ identity: configured, processRunner }),
  ]);
  return endpointsMatch({
    actual: actualEndpoint,
    configured: configuredEndpoint,
  });
}

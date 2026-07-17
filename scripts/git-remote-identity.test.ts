import { describe, expect, it } from "vitest";

import type { GitReferencesProcessRunner } from "./git-references-ports.ts";
import { repositoryUrlsMatch } from "./git-remote-identity.ts";

/** Process runner that resolves one direct, standard-port GitHub SSH alias. */
const githubSshConfigRunner: GitReferencesProcessRunner = {
  run: async () => {
    return {
      exitCode: 0,
      stderr: "",
      stdout: "hostname github.com\nport 22\nproxycommand none\n",
      timedOut: false,
    };
  },
};

describe("git remote identity", () => {
  it("distinguishes HTTPS services on different ports", async () => {
    await expect(
      repositoryUrlsMatch({
        actualUrl: "https://example.com:8443/owner/repo.git",
        configuredUrl: "https://example.com/owner/repo.git",
        processRunner: githubSshConfigRunner,
      }),
    ).resolves.toBeFalsy();
  });

  it("preserves case-sensitive repository paths", async () => {
    await expect(
      repositoryUrlsMatch({
        actualUrl: "https://example.com/Owner/repo.git",
        configuredUrl: "https://example.com/owner/repo.git",
        processRunner: githubSshConfigRunner,
      }),
    ).resolves.toBeFalsy();
  });

  it("matches direct standard-port SSH aliases to HTTPS", async () => {
    await expect(
      repositoryUrlsMatch({
        actualUrl: "git@github-work:owner/repo.git",
        configuredUrl: "https://github.com/owner/repo.git",
        processRunner: githubSshConfigRunner,
      }),
    ).resolves.toBeTruthy();
  });

  it("applies GitHub's case-insensitive repository paths", async () => {
    await expect(
      repositoryUrlsMatch({
        actualUrl: "https://github.com/tanstack/router.git",
        configuredUrl: "https://github.com/TanStack/router.git",
        processRunner: githubSshConfigRunner,
      }),
    ).resolves.toBeTruthy();
  });

  it.each(["http", "git", "ftp"])("rejects the %s remote protocol", async (protocol) => {
    await expect(
      repositoryUrlsMatch({
        actualUrl: `${protocol}://github.com/TanStack/router.git`,
        configuredUrl: "https://github.com/TanStack/router.git",
        processRunner: githubSshConfigRunner,
      }),
    ).rejects.toThrow(/unsupported Git remote protocol/iu);
  });

  it("preserves explicit nonstandard SSH URL ports", async () => {
    await expect(
      repositoryUrlsMatch({
        actualUrl: "ssh://git@github.com:2222/TanStack/router.git",
        configuredUrl: "https://github.com/TanStack/router.git",
        processRunner: githubSshConfigRunner,
      }),
    ).resolves.toBeFalsy();
  });
});

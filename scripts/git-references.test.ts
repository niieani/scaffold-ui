import { mkdtemp, mkdir, readlink, rm, symlink } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";

import { afterEach, describe, expect, it } from "vitest";

import { parseGitReferencesConfig, type GitReferencesConfig } from "./git-references-config.ts";
import {
  bunGitReferencesProcessRunner,
  nodeGitReferencesFileSystem,
} from "./git-references-runtime.ts";
import {
  prepareGitReferences,
  type GitReferencesLogger,
  type PrepareGitReferencesInput,
} from "./git-references.ts";

const TEST_STAGING_ROOT = resolve("temp.local/2026-07-17/git-references-tests");

/** Git command arguments used by the integration-test repository builder. */
interface GitCommandInput {
  args: readonly string[];
  cwd?: string;
}

/** Local writable worktree and bare remote pair used by integration tests. */
interface TestRemote {
  remoteUrl: string;
  worktree: string;
}

/** Temporary directories created by the current focused test process. */
const temporaryDirectories: string[] = [];

/** Runs Git and throws with captured diagnostics when the command fails. */
async function runGit({ args, cwd }: GitCommandInput): Promise<string> {
  const process =
    cwd === undefined
      ? Bun.spawn(["git", ...args], {
          stderr: "pipe",
          stdout: "pipe",
        })
      : Bun.spawn(["git", ...args], {
          cwd,
          stderr: "pipe",
          stdout: "pipe",
        });
  const [exitCode, stderr, stdout] = await Promise.all([
    process.exited,
    new Response(process.stderr).text(),
    new Response(process.stdout).text(),
  ]);
  if (exitCode !== 0) {
    throw new Error(`git ${args.join(" ")} failed: ${stderr.trim()}`);
  }
  return stdout.trim();
}

/** Creates an isolated directory below the repository-approved staging root. */
async function createTemporaryDirectory(label: string): Promise<string> {
  await mkdir(TEST_STAGING_ROOT, { recursive: true });
  const directory = await mkdtemp(join(TEST_STAGING_ROOT, `${label}-`));
  temporaryDirectories.push(directory);
  return directory;
}

/** Creates a local file-URL Git remote with sparse and non-sparse content. */
async function createTestRemote(): Promise<TestRemote> {
  const root = await createTemporaryDirectory("remote");
  const worktree = join(root, "worktree");
  const bareRepository = join(root, "reference.git");
  await mkdir(worktree, { recursive: true });
  await runGit({ args: ["init", "--initial-branch=main"], cwd: worktree });
  await runGit({
    args: ["config", "user.email", "references@example.com"],
    cwd: worktree,
  });
  await runGit({
    args: ["config", "user.name", "Reference Test"],
    cwd: worktree,
  });
  await mkdir(join(worktree, "docs", "guide"), { recursive: true });
  await mkdir(join(worktree, "source"), { recursive: true });
  await Bun.write(join(worktree, "docs", "guide", "index.md"), "# Guide\n");
  await Bun.write(join(worktree, "source", "index.ts"), "export {};\n");
  await runGit({ args: ["add", "."], cwd: worktree });
  await runGit({ args: ["commit", "-m", "initial"], cwd: worktree });
  await runGit({ args: ["clone", "--bare", worktree, bareRepository] });
  return { remoteUrl: `file://${bareRepository}`, worktree };
}

/** Adds and pushes a new reference-document revision. */
async function pushReferenceRevision({ remoteUrl, worktree }: TestRemote): Promise<string> {
  await Bun.write(join(worktree, "docs", "guide", "updated.md"), "# Updated\n");
  await runGit({ args: ["add", "."], cwd: worktree });
  await runGit({ args: ["commit", "-m", "update"], cwd: worktree });
  await runGit({ args: ["push", remoteUrl, "main"], cwd: worktree });
  return await runGit({ args: ["rev-parse", "HEAD"], cwd: worktree });
}

/** Builds one repository config for integration scenarios. */
function createConfig(remoteUrl: string): GitReferencesConfig {
  return {
    repositories: [
      {
        branch: "main",
        name: "example-reference",
        shallow: true,
        sparse: ["docs/guide"],
        url: remoteUrl,
      },
    ],
    version: 1,
  };
}

/** Supplies native runtime adapters to one orchestration integration test. */
async function prepareForTest(
  input: Omit<PrepareGitReferencesInput, "fileSystem" | "processRunner">,
): Promise<void> {
  await prepareGitReferences({
    ...input,
    fileSystem: nodeGitReferencesFileSystem,
    processRunner: bunGitReferencesProcessRunner,
  });
}

describe.skipIf(typeof Bun === "undefined")("git reference tooling", () => {
  afterEach(async () => {
    for (const directory of temporaryDirectories.splice(0)) {
      await rm(directory, { force: true, recursive: true });
    }
  });

  describe("config parsing", () => {
    it("parses a strict TOML repository declaration", () => {
      expect(
        parseGitReferencesConfig({
          source: `
version = 1

[[repository]]
branch = "main"
name = "router"
url = "https://example.com/router.git"
shallow = true
sparse = ["docs", "packages/router/src"]
`,
        }),
      ).toStrictEqual({
        repositories: [
          {
            branch: "main",
            name: "router",
            shallow: true,
            sparse: ["docs", "packages/router/src"],
            url: "https://example.com/router.git",
          },
        ],
        version: 1,
      });
    });

    it("rejects unsafe names and parent-traversing sparse paths", () => {
      expect(() =>
        parseGitReferencesConfig({
          source: `
version = 1

[[repository]]
branch = "main"
name = "../router"
url = "https://example.com/router.git"
shallow = true
sparse = ["../private"]
`,
        }),
      ).toThrow(/Invalid Git references config/u);
    });

    it("rejects undeclared top-level and repository keys", () => {
      expect(() =>
        parseGitReferencesConfig({
          source: `
version = 1
extra = "unexpected"

[[repository]]
branch = "main"
name = "router"
url = "https://example.com/router.git"
shallow = true
sparse = ["docs"]
`,
        }),
      ).toThrow(/Invalid Git references config/u);
      expect(() =>
        parseGitReferencesConfig({
          source: `
version = 1

[[repository]]
branch = "main"
name = "router"
url = "https://example.com/router.git"
shallow = true
sparse = ["docs"]
unexpected = true
`,
        }),
      ).toThrow(/Invalid Git references config/u);
    });

    it.each([".", "foo.lock", "/main", "main.", "main//x", "@", "a@{b"])(
      "rejects Git-invalid branch %s",
      (branch) => {
        expect(() =>
          parseGitReferencesConfig({
            source: `
version = 1

[[repository]]
branch = "${branch}"
name = "router"
url = "https://example.com/router.git"
shallow = true
sparse = ["docs"]
`,
          }),
        ).toThrow(/Invalid Git references config/u);
      },
    );
  });

  describe("repository preparation", () => {
    it("rejects relative and project-local external roots", async () => {
      const remote = await createTestRemote();
      const projectRoot = await createTemporaryDirectory("project");
      const config = createConfig(remote.remoteUrl);

      await expect(
        prepareForTest({
          config,
          externalBaseDirectory: "../shared",
          projectRoot,
        }),
      ).rejects.toThrow(/absolute path/u);
      await expect(
        prepareForTest({
          config,
          externalBaseDirectory: join(projectRoot, "shared"),
          projectRoot,
        }),
      ).rejects.toThrow(/outside the project/u);
    });

    it("rejects an external symlink that resolves inside the project", async () => {
      const remote = await createTestRemote();
      const projectRoot = await createTemporaryDirectory("project");
      const outsideRoot = await createTemporaryDirectory("outside");
      const projectSharedDirectory = join(projectRoot, "shared");
      const externalBaseDirectory = join(outsideRoot, "shared-link");
      await mkdir(projectSharedDirectory, { recursive: true });
      await symlink(projectSharedDirectory, externalBaseDirectory);

      await expect(
        prepareForTest({
          config: createConfig(remote.remoteUrl),
          externalBaseDirectory,
          projectRoot,
        }),
      ).rejects.toThrow(/outside the project/u);
    });

    it("creates an idempotent shallow sparse checkout in the project", async () => {
      const remote = await createTestRemote();
      const projectRoot = await createTemporaryDirectory("project");

      await prepareForTest({
        config: createConfig(remote.remoteUrl),
        projectRoot,
      });
      await prepareForTest({
        config: createConfig(remote.remoteUrl),
        projectRoot,
      });

      const checkout = join(projectRoot, "references", "example-reference");
      await expect(Bun.file(join(checkout, "docs/guide/index.md")).exists()).resolves.toBeTruthy();
      await expect(Bun.file(join(checkout, "source/index.ts")).exists()).resolves.toBeFalsy();
      await expect(
        runGit({
          args: ["rev-parse", "--is-shallow-repository"],
          cwd: checkout,
        }),
      ).resolves.toBe("true");
      await expect(runGit({ args: ["sparse-checkout", "list"], cwd: checkout })).resolves.toBe(
        "docs/guide",
      );
    });

    it("fast-forwards a clean managed checkout", async () => {
      const remote = await createTestRemote();
      const projectRoot = await createTemporaryDirectory("project");
      const config = createConfig(remote.remoteUrl);
      await prepareForTest({ config, projectRoot });

      const expectedHead = await pushReferenceRevision(remote);
      await prepareForTest({ config, projectRoot });

      const checkout = join(projectRoot, "references", "example-reference");
      await expect(runGit({ args: ["rev-parse", "HEAD"], cwd: checkout })).resolves.toBe(
        expectedHead,
      );
    });

    it("rejects managed sparse-checkout drift", async () => {
      const remote = await createTestRemote();
      const projectRoot = await createTemporaryDirectory("project");
      const config = createConfig(remote.remoteUrl);
      await prepareForTest({ config, projectRoot });
      const checkout = join(projectRoot, "references", "example-reference");
      await runGit({
        args: ["sparse-checkout", "set", "--cone", "--", "source"],
        cwd: checkout,
      });

      await expect(prepareForTest({ config, projectRoot })).rejects.toThrow(
        /sparse checkout differs/u,
      );
    });

    it("warns and skips updating a dirty checkout", async () => {
      const remote = await createTestRemote();
      const projectRoot = await createTemporaryDirectory("project");
      const config = createConfig(remote.remoteUrl);
      const informationalMessages: string[] = [];
      const warnings: string[] = [];
      const logger: GitReferencesLogger = {
        info: (message) => informationalMessages.push(message),
        warn: (message) => warnings.push(message),
      };
      await prepareForTest({ config, logger, projectRoot });
      const checkout = join(projectRoot, "references", "example-reference");
      const originalHead = await runGit({
        args: ["rev-parse", "HEAD"],
        cwd: checkout,
      });
      await Bun.write(join(checkout, "docs/guide/index.md"), "dirty\n");
      await pushReferenceRevision(remote);

      await prepareForTest({ config, logger, projectRoot });

      expect(warnings.join("\n")).toMatch(/dirty/u);
      expect(informationalMessages).toHaveLength(1);
      await expect(runGit({ args: ["rev-parse", "HEAD"], cwd: checkout })).resolves.toBe(
        originalHead,
      );
    });

    it("uses an external base and links its existing repository", async () => {
      const remote = await createTestRemote();
      const projectRoot = await createTemporaryDirectory("project");
      const externalBaseDirectory = await createTemporaryDirectory("external");
      const externalCheckout = join(externalBaseDirectory, "example-reference");
      await runGit({
        args: ["clone", remote.remoteUrl, externalCheckout],
      });
      const informationalMessages: string[] = [];
      const warnings: string[] = [];

      await prepareForTest({
        config: createConfig(remote.remoteUrl),
        externalBaseDirectory,
        logger: {
          info: (message) => informationalMessages.push(message),
          warn: (message) => warnings.push(message),
        },
        projectRoot,
      });

      const projectLink = join(projectRoot, "references", "example-reference");
      expect(resolve(dirname(projectLink), await readlink(projectLink))).toBe(externalCheckout);
      expect(warnings.join("\n")).toMatch(/shallow setting/u);
      expect(warnings.join("\n")).toMatch(/sparse checkout/u);
      expect(informationalMessages).toHaveLength(1);
    });

    it("pulls the configured origin even when local upstream differs", async () => {
      const remote = await createTestRemote();
      const projectRoot = await createTemporaryDirectory("project");
      const externalBaseDirectory = await createTemporaryDirectory("external");
      const externalCheckout = join(externalBaseDirectory, "example-reference");
      const alternateRoot = await createTemporaryDirectory("alternate");
      const alternateRemote = join(alternateRoot, "alternate.git");
      await runGit({
        args: ["clone", "--bare", remote.worktree, alternateRemote],
      });
      await runGit({ args: ["clone", remote.remoteUrl, externalCheckout] });
      await runGit({
        args: ["remote", "add", "alternate", alternateRemote],
        cwd: externalCheckout,
      });
      await runGit({ args: ["fetch", "alternate"], cwd: externalCheckout });
      await runGit({
        args: ["branch", "--set-upstream-to=alternate/main", "main"],
        cwd: externalCheckout,
      });
      const expectedHead = await pushReferenceRevision(remote);

      await prepareForTest({
        config: createConfig(remote.remoteUrl),
        externalBaseDirectory,
        projectRoot,
      });

      await expect(runGit({ args: ["rev-parse", "HEAD"], cwd: externalCheckout })).resolves.toBe(
        expectedHead,
      );
    });

    it("rejects a same-path origin hosted elsewhere", async () => {
      const remote = await createTestRemote();
      const projectRoot = await createTemporaryDirectory("project");
      const externalBaseDirectory = await createTemporaryDirectory("external");
      const externalCheckout = join(externalBaseDirectory, "example-reference");
      await runGit({ args: ["clone", remote.remoteUrl, externalCheckout] });
      await runGit({
        args: ["remote", "set-url", "origin", "https://evil.example/owner/reference.git"],
        cwd: externalCheckout,
      });

      await expect(
        prepareForTest({
          config: {
            ...createConfig(remote.remoteUrl),
            repositories: createConfig(remote.remoteUrl).repositories.map((repository) => ({
              ...repository,
              url: "https://good.example/owner/reference.git",
            })),
          },
          externalBaseDirectory,
          projectRoot,
        }),
      ).rejects.toThrow(/unexpected origin/u);
    });

    it("clones a missing external repository before creating its link", async () => {
      const remote = await createTestRemote();
      const projectRoot = await createTemporaryDirectory("project");
      const externalBaseDirectory = await createTemporaryDirectory("external");

      await prepareForTest({
        config: createConfig(remote.remoteUrl),
        externalBaseDirectory,
        projectRoot,
      });

      const externalCheckout = join(externalBaseDirectory, "example-reference");
      const projectLink = join(projectRoot, "references", "example-reference");
      await expect(Bun.file(join(externalCheckout, ".git/HEAD")).exists()).resolves.toBeTruthy();
      expect(resolve(dirname(projectLink), await readlink(projectLink))).toBe(externalCheckout);
    });

    it("rejects a project-local path that is not the expected symlink", async () => {
      const remote = await createTestRemote();
      const projectRoot = await createTemporaryDirectory("project");
      const externalBaseDirectory = await createTemporaryDirectory("external");
      const projectLink = join(projectRoot, "references", "example-reference");
      await mkdir(join(projectRoot, "references"), { recursive: true });
      await symlink("somewhere-else", projectLink);

      await expect(
        prepareForTest({
          config: createConfig(remote.remoteUrl),
          externalBaseDirectory,
          projectRoot,
        }),
      ).rejects.toThrow(/unexpected symlink/u);
    });
  });
});

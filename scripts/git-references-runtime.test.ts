import { describe, expect, it } from "vitest";

import { bunGitReferencesProcessRunner } from "./git-references-runtime.ts";

describe.skipIf(typeof Bun === "undefined")("git reference process runtime", () => {
  it("force-terminates a process group that ignores SIGTERM", async () => {
    const startedAt = performance.now();
    const result = await bunGitReferencesProcessRunner.run({
      command: ["sh", "-c", "trap '' TERM; while true; do sleep 1; done"],
      timeoutMilliseconds: 10,
    });

    expect(result.timedOut).toBeTruthy();
    expect(performance.now() - startedAt).toBeLessThan(2000);
  });
});

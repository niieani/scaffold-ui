import { describe, expect, it } from "vitest";

import { hasTypeImportKind } from "./ast.ts";

describe("hasTypeImportKind", () => {
  it("recognizes parser-specific type imports", () => {
    expect.assertions(2);
    expect(hasTypeImportKind({ importKind: "type" })).toBeTruthy();
    expect(hasTypeImportKind({ importKind: "value" })).toBeFalsy();
  });
});

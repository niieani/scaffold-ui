import { defineConfig } from "oxfmt";

import { ignorePatterns } from "./config/paths.ts";

export default defineConfig({
  ignorePatterns: [...ignorePatterns, "docs/"],
  sortImports: true,
  overrides: [
    {
      files: ["**/*.jsonc"],
      options: {
        trailingComma: "none",
      },
    },
  ],
});

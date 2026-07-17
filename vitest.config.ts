import { defineConfig } from "vitest/config";

import { ignorePatterns } from "./config/paths.ts";

export default defineConfig({
  test: {
    exclude: ignorePatterns,
    projects: [
      "ui/apps/web/vitest.config.ts",
      {
        extends: true,
        test: {
          name: "references",
          environment: "node",
          include: ["scripts/*.{test,spec}.{ts,tsx,js,jsx}"],
          exclude: ignorePatterns,
        },
      },
      {
        extends: true,
        test: {
          name: "node",
          environment: "node",
          include: ["**/*.{test,spec}.{ts,tsx,js,jsx}"],
          exclude: ["ui/apps/web/**", "scripts/**", ...ignorePatterns],
        },
      },
    ],
  },
});

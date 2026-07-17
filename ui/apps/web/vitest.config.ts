import { tanstackRouter } from "@tanstack/router-plugin/vite";
import react from "@vitejs/plugin-react-swc";
import { playwright } from "@vitest/browser-playwright";
import { defineProject } from "vitest/config";

export default defineProject({
  root: import.meta.dirname,
  plugins: [
    tanstackRouter({ target: "react" }),
    react({
      useAtYourOwnRisk_mutateSwcOptions(options) {
        options.jsc ??= {};
        options.jsc.transform ??= {};
        options.jsc.transform.reactCompiler = true;
      },
    }),
  ],
  optimizeDeps: {
    include: ["@tanstack/react-router", "react", "react/compiler-runtime", "react-dom/client"],
  },
  resolve: { dedupe: ["react", "react-dom"] },
  test: {
    name: "browser",
    include: ["src/**/*.{test,spec}.{ts,tsx,js,jsx}"],
    browser: {
      enabled: true,
      headless: true,
      provider: playwright(),
      instances: [{ browser: "chromium" }],
    },
  },
});

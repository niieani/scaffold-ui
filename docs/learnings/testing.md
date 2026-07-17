# Testing

- Vitest root config composes Node tests with the web browser project.
- UI tests exercise visible behavior in Chromium.
- Custom lint rules use ESLint `RuleTester` for valid/invalid syntax cases.
- Reference-generator integration tests use local temporary Git remotes; they do not depend on public network state.
- Run the root Vitest projects through `bunx --bun vitest`; the `references` project requires Bun APIs.
- Prebundle `react/compiler-runtime` in browser tests when SWC React Compiler output is enabled; mid-test optimization can load duplicate React runtimes.

# Scaffold Design

## Topology

- Root: Bun workspace orchestration and shared strict toolchain.
- `ui/apps/web`: Vite/React application with file-based TanStack Router and one route.
- `packages/oxlint-rules`: reusable Oxlint JS plugin containing React architecture rules and tests.
- `scripts`: dependency-reference generator with explicit filesystem/process ports.
- `.config/git-references.toml`: seeded TanStack Router and Vitest documentation references; ready for project-specific changes.
- `docs/learnings`: durable toolchain/testing conventions.

## Verification Contract

`bun run check` covers formatting, linting, typechecking, and all root Vitest projects under Bun. `bun run build` separately proves production bundling. Reference tooling tests live beside their scripts, run as a dedicated `references` project, and have no public-network dependency.

React transformation uses `@vitejs/plugin-react-swc` with SWC's React Compiler option. Oxlint's native `react/react-compiler` rule owns lint-only compiler diagnostics; no JavaScript React Hooks plugin or Babel compiler path remains.

## Identity and Dependency Policy

Neutral names only: `scaffold-ui`, `@scaffold/web`, `@scaffold/oxlint-rules`, lint namespace `scaffold`. Catalog contains every third-party version; workspace manifests consume `catalog:` entries. Remove any catalog entry unused by manifests.

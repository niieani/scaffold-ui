# Frontend Scaffold

## Brief

Create a fresh, reusable Bun monorepo scaffold: React + TanStack Router frontend, Vite, Vitest, strict TypeScript, Oxlint/Oxfmt with the complete established rule set and custom React rules, dependency catalog, Node 26 engine, reference-repository generator, adapted agent guidance, and learnings/config structure.

## Boundaries

In scope: root tooling; `ui/apps/web`; reusable custom lint-rule package; reference generator/config; minimal landing route and smoke test; README; neutral project guidance.

Out of scope: backend/services, secrets/environment files, installed skills, source-project identity/content, Storybook/design-system/application features, migrations, deployment.

## Principles

- Portable new-project baseline; no external project identity.
- Exact, explicit failures for invalid reference configuration or runtime assumptions.
- Only dependencies used by retained scaffold files.
- Generated/reference/build/install artifacts ignored.
- Minimal product code; sufficient to prove routing and browser rendering.

## Done Criteria

- Repository initializes and `bun install` succeeds: install log and lockfile.
- Node engine declares `>=26`: manifest inspection.
- Only frontend workspace plus lint-rule tooling remain: tree/dependency audit.
- Full lint/format rules work under renamed neutral plugin: `bun run lint`, lint-rule tests.
- React Compiler uses SWC for transformation and Oxlint's native compiler analysis: config inspection and lint/build tests.
- TypeScript/Vite/Vitest configs compose correctly: `bun run typecheck`, `bun run test`, `bun run build`.
- Boilerplate route renders: user-facing test and built application.
- Reference generator supports strict shallow/sparse checkout configuration without committed checkouts: root Vitest `references` project plus ignore/config inspection.
- No source-project names, backend, secret files, or skill bundles: recursive audit.
- Formatting stable: `bun run fmt:check`.

## Execution Shape

One integrated scaffold slice. Red verification starts with expected commands/files absent; implementation follows; automated validation, independent review, cleanup review, then Git initialization. No commit requested.

## Access

Read: this repository, local reference implementations, dependency registries/docs. Write: this repository only.

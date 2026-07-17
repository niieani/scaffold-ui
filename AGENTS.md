# Project Guidance

## Scope

Bun workspace containing a browser-only React application and shared development tooling. No backend, server runtime, or secrets belong in this repository.

## Structure

- `ui/apps/web`: Vite + React + TanStack Router application.
- `ui/packages`: optional browser UI packages.
- `packages/oxlint-rules`: local Oxlint rules and tests.
- `config`: shared lint/format path and rule configuration.
- `scripts`: repository infrastructure, including generated dependency references.
- `docs/learnings`: durable engineering findings.
- `references`: ignored generated dependency checkouts; never edit or commit.

## Commands

- `bun install`: install dependencies and prepare references.
- `bun dev`: run the web application.
- `bun run check`: formatting, lint, types, tests.
- `bun run build`: production build.
- `bun run prepare`: refresh references and regenerate the route tree.

## Conventions

- Use Bun; require Node 26+ for Node-based tooling.
- Keep application code in `ui/apps/web/src`; extract reusable UI only when a real second consumer exists.
- File-based routes live in `src/routes`; `routeTree.gen.ts` is generated.
- Prefer explicit failures over hidden defaults.
- Add regression tests for bugs; build features test-first.
- Keep source files below roughly 500 lines; split by responsibility.
- Run `bun run check` and `bun run build` before handoff.
- Add dependencies through the root catalog; remove unused catalog entries.
- No secrets. Ignore local environment files; document required variables in `.env.example` only if introduced.

## References

`bun run prepare` reads `.config/git-references.toml`. It creates shallow, sparse, ignored checkouts under `references/`. Set `REFERENCE_REPO` to an absolute external directory to share checkouts across projects.

# Toolchain

- Root dependency catalog owns all third-party versions; workspace manifests use `catalog:`.
- `bun run check` is the local quality gate: format, lint, typecheck, tests.
- TanStack Router generates `ui/apps/web/src/routeTree.gen.ts`; never hand-edit it.
- Reference checkouts are generated infrastructure and remain ignored.
- Bun's release-age gate must exempt wrapper packages and their lockstep platform binaries together.
- React Compiler transformation runs through SWC; native `react/react-compiler` owns lint-only compiler diagnostics.
- TypeScript 7 ships the native compiler as `tsc`; no separate native-preview package is needed.

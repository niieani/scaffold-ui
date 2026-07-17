# scaffold-ui

Minimal browser application scaffold: Bun workspaces, React, TanStack Router, Vite, Vitest, strict TypeScript, Tailwind CSS, Oxlint, and Oxfmt.

## Requirements

- Bun 1.3+
- Node.js 26+ for Node-based tooling

## Start

```sh
bun install
bun dev
```

Open `http://localhost:5173`.

## Verify

```sh
bun run check
bun run build
```

## Dependency references

`bun install` runs `bun run prepare`: it generates the TanStack route tree and reads `.config/git-references.toml` to create shallow, sparse, ignored source/documentation checkouts under `references/`.

To share checkouts across projects, point `REFERENCE_REPO` at an absolute external directory:

```sh
export REFERENCE_REPO=/absolute/path/to/reference-repositories
bun run prepare
```

Clean managed checkouts fast-forward. Dirty checkouts remain untouched with a warning. External repositories retain differing shallow/sparse settings. Edit `.config/git-references.toml`, then rerun `bun run prepare`, to change the project’s reference set.

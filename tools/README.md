# tools — this repository's own tooling

> **Layer:** tooling (private, never published) · **Imported by:** nothing outside `dev-tools/` (the root scripts call it through `pnpm --filter repo-tools`) · **Status:** implemented — 10 tests, coverage 100% statements / 97% branches (gate: 90%)

## Responsibility

The developer helpers that maintain **this repository's documentation**, not a product and not a
release: the repository map, the layer diagram and the open-items register. None of it is published.
This repository holds no release code (releases are a `jairus-plugin` skill); what a product runs
(`jairus check`, the lint boundaries, the env schema, the tsconfig base) is `@jairus/config`.

## Boundaries

| | |
|---|---|
| **May import** | Node built-ins; its own `dependency-graph.mjs` (`ALLOWED_DEPENDENCIES`, `PROVIDERS`: the graph the map draws, nothing enforces it) |
| **Must never import** | any `@jairus/*` package as a dependency, any vendor SDK |
| **Imported by** | nothing: the root scripts run it with `pnpm --filter repo-tools <command>`, a no-op when `dev-tools/` is absent |
| **Enforced by** | [review] (no lint layer for `dev-tools/tools`); [lint] the root `devToolsBan` keeps everything else from importing it |

## Commands (root scripts)

| Command | Tool | Does |
|---|---|---|
| `pnpm docs:map [--check]` | `bin/docs-map.mjs` | `dev-tools/architecture/repo-map.html` and the layer diagram's specification ([dev-tools/architecture](../architecture/README.md)) |
| `pnpm docs:boundaries` | `bin/docs-boundaries.mjs` | renders the layer diagram from that specification (needs the archify skill locally) |
| `pnpm docs:open-items [--check]` | `bin/open-items.mjs` | the deferred section of `dev-tools/decisions/open-items.md`, from every README's Deferred table |

`pnpm gate:dev` runs `docs:map --check` and `docs:open-items --check` (the package's `gate` script),
then the design review's browser checks.

## Testing

`pnpm --filter repo-tools test`: the repository-map generator (`test/`), coverage gate 90% on
`docs-map.mjs`. The `bin/` scripts are thin command-line wrappers; the gate runs each of them.

## Deferred

None.

## Maintenance

| Change | Then |
|---|---|
| A new workspace package | add it to `ALLOWED_DEPENDENCIES` (`dependency-graph.mjs`) to match its README Boundaries table and its lint block; `pnpm docs:map` |
| `ALLOWED_DEPENDENCIES` changes | `pnpm docs:map`, then `pnpm docs:boundaries` |

# dev-tools/architecture — generated architecture views

Two views of the repository, both **generated from the repository itself** and never drawn by
hand. CI fails when either is stale.

| File | What it is | Produced by |
|---|---|---|
| [`repo-map.html`](repo-map.html) | Interactive mind map of the whole repository: folders and key files, each package's layer, status, tests and coverage, a link to its README, and a **Boundary view** overlaying the allowed dependency graph | `pnpm docs:map` |
| [`boundaries.html`](boundaries.html) | Curated layer diagram (7 components) of the allowed dependencies between layers | `pnpm docs:boundaries` (archify) |
| `boundaries.architecture.json` | The archify specification behind `boundaries.html`, derived from `ALLOWED_DEPENDENCIES` (`dev-tools/tools/dependency-graph.mjs`) | `pnpm docs:map` |
| `boundaries.spec.sha256` | Receipt: the SHA-256 of the specification `boundaries.html` was rendered from | `pnpm docs:boundaries` |

Both HTML files are standalone: open them directly in a browser, no server needed.

## Using the repository map

- **Click** a node to select it (details on the right) and expand or collapse it. Enter or Space
  does the same from the keyboard.
- **Search** matches folder, file and package names and paths, expanding the tree to every match.
- **Boundary view** draws every allowed dependency from `dev-tools/tools/dependency-graph.mjs`
  (drawing data only; the boundaries are enforced by ESLint):
  - **solid** edges are declared in the package's `package.json`
  - **dashed** edges are allowed but not (yet) declared
  - selecting a package highlights its edges and dims the rest
- **Expand all / Collapse / Fit**, wheel to zoom, and drag to pan.
- **Theme** toggles light and dark (remembered; defaults to the system setting).
- **URL options** for sharing a view: `repo-map.html#boundaries`, `#light`, `#dark`, combined
  with `&` (e.g. `#boundaries&light`).

## How it is generated

`pnpm docs:map` runs `dev-tools/tools/bin/docs-map.mjs`, which uses the pure functions in
`dev-tools/tools/docs-map.mjs`:

| Input | Becomes |
|---|---|
| The folder tree, minus `node_modules`, build output and caches (`EXCLUDED_DIRS`), and hidden folders except `.github` | The tree's folders |
| Files named in `KEY_FILES` (`composition.ts`, `guards.ts`, `proxy.ts`, `ports.ts`, `entities.ts`, `eslint-boundaries.mjs`, `neon.ts`, …) | File nodes |
| Every `package.json` | The package name on its folder; declared dependencies (solid vs. dashed edges) |
| Each README's header line (`> **Layer:** … · **Status:** …`) | Layer (colour stripe), status, test count, coverage, README link |
| `ALLOWED_DEPENDENCIES` (`dev-tools/tools/dependency-graph.mjs`) | The Boundary view's edges and the layer diagram's specification |

**README header format** (parsed for layer, status, tests and coverage):

```
> **Layer:** <layer> · **Imported by:** <who> · **Status:** <kind> — <N> tests, coverage <value> (gate: <gate>)
```

The status starts with its kind (`implemented`, `skeleton`, `planned`, `generated`, `reserved`), and coverage is
written as `coverage <value>`. Text in another order is not parsed, and the map shows no coverage.

The viewer is `dev-tools/tools/docs-map.template.html`; the data is embedded as JSON. Output is
deterministic (sorted entries, POSIX paths, no timestamps), so identical input gives identical bytes.

## Keeping it current

| Command | When |
|---|---|
| `pnpm docs:map` | After adding, moving or removing a package, folder or key file, or changing a README header or `dependency-graph.mjs` |
| `pnpm docs:boundaries` | After `pnpm docs:map` changed `boundaries.architecture.json`. Needs the archify skill locally (`$ARCHIFY_HOME`, else `~/.claude/skills/archify`). It renders with `archify deliver --quality showcase` and writes the receipt. |
| `pnpm docs:map --check` | Runs in CI. It fails when `repo-map.html` or the specification differs from a fresh generation, or when the receipt does not match the specification (the layer diagram was not re-rendered). |

**Why two commands:** archify is a local authoring tool, not a repository dependency, so CI cannot
render the layer diagram. CI instead proves it was rendered from the current specification, using
the receipt.

Archify's browser evidence (`archify visual-check`) writes `*.visual-check.*` sidecars next to the
diagram; they are local evidence and git-ignored.

## Extending

- **Show another key file:** add its name to `KEY_FILES` in `dev-tools/tools/docs-map.mjs`, then
  run `pnpm docs:map`.
- **Hide another generated folder:** add it to `EXCLUDED_DIRS`.
- **A new package:** nothing to do here beyond `pnpm docs:map`. It appears once it has a
  `package.json`, and its layer and status once its README has the standard header line.
- **Change the layer diagram:** edit `LAYER_GROUPS` (at most 12 components) or `CARD_ONLY_EDGES` in
  `docs-map.mjs`, then run `pnpm docs:map` and `pnpm docs:boundaries`, and confirm archify's showcase
  validation still passes (9 checks, 0 errors, 0 warnings).
- **Change the viewer:** edit `docs-map.template.html` (self-contained HTML/CSS/JS, no external
  assets), then run `pnpm docs:map`.

## Maintenance

- **Pitfall:** CSS variables do not resolve in SVG presentation attributes (`fill="var(--x)"`). Set
  colours through `style`.
- **Pitfall:** archify's showcase validation rejects edges through unrelated components,
  crossings and shared corridors. Remove low-value edges (state them in a card) before adding
  routing controls.
- **Pitfall:** archify's containment check needs the diagram and its cards to fit 1440×900 without
  scrolling. Tighten the vertical rhythm or merge redundant cards; never shrink text.

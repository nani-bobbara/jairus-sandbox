// Repository map generator (`pnpm docs:map`). Everything is derived from the repository itself:
// the folder tree, every package.json, ALLOWED_DEPENDENCIES (dependency-graph.mjs) and each
// README's header line. Output is deterministic (sorted, POSIX paths, no timestamps), so `--check` can
// compare bytes and fail CI when the committed map is stale.
import { createHash } from "node:crypto"
import { existsSync, readdirSync, readFileSync } from "node:fs"
import { join, relative, sep } from "node:path"
import { ALLOWED_DEPENDENCIES, PROVIDERS } from "./dependency-graph.mjs"

/** Never shown: dependencies, build output, caches, VCS. */
export const EXCLUDED_DIRS = new Set([
  "node_modules", ".next", ".turbo", "dist", "build", "out", "coverage", "test-results", "playwright-report", ".git", ".vercel",
])
/** Hidden top-level directories that ARE shown. */
const SHOWN_HIDDEN = new Set([".github"])
/** Files shown as nodes (everything else is summarised by its folder). */
export const KEY_FILES = new Set([
  "composition.ts",
  "guards.ts",
  "proxy.ts",
  "instrumentation.ts",
  "ports.ts",
  "entities.ts",
  "events.ts",
  "read-models.ts",
  "eslint-boundaries.mjs",
  "eslint.config.mjs",
  "neon.ts",
  "turbo.json",
  "pnpm-workspace.yaml",
  "ci.yml",
  "security.yml",
])

const posix = (p) => p.split(sep).join("/")

/** Parses a README header line: `> **Layer:** … · **Imported by:** … · **Status:** …`. */
export function parseReadmeHeader(markdown) {
  const line = markdown.split(/\r?\n/).find((l) => l.startsWith("> **Layer:**"))
  if (!line) return null
  const layer = /\*\*Layer:\*\*\s*([^·]+?)\s*(?:·|$)/.exec(line)?.[1]?.trim() ?? null
  const status = /\*\*Status:\*\*\s*(.+)$/.exec(line)?.[1]?.trim() ?? null
  const statusKind = status ? (/^[a-z-]+/i.exec(status)?.[0]?.toLowerCase() ?? null) : null
  const tests = status ? Number(/(\d+)\s+tests/.exec(status)?.[1] ?? NaN) : NaN
  const coverage = status ? (/coverage\s+([^()]+?)(?:\s*\(gate|$)/.exec(status)?.[1]?.trim() ?? null) : null
  return { layer, status, statusKind, tests: Number.isNaN(tests) ? null : tests, coverage }
}

/** Walks the repository into a tree of folders and key files, with package and README facts. */
export function buildTree(root) {
  function walk(dir) {
    const path = posix(relative(root, dir))
    const node = { id: path || ".", name: path ? path.split("/").pop() : "jairus-starter", path, kind: "dir", children: [] }
    const pkgFile = join(dir, "package.json")
    if (existsSync(pkgFile) && path) node.package = JSON.parse(readFileSync(pkgFile, "utf8")).name
    const readme = join(dir, "README.md")
    if (existsSync(readme)) {
      node.readme = `../../${path ? `${path}/` : ""}README.md`
      const header = parseReadmeHeader(readFileSync(readme, "utf8"))
      if (header) Object.assign(node, Object.fromEntries(Object.entries(header).filter(([, v]) => v !== null)))
    }
    const entries = readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name, "en"))
    for (const e of entries) {
      if (e.isDirectory()) {
        if (EXCLUDED_DIRS.has(e.name)) continue
        if (e.name.startsWith(".") && !(path === "" && SHOWN_HIDDEN.has(e.name)) && !(path === ".github" || path.startsWith(".github/"))) continue
        node.children.push(walk(join(dir, e.name)))
      } else if (KEY_FILES.has(e.name)) {
        const filePath = path ? `${path}/${e.name}` : e.name
        node.children.push({ id: filePath, name: e.name, path: filePath, kind: "file" })
      }
    }
    return node
  }
  return walk(root)
}

/** Allowed dependency edges between workspace packages, marked declared when package.json has them. */
export function buildEdges(tree) {
  const packages = new Map()
  ;(function collect(n) {
    if (n.package) packages.set(n.package, n)
    n.children?.forEach(collect)
  })(tree)
  return { packages, edges: edgesFor(packages) }

  function edgesFor(pkgs) {
    const out = []
    for (const [name] of [...pkgs].sort(([a], [b]) => a.localeCompare(b, "en"))) {
      const allowed = ALLOWED_DEPENDENCIES[name] ?? []
      for (const dep of [...allowed].sort()) {
        if (dep === name || !pkgs.has(dep)) continue
        out.push({ from: name, to: dep })
      }
    }
    return out
  }
}

/** Reads each package's declared runtime dependencies to mark edges as declared or allowed-only. */
export function markDeclared(root, edges, packages) {
  return edges.map((e) => {
    const dir = packages.get(e.from).path
    const pkg = JSON.parse(readFileSync(join(root, dir, "package.json"), "utf8"))
    const declared = { ...pkg.dependencies, ...pkg.peerDependencies, ...pkg.devDependencies }
    return { ...e, declared: e.to in declared }
  })
}

export function buildMapData(root) {
  const tree = buildTree(root)
  const { packages, edges } = buildEdges(tree)
  return { tree, edges: markDeclared(root, edges, packages) }
}

export function renderHtml(data, template) {
  const json = JSON.stringify(data).replace(/</g, "\\u003c")
  return template.replace("/*__MAP_DATA__*/", () => json)
}

// ── Curated layer diagram (archify) ──────────────────────────────────────────────────
// 7 components, derived edges, fixed positions (deterministic specification). Two simplifications
// keep the diagram readable, and both are stated in its cards (the interactive map shows every edge):
//  - the three apps are one component (the CLI's narrower boundary is a card line);
//  - apps → domain is a card line, not an edge (apps import domain types only; the edge would cut
//    through @jairus/application).

export const LAYER_GROUPS = [
  { id: "apps", type: "frontend", label: "Apps", sublabel: "portal · admin · cli", members: ["portal", "admin", "cli"], pos: [40, 230] },
  { id: "ui", type: "frontend", label: "@jairus/ui", sublabel: "design system", members: ["@jairus/ui"], pos: [360, 30] },
  { id: "guards", type: "security", label: "@jairus/guards", sublabel: "edge policy", members: ["@jairus/guards"], pos: [360, 130] },
  { id: "application", type: "backend", label: "@jairus/application", sublabel: "use-cases", members: ["@jairus/application"], pos: [360, 230] },
  { id: "providers", type: "cloud", label: "Providers", sublabel: "packages/infra (9)", members: PROVIDERS, pos: [360, 330] },
  { id: "branding", type: "external", label: "Branding", sublabel: "contract (core) · values (product)", members: ["@jairus/branding", "@product/branding"], pos: [360, 430] },
  { id: "domain", type: "backend", label: "@jairus/domain", sublabel: "model + ports", members: ["@jairus/domain"], pos: [700, 230] },
]
/** Allowed edges stated in a card instead of drawn. */
export const CARD_ONLY_EDGES = new Set(["apps>domain"])

export function buildArchifySpec() {
  const groupOf = new Map(LAYER_GROUPS.flatMap((g) => g.members.map((m) => [m, g.id])))
  const edges = new Set()
  for (const g of LAYER_GROUPS) {
    for (const member of g.members) {
      for (const dep of ALLOWED_DEPENDENCIES[member]) {
        const target = groupOf.get(dep)
        const key = `${g.id}>${target}`
        if (target && target !== g.id && !CARD_ONLY_EDGES.has(key)) edges.add(key)
      }
    }
  }
  return {
    schema_version: 1,
    diagram_type: "architecture",
    meta: { title: "jairus-starter — allowed dependencies between layers", output: "boundaries.html", quality_profile: "showcase" },
    components: LAYER_GROUPS.map((g) => ({ id: g.id, type: g.type, label: g.label, sublabel: g.sublabel, pos: g.pos, size: [190, 64] })),
    connections: [...edges].sort().map((e) => {
      const [from, to] = e.split(">")
      return { id: `${from}-to-${to}`, from, to, ...(to === "domain" ? {} : { variant: "dashed" }) }
    }),
    cards: [
      { dot: "emerald", title: "Arrows read “may depend on”", items: ["Derived from ALLOWED_DEPENDENCIES (dev-tools/tools/dependency-graph.mjs)", "Enforced in CI by the ESLint boundary rules"] },
      { dot: "cyan", title: "Not drawn", items: ["Apps also import @jairus/domain types; @jairus/config, repo-tools and @jairus/testing are build, lint and test support (devDependencies only)", "@jairus/plugin-kit (the plugin contract) is imported by the apps and plugins and imports @jairus/domain only", "apps/cli: only domain, branding, config and the providers' /cli and /provisioning entry points", "Vendor SDKs live only inside the providers"] },
    ],
  }
}

export function serializeSpec(spec) {
  return `${JSON.stringify(spec, null, 2)}\n`
}

export const sha256 = (text) => createHash("sha256").update(text).digest("hex")

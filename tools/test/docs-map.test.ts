import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { afterAll, describe, expect, it } from "vitest"
// @ts-expect-error — plain ESM module without type declarations
import { buildArchifySpec, buildMapData, CARD_ONLY_EDGES, parseReadmeHeader, renderHtml, serializeSpec, sha256 } from "../docs-map.mjs"

type Node = { id: string; name: string; kind: string; package?: string; readme?: string; layer?: string; statusKind?: string; tests?: number; coverage?: string; children?: Node[] }

describe("parseReadmeHeader", () => {
  it("reads layer, status, test count and coverage", () => {
    const md = "# @jairus/x\n\n> **Layer:** core — use-cases · **Imported by:** apps · **Status:** implemented — 79 tests, coverage 99.6% statements / 97% branches (gate: 90%)\n"
    expect(parseReadmeHeader(md)).toEqual({
      layer: "core — use-cases",
      status: "implemented — 79 tests, coverage 99.6% statements / 97% branches (gate: 90%)",
      statusKind: "implemented",
      tests: 79,
      coverage: "99.6% statements / 97% branches",
    })
  })

  it("handles a header without tests, and a README without a header", () => {
    expect(parseReadmeHeader("> **Layer:** tooling · **Status:** planned — later")).toMatchObject({ layer: "tooling", statusKind: "planned", tests: null, coverage: null })
    expect(parseReadmeHeader("# Plain README\n")).toBeNull()
    expect(parseReadmeHeader("> **Layer:** reserved")).toEqual({ layer: "reserved", status: null, statusKind: null, tests: null, coverage: null })
  })
})

describe("buildMapData (fixture repository)", () => {
  const root = mkdtempSync(join(tmpdir(), "docs-map-"))
  afterAll(() => rmSync(root, { recursive: true, force: true }))
  const file = (path: string, content = "") => {
    mkdirSync(join(root, path, ".."), { recursive: true })
    writeFileSync(join(root, path), content)
  }
  file("README.md", "# root\n")
  file("neon.ts", "export {}")
  file("notes.txt", "not a key file")
  file("apps/portal/package.json", JSON.stringify({ name: "portal", dependencies: { "@jairus/domain": "workspace:*" } }))
  file("apps/portal/src/server/composition.ts", "")
  file("apps/portal/node_modules/x/index.js", "")
  file("apps/portal/.next/cache.txt", "")
  file("packages/domain/package.json", JSON.stringify({ name: "@jairus/domain" }))
  file("packages/domain/README.md", "> **Layer:** core · **Status:** implemented — 44 tests, coverage 100%")
  file("packages/domain/src/billing/ports.ts", "")
  // A package the architecture has no rules for yet: shown, with no edges.
  file("packages/unruled/package.json", JSON.stringify({ name: "@jairus/unruled", dependencies: { "@jairus/domain": "workspace:*" } }))
  file(".github/workflows/ci.yml", "")
  file(".hidden/secret.ts", "")

  const data = buildMapData(root) as { tree: Node; edges: { from: string; to: string; declared: boolean }[] }
  const all: Node[] = []
  ;(function walk(n: Node) {
    all.push(n)
    n.children?.forEach(walk)
  })(data.tree)
  const ids = all.map((n) => n.id)

  it("shows folders and key files only; skips dependencies, build output and hidden folders", () => {
    expect(ids).toEqual(expect.arrayContaining(["neon.ts", "apps/portal/src/server/composition.ts", "packages/domain/src/billing/ports.ts", ".github/workflows/ci.yml"]))
    expect(ids.some((id) => id.includes("node_modules") || id.includes(".next") || id.startsWith(".hidden"))).toBe(false)
    expect(ids).not.toContain("notes.txt")
  })

  it("attaches package names, README links and header facts", () => {
    const domain = all.find((n) => n.id === "packages/domain")!
    expect(domain).toMatchObject({ package: "@jairus/domain", readme: "../../packages/domain/README.md", layer: "core", statusKind: "implemented", tests: 44, coverage: "100%" })
    expect(data.tree.readme).toBe("../../README.md")
  })

  it("derives allowed edges between present packages and marks the declared ones", () => {
    expect(data.edges).toEqual([{ from: "portal", to: "@jairus/domain", declared: true }])
  })

  it("is deterministic (sorted, no timestamps)", () => {
    expect(JSON.stringify(buildMapData(root))).toBe(JSON.stringify(data))
  })
})

describe("renderHtml", () => {
  it("embeds the data safely inside the script tag", () => {
    const html = renderHtml({ tree: { name: "</script><b>" } }, "<script>/*__MAP_DATA__*/</script>")
    expect(html).not.toContain("</script><b>")
    expect(html).toContain("\\u003c/script>")
  })
})

describe("buildArchifySpec", () => {
  const spec = buildArchifySpec() as { components: { id: string }[]; connections: { from: string; to: string }[] }

  it("has a bounded set of components and edges derived from ALLOWED_DEPENDENCIES", () => {
    expect(spec.components.length).toBeLessThanOrEqual(12)
    const keys = spec.connections.map((c) => `${c.from}>${c.to}`)
    expect(keys).toEqual(expect.arrayContaining(["apps>application", "application>domain", "providers>domain"]))
    expect(keys).not.toContain("application>providers")
  })

  it("keeps the card-only edges out of the drawing", () => {
    for (const edge of CARD_ONLY_EDGES as Set<string>) expect(spec.connections.map((c) => `${c.from}>${c.to}`)).not.toContain(edge)
  })

  it("serializes stably and hashes the exact bytes", () => {
    expect(serializeSpec(spec)).toBe(serializeSpec(buildArchifySpec()))
    expect(sha256("abc")).toBe("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad")
  })
})

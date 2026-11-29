#!/usr/bin/env node
// `pnpm docs:map`         regenerates dev-tools/architecture/repo-map.html and boundaries.architecture.json
// `pnpm docs:map --check` fails (exit 1) when either is stale, or when boundaries.html was not
//                         rendered from the current specification (see dev-tools/architecture/README.md)
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs"
import { join, resolve } from "node:path"
import { fileURLToPath } from "node:url"
import { buildArchifySpec, buildMapData, renderHtml, serializeSpec, sha256 } from "../docs-map.mjs"

const here = fileURLToPath(new URL(".", import.meta.url))
const root = resolve(here, "../../..")
const outDir = join(root, "dev-tools/architecture")
const check = process.argv.includes("--check")

const template = readFileSync(join(here, "../docs-map.template.html"), "utf8")
const outputs = [
  ["repo-map.html", renderHtml(buildMapData(root), template)],
  ["boundaries.architecture.json", serializeSpec(buildArchifySpec())],
]

if (!check) {
  mkdirSync(outDir, { recursive: true })
  for (const [name, content] of outputs) writeFileSync(join(outDir, name), content)
  console.log(`Repository map regenerated: ${outputs.map(([n]) => `dev-tools/architecture/${n}`).join(", ")}`)
  console.log("If boundaries.architecture.json changed, re-render the layer diagram: pnpm docs:boundaries")
  process.exit(0)
}

const problems = []
for (const [name, content] of outputs) {
  const file = join(outDir, name)
  if (!existsSync(file) || readFileSync(file, "utf8") !== content) problems.push(`dev-tools/architecture/${name} is stale — run pnpm docs:map`)
}
const receipt = join(outDir, "boundaries.spec.sha256")
const specHash = sha256(outputs[1][1])
if (!existsSync(join(outDir, "boundaries.html")) || !existsSync(receipt) || readFileSync(receipt, "utf8").trim() !== specHash) {
  problems.push("dev-tools/architecture/boundaries.html was not rendered from the current specification — run pnpm docs:boundaries")
}
if (problems.length) {
  console.error(`Repository map check failed:\n${problems.map((p) => `  - ${p}`).join("\n")}`)
  process.exit(1)
}
console.log("Repository map is current.")

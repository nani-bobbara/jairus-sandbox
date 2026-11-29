#!/usr/bin/env node
// `pnpm docs:boundaries`: renders dev-tools/architecture/boundaries.html from boundaries.architecture.json
// with the archify skill (local only — archify is not a repository dependency), then records the
// SHA-256 of the specification it rendered in boundaries.spec.sha256. `pnpm docs:map --check`
// compares that receipt with the current specification, so a stale diagram fails CI.
//
// Archify location: $ARCHIFY_HOME, else ~/.claude/skills/archify.
import { execFileSync } from "node:child_process"
import { existsSync, readFileSync, writeFileSync } from "node:fs"
import { homedir } from "node:os"
import { join, resolve } from "node:path"
import { fileURLToPath } from "node:url"
import { sha256 } from "../docs-map.mjs"

const root = resolve(fileURLToPath(new URL(".", import.meta.url)), "../../..")
const dir = join(root, "dev-tools/architecture")
const spec = join(dir, "boundaries.architecture.json")
const html = join(dir, "boundaries.html")
const archify = join(process.env.ARCHIFY_HOME ?? join(homedir(), ".claude/skills/archify"), "bin/archify.mjs")

if (!existsSync(spec)) {
  console.error("Missing boundaries.architecture.json — run pnpm docs:map first.")
  process.exit(1)
}
if (!existsSync(archify)) {
  console.error(`Archify not found at ${archify}. Install the archify skill or set ARCHIFY_HOME.`)
  process.exit(1)
}

let receipt
try {
  const out = execFileSync(process.execPath, [archify, "deliver", "architecture", spec, html, "--quality", "showcase", "--json"], { encoding: "utf8" })
  receipt = JSON.parse(out)
} catch (error) {
  console.error(`archify deliver failed — boundaries.html left unchanged:\n${error.stdout ?? error.message}`)
  process.exit(1)
}

const specHash = sha256(readFileSync(spec, "utf8"))
writeFileSync(join(dir, "boundaries.spec.sha256"), `${specHash}\n`)
console.log(`Layer diagram rendered: dev-tools/architecture/boundaries.html (spec sha256 ${specHash.slice(0, 12)}…)`)
void receipt

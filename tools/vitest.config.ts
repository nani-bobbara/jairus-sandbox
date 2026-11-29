import { defineConfig } from "vitest/config"
import { fileURLToPath } from "node:url"

// The tools' library modules are tested like any package (coverage gate 90%); the bin/ scripts are
// thin command-line wrappers, exercised by the gate itself.
export default defineConfig({
  test: {
    // This package's own module cache: the shared default (workspace root) is wiped after every
    // install, and packages tested in parallel then race to delete it.
    fsModuleCachePath: fileURLToPath(new URL("./node_modules/.vitest-cache", import.meta.url)),
    include: ["test/**/*.test.ts"],
    testTimeout: 30_000,
    coverage: {
      provider: "v8",
      include: ["docs-map.mjs"],
      thresholds: { lines: 90, branches: 90, functions: 90, statements: 90 },
    },
  },
})

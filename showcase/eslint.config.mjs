import js from "@eslint/js"
import tsParser from "@typescript-eslint/parser"

const browserGlobals = {
  CustomEvent: "readonly",
  Event: "readonly",
  FormData: "readonly",
  HTMLAnchorElement: "readonly",
  HTMLElement: "readonly",
  MessageEvent: "readonly",
  MutationObserver: "readonly",
  URL: "readonly",
  URLSearchParams: "readonly",
  document: "readonly",
  getComputedStyle: "readonly",
  history: "readonly",
  innerHeight: "readonly",
  innerWidth: "readonly",
  location: "readonly",
  requestAnimationFrame: "readonly",
  setTimeout: "readonly",
  window: "readonly",
}

const nodeGlobals = {
  console: "readonly",
  process: "readonly",
}

export default [
  {
    ignores: ["**/*.html", "**/node_modules/**"],
  },
  {
    files: ["**/*.{ts,tsx}"],
    languageOptions: {
      ecmaVersion: 2024,
      sourceType: "module",
      parser: tsParser,
      parserOptions: { ecmaFeatures: { jsx: true } },
      globals: { ...browserGlobals, ...nodeGlobals },
    },
    rules: {
      ...js.configs.recommended.rules,
      "no-unused-vars": ["error", { args: "none" }],
      // The showcase uses @hey-jairus/ui exactly as an app does: its public entry points only.
      "no-restricted-imports": ["error", {
        patterns: [
          { regex: "^@hey-jairus/(?!ui(/theme|/styles\\.css)?$)", message: "The showcase imports @hey-jairus/ui, @hey-jairus/ui/theme and @hey-jairus/ui/styles.css only." },
          { regex: "jairus-packages/", message: "Import @hey-jairus/ui by name, never a path into jairus-packages." },
        ],
      }],
    },
  },
]

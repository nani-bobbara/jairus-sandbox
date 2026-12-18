// The showcase covers @hey-jairus/ui's public surface: every exported component is rendered somewhere in
// the page's sources, and every value of its `variant` and `size` props is shown. Products build
// only on that surface (the UI contract), so each part of it is in front of a reviewer before it
// ships. Reads @hey-jairus/ui's declarations with the TypeScript checker: no browser, run once.
import { expect, test } from "@playwright/test"
import { readdirSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { fileURLToPath } from "node:url"
import ts from "typescript"

const SRC = fileURLToPath(new URL("../src", import.meta.url))
const PROPS = ["variant", "size"] as const

/** Exports not rendered by name, each with where it is seen instead (or why there is nothing to see).
 *  A new export is shown in the Components view, or listed here in review. */
const NOT_SHOWN: Record<string, string> = {
  ThemeScript: "sets the mode before paint; nothing visible",
  ThemeColorMeta: "the browser's theme-color meta; nothing visible",
  PopoverAnchor: "positions a popover; no look of its own",
  AlertDialog: "inside ConfirmDialog (Overlays, Page sections)",
  AlertDialogAction: "inside ConfirmDialog",
  AlertDialogCancel: "inside ConfirmDialog",
  AlertDialogContent: "inside ConfirmDialog",
  AlertDialogDescription: "inside ConfirmDialog",
  AlertDialogTitle: "inside ConfirmDialog",
  AlertDialogTrigger: "inside ConfirmDialog",
  Spinner: "inside a busy Button and IconButton (Buttons)",
  SheetHandle: "inside Sheet and Dialog on phones in Mobile app mode",
  ScrollBar: "inside ScrollArea",
  PasswordInput: "inside the auth forms (Sign-in tab)",
  PasswordStrength: "inside SignUpForm and ResetPasswordForm (Sign-in tab)",
  SocialSignIn: "inside SignInForm and SignUpForm (Sign-in tab)",
  WorkspaceMark: "inside WorkspaceSwitcher (Portal and Admin views)",
  Breadcrumbs: "inside AppShell's breadcrumbs (Admin view)",
  AppLink: "inside AppShell's navigation and Pagination",
}

/** @hey-jairus/ui's entry point, as TypeScript sees it: its source when linked, its declarations when installed. */
function entry() {
  const resolved = fileURLToPath(import.meta.resolve("@hey-jairus/ui"))
  return resolved.endsWith(".js") ? resolved.replace(/\.js$/, ".d.ts") : resolved
}

/** Every exported component, with the literal values of its variant and size props. */
function surface() {
  const file = entry()
  const program = ts.createProgram([file], { jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.ESNext, moduleResolution: ts.ModuleResolutionKind.Bundler, target: ts.ScriptTarget.ES2022, strict: true, skipLibCheck: true, noEmit: true })
  const checker = program.getTypeChecker()
  const module = checker.getSymbolAtLocation(program.getSourceFile(file)!)!
  const components: { name: string; props: Partial<Record<(typeof PROPS)[number], string[]>> }[] = []
  for (const exported of checker.getExportsOfModule(module)) {
    if (!/^[A-Z]/.test(exported.name)) continue
    const symbol = exported.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(exported) : exported
    if (!(symbol.flags & (ts.SymbolFlags.Function | ts.SymbolFlags.Variable))) continue
    const decl = symbol.valueDeclaration ?? symbol.declarations?.[0]
    if (!decl) continue
    const signature = checker.getTypeOfSymbolAtLocation(symbol, decl).getCallSignatures()[0]
    if (!signature) continue
    const returns = checker.typeToString(signature.getReturnType())
    if (!/Element|ReactNode/.test(returns)) continue
    const param = signature.getParameters()[0]
    const props: Partial<Record<(typeof PROPS)[number], string[]>> = {}
    if (param) {
      const type = checker.getTypeOfSymbolAtLocation(param, decl)
      for (const prop of PROPS) {
        const member = type.getProperty(prop)
        if (!member) continue
        const memberType = checker.getNonNullableType(checker.getTypeOfSymbolAtLocation(member, decl))
        const values = (memberType.isUnion() ? memberType.types : [memberType]).filter((t) => t.isStringLiteral()).map((t) => (t as ts.StringLiteralType).value)
        if (values.length) props[prop] = values.sort()
      }
    }
    components.push({ name: exported.name, props })
  }
  return components
}

function sources(dir: string): { file: string; text: string }[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? sources(join(dir, e.name)) : /\.tsx?$/.test(e.name) ? [{ file: e.name, text: readFileSync(join(dir, e.name), "utf8") }] : [],
  )
}

// Playwright reads the fixtures from the first argument: an empty pattern asks for none.
// eslint-disable-next-line no-empty-pattern
test("every @hey-jairus/ui component, and every value of its variant and size, is in the showcase", async ({}, info) => {
  test.skip(info.project.name !== "desktop", "reads source files: once is enough")
  const files = sources(SRC)
  const components = surface()
  expect(components.length, "components found in @hey-jairus/ui").toBeGreaterThan(40)
  const missing: string[] = []
  for (const { name, props } of components) {
    if (name in NOT_SHOWN) continue
    const using = files.filter((f) => new RegExp(`<${name}[\\s>/]`).test(f.text))
    if (!using.length) {
      missing.push(`${name}: never rendered`)
      continue
    }
    for (const [prop, values] of Object.entries(props)) {
      // Written out (variant="ghost"), passed in an object (variant: "ghost"), or chosen from a
      // list beside a dynamic prop (variant={v} with "ghost" in the same file).
      const unshown = values.filter(
        (value) => !using.some((f) => f.text.includes(`${prop}="${value}"`) || f.text.includes(`${prop}: "${value}"`) || (f.text.includes(`${prop}={`) && f.text.includes(`"${value}"`))),
      )
      // The default value shows wherever the prop is left out: one value may be unnamed, when some
      // use of the component omits the prop.
      const omitted = using.some((f) => [...f.text.matchAll(new RegExp(`<${name}\\b([^<>]|=>|\\{[^{}]*\\})*?>`, "g"))].some((tag) => !new RegExp(`\\b${prop}[=:]`).test(tag[0])))
      const named = omitted && unshown.length === 1 ? [] : unshown
      for (const value of named) missing.push(`${name}: ${prop}="${value}" never shown`)
    }
  }
  expect(missing).toEqual([])
})

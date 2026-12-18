// The app mocks (the Portal and Admin views of index.html): every screen of an app, built from the
// real @hey-jairus/ui components with sample data, clickable from screen to screen. They are the
// specification the apps' pages are built against: what each page shows, where each action lives,
// who may do what.
import { useEffect, useMemo, type ReactNode } from "react"
import { IconButton, Toaster, toast, type ButtonProps, type PrimaryAction } from "@hey-jairus/ui"
import { SpecNote } from "../spec"

export interface Screen {
  id: string
  /** The app route it mocks; links to it navigate here. */
  path: string
  label: string
  group: string
  /** Signed-out pages render without the app shell. */
  shell: boolean
}

/** An action in a member space, following the starter's rule: icon-only with its label as hover
 *  hint, except the primary action and form submits, which show their label from `sm` up. */
export function Act({ icon, label, variant = "outline", size, ...props }: { icon: ReactNode; label: string } & Omit<ButtonProps, "children" | "size"> & { size?: "sm" | "md" }) {
  const labelled = variant === "primary" || props.type === "submit"
  return <IconButton icon={icon} label={label} variant={variant} size={size ?? "md"} showLabel={labelled} {...props} />
}

/** A page's primary action for <PageHeader {...useHeaderAction(action)} />. */
export function useHeaderAction(action: PrimaryAction | null) {
  return action ? { primaryAction: action } : {}
}

/** Form-heavy pages (settings, profile): one readable column instead of the full content width, so
 *  fields stay a comfortable length on wide screens. The list and dashboard pages keep the full width.
 *  (A `content-narrow` size token in @hey-jairus/ui would replace the Tailwind step used here.) */
export function FormColumn({ children }: { children: ReactNode }) {
  return <div className="grid w-full max-w-3xl grid-cols-1 gap-6">{children}</div>
}

/** Something the mock shows that the starter cannot do yet: a missing use case or component. A Spec
 *  note: shown while the toolbar's Spec notes are on. */
export function Gap({ children }: { children: ReactNode }) {
  return <SpecNote kind="gap">{children}</SpecNote>
}

export interface MockContext {
  role: string
  screen: Screen
  navigate: (path: string) => void
}

/** Every link in the mock (nav, breadcrumbs, menus) dispatches this; see shims/link.tsx. */
export const NAVIGATE_EVENT = "review:navigate"
export const navigate = (path: string) => window.dispatchEvent(new CustomEvent(NAVIGATE_EVENT, { detail: path }))

/** The screen a path shows: exact, else the longest screen path it starts with (a detail page). */
function screenFor(screens: readonly Screen[], path: string) {
  const clean = path.split(/[?#]/)[0]!
  return screens.find((s) => s.path === clean) ?? [...screens].sort((a, b) => b.path.length - a.path.length).find((s) => clean.startsWith(`${s.path}/`))
}

/** An app's mock: its screens and roles, and how it renders a screen. */
export interface MockApp {
  screens: readonly Screen[]
  defaultScreen: string
  roles: readonly { id: string; label: string }[]
  /** Whether the mobile app mode applies (admin is web-first: never). */
  appMode: boolean
  render: (context: MockContext) => ReactNode
}

/** One app's current screen. Links inside it (nav, breadcrumbs, menus) move to the screen they name. */
export function MockView({ app, screenId, role, onScreen }: { app: MockApp; screenId: string; role: string; onScreen: (id: string) => void }) {
  const screen = app.screens.find((s) => s.id === screenId) ?? app.screens.find((s) => s.id === app.defaultScreen)!
  useEffect(() => {
    const onNavigate = (event: Event) => {
      const path = (event as CustomEvent<string>).detail
      const target = screenFor(app.screens, path)
      if (target) onScreen(target.id)
      else if (path && path !== "#") toast(`${path} is not in this mock`)
    }
    window.addEventListener(NAVIGATE_EVENT, onNavigate)
    return () => window.removeEventListener(NAVIGATE_EVENT, onNavigate)
  }, [app, onScreen])
  const context = useMemo(() => ({ role, screen, navigate }), [role, screen])
  // Keyed by screen and role: each screen starts fresh, scrolled to the top, as a page load does.
  return (
    <div key={`${screen.id}:${role}`} className={screen.shell ? "h-full" : "h-full overflow-auto"}>
      {app.render(context)}
      {screen.shell ? null : <Toaster />}
    </div>
  )
}

/** Sample latency: server actions take a moment, so busy states show. */
export const later = <T,>(value: T, ms = 700) => new Promise<T>((resolve) => setTimeout(() => resolve(value), ms))

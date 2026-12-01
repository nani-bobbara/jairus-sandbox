// The app mocks (portal.html, admin.html): every screen of an app, built from the real @jairus/ui
// components with sample data, clickable from screen to screen. They are the specification the
// apps' pages are built against: what each page shows, where each action lives, who may do what.
import { useEffect, useMemo, type ReactNode } from "react"
import { createRoot } from "react-dom/client"
import {
  NavigationProvider,
  IconButton,
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
  Toaster,
  TooltipProvider,
  toast,
  type ButtonProps,
  type PrimaryAction,
} from "@jairus/ui"
import ReviewLink from "../shims/link"
import { boot, DeviceStage, SettingsBar, useSettings, type AppModeRule, type Settings } from "../kit"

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
 *  (A `content-narrow` size token in @jairus/ui would replace the Tailwind step used here.) */
export function FormColumn({ children }: { children: ReactNode }) {
  return <div className="grid w-full max-w-3xl grid-cols-1 gap-6">{children}</div>
}

/** Something the mock shows that the starter cannot do yet: a missing use case or component. */
export function Gap({ children }: { children: ReactNode }) {
  return (
    <p data-slot="mock-gap" className="rounded-md border border-dashed border-warning bg-warning/10 px-3 py-2 text-sm text-foreground">
      <span className="font-semibold">Gap: </span>
      {children}
    </p>
  )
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

export function mount(options: {
  title: string
  screens: readonly Screen[]
  defaultScreen: string
  roles: readonly { id: string; label: string }[]
  appMode: AppModeRule
  render: (context: MockContext) => ReactNode
}) {
  const { initial, embedded } = boot({ tab: options.defaultScreen, role: options.roles[0]!.id }, options.appMode)
  const mobileMode = options.appMode({ ...initial, mobile: "app" })

  function Mock() {
    const [settings, set] = useSettings(initial, embedded, options.appMode)
    const screen = options.screens.find((s) => s.id === settings.tab) ?? options.screens.find((s) => s.id === options.defaultScreen)!
    useEffect(() => {
      const onNavigate = (event: Event) => {
        const path = (event as CustomEvent<string>).detail
        const target = screenFor(options.screens, path)
        if (target) set({ tab: target.id })
        else if (path && path !== "#") toast(`${path} is not in this mock`)
      }
      window.addEventListener(NAVIGATE_EVENT, onNavigate)
      return () => window.removeEventListener(NAVIGATE_EVENT, onNavigate)
    }, [set])
    const context = useMemo(() => ({ role: settings.role, screen, navigate }), [settings.role, screen])
    // Keyed by screen and role: each screen starts fresh, scrolled to the top, as a page load does.
    const app = (
      <>
        <div key={`${screen.id}:${settings.role}`} className={screen.shell ? "h-full" : "h-full overflow-auto"}>
          {options.render(context)}
          {screen.shell ? null : <Toaster />}
        </div>
      </>
    )
    if (embedded) return <TooltipProvider><div className="h-svh">{app}</div></TooltipProvider>
    return (
      <TooltipProvider>
        <div className="flex h-svh flex-col">
          <SettingsBar
            title={options.title}
            settings={settings}
            set={set}
            mobileMode={mobileMode}
            compact
            extra={<Pickers screens={options.screens} roles={options.roles} settings={settings} set={set} />}
          />
          <div className="min-h-0 flex-1">{settings.device === "desktop" ? app : <div className="h-full overflow-auto"><DeviceStage settings={settings} /></div>}</div>
        </div>
      </TooltipProvider>
    )
  }

  // The components link through the review page's stand-in (it announces the path instead of leaving).
  createRoot(document.getElementById("root")!).render(
    <NavigationProvider link={ReviewLink} usePathname={() => ""}>
      <Mock />
    </NavigationProvider>,
  )
}

function Pickers({
  screens,
  roles,
  settings,
  set,
}: {
  screens: readonly Screen[]
  roles: readonly { id: string; label: string }[]
  settings: Settings
  set: (patch: Partial<Settings>) => void
}) {
  const groups = [...new Set(screens.map((s) => s.group))]
  return (
    <>
      <Select value={settings.tab} onValueChange={(tab) => set({ tab })}>
        <SelectTrigger size="sm" className="w-52" aria-label="Screen">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {groups.map((group) => (
            <SelectGroup key={group}>
              <SelectLabel>{group}</SelectLabel>
              {screens
                .filter((s) => s.group === group)
                .map((s) => (
                  <SelectItem key={s.id} value={s.id}>
                    {s.label}
                  </SelectItem>
                ))}
            </SelectGroup>
          ))}
        </SelectContent>
      </Select>
      <Select value={settings.role} onValueChange={(role) => set({ role })}>
        <SelectTrigger size="sm" className="w-40" aria-label="Signed in as">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {roles.map((r) => (
            <SelectItem key={r.id} value={r.id}>
              {r.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </>
  )
}

/** Sample latency: server actions take a moment, so busy states show. */
export const later = <T,>(value: T, ms = 700) => new Promise<T>((resolve) => setTimeout(() => resolve(value), ms))

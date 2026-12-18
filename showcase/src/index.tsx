// index.html: the showcase, one page. The toolbar switches between three views of the real
// @hey-jairus/ui components: Portal and Admin (every screen of each app, clickable, per signed-in role)
// and Components (the design system). Every view setting is in the URL. Built by build.ts.
import { useCallback, useEffect, useMemo, useRef } from "react"
import { createRoot } from "react-dom/client"
import { NavigationProvider, TooltipProvider } from "@hey-jairus/ui"
import { ComponentsView } from "./component"
import { boot, DeviceStage, Toolbar, useSettings, type AppId, type AppModeRule, type PickerItem } from "./kit"
import { ADMIN } from "./mockups/admin"
import { MockView } from "./mockups/mock-kit"
import { PORTAL } from "./mockups/portal"
import { COMPONENT_TABS, DEFAULT_SECTION, SECTIONS, type SectionId } from "./sections"
import ReviewLink from "./shims/link"
import { COMPONENT_KINDS, SCREEN_KINDS, SpecContext } from "./spec"

const MOCKS = { portal: PORTAL, admin: ADMIN } as const

const APPS: readonly { id: AppId; label: string }[] = [
  { id: "portal", label: "Portal" },
  { id: "admin", label: "Admin" },
  { id: "components", label: "Components" },
]

/** The Components view's picker: its sections, grouped by tab. */
const SECTION_PICKER: readonly PickerItem[] = SECTIONS.map((s) => ({ id: s.id, label: s.label, group: COMPONENT_TABS.find((t) => t.id === s.tab)!.label }))

/** Where each view opens: its default screen (or section) and first role. */
const defaults = (app: AppId) => (app === "components" ? { screen: DEFAULT_SECTION, role: "" } : { screen: MOCKS[app].defaultScreen, role: MOCKS[app].roles[0]!.id })

/** The mobile app mode applies to the portal and the components; admin is web-first. */
const appMode: AppModeRule = (s) => (s.app === "components" ? true : MOCKS[s.app].appMode)

/** A Spec note's link inside the device frame asks the page around it to open the section. */
const OPEN_SECTION = "review:open-section"

const { initial, embedded } = boot(defaults, appMode)

function Review() {
  const [settings, set] = useSettings(initial, embedded, appMode)
  // Each view keeps its screen and role while another is shown.
  const memory = useRef<Record<AppId, { screen: string; role: string }>>({
    portal: defaults("portal"),
    admin: defaults("admin"),
    components: defaults("components"),
    [initial.app]: { screen: initial.screen, role: initial.role },
  })
  const current = useRef(settings)
  current.current = settings
  const show = useCallback(
    (app: AppId, screen?: string) => {
      const from = current.current
      memory.current[from.app] = { screen: from.screen, role: from.role }
      set({ app, ...memory.current[app], ...(screen ? { screen } : {}) })
    },
    [set],
  )
  const openSection = useCallback(
    (id: SectionId) => (embedded ? window.parent.postMessage({ type: OPEN_SECTION, id }, "*") : show("components", id)),
    [show],
  )
  useEffect(() => {
    if (embedded) return
    const onMessage = (event: MessageEvent<{ type?: string; id?: SectionId }>) => {
      if (event.data?.type === OPEN_SECTION && event.data.id) show("components", event.data.id)
    }
    window.addEventListener("message", onMessage)
    return () => window.removeEventListener("message", onMessage)
  }, [show])
  const onScreen = useCallback((screen: string) => set({ screen }), [set])
  const spec = useMemo(() => ({ on: settings.spec, openSection }), [settings.spec, openSection])

  const mock = settings.app === "components" ? null : MOCKS[settings.app]
  const view = mock ? (
    <MockView app={mock} screenId={settings.screen} role={settings.role} onScreen={onScreen} />
  ) : (
    <ComponentsView section={settings.screen} onSection={onScreen} />
  )

  let page
  if (embedded) page = mock ? <div className="h-svh">{view}</div> : view
  else {
    const toolbar = (
      <Toolbar
        settings={settings}
        set={set}
        apps={APPS}
        switchApp={show}
        screens={mock ? mock.screens : SECTION_PICKER}
        screenLabel={mock ? "Screen" : "Section"}
        roles={mock?.roles}
        mobileMode={appMode({ ...settings, mobile: "app" })}
        legend={mock ? SCREEN_KINDS : COMPONENT_KINDS}
      />
    )
    const stage = settings.device === "desktop" ? view : <DeviceStage settings={settings} />
    // An app fills the window under the toolbar, as on a device; the components page scrolls.
    page = mock ? (
      <div className="flex h-svh flex-col">
        {toolbar}
        <div className={settings.device === "desktop" ? "min-h-0 flex-1" : "min-h-0 flex-1 overflow-auto"}>{stage}</div>
      </div>
    ) : (
      <>
        {toolbar}
        {stage}
      </>
    )
  }
  return (
    <SpecContext.Provider value={spec}>
      <TooltipProvider>{page}</TooltipProvider>
    </SpecContext.Provider>
  )
}

// The components link through the review page's stand-in (it announces the path instead of leaving).
createRoot(document.getElementById("root")!).render(
  <NavigationProvider link={ReviewLink} usePathname={() => ""}>
    <Review />
  </NavigationProvider>,
)

// Shared by the review pages (component.html, portal.html, admin.html): the view settings carried in the
// URL, the review toolbar, the device frame, and the brand marks and top-bar actions of the sample
// apps. Each page is the real components; only this chrome belongs to the review.
import { Bell, CircleHelp, Monitor, SlidersHorizontal, Smartphone, Tablet } from "lucide-react"
import { useEffect, useId, useState, type ReactNode } from "react"
import {
  Badge,
  Button,
  IconButton,
  Label,
  PortalContainerProvider,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Sheet,
  SheetBody,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
  Switch,
  cn,
} from "@jairus/ui"
import { DEFAULT_PALETTE, PALETTE_CATALOG } from "@jairus/ui/theme"

export type Device = "desktop" | "tablet" | "phone"

export interface Settings {
  palette: string
  dark: boolean
  radius: string
  density: string
  mobile: string
  device: Device
  /** The open tab (component.html) or screen (the app mocks). */
  tab: string
  /** The app mocks: who is signed in (an organization role, or a staff role). */
  role: string
}

/** Real device viewports: the framed page gets exactly this width and height, so every breakpoint
 *  fires as on the device. */
const DEVICES: Record<Exclude<Device, "desktop">, { label: string; width: number; height: number }> = {
  tablet: { label: "Tablet", width: 820, height: 1180 },
  phone: { label: "Phone", width: 390, height: 844 },
}

/** The view as URL parameters (shareable; the device frame loads the page with them). */
export const toParams = (s: Settings, extra: Record<string, string> = {}) =>
  new URLSearchParams({
    palette: s.palette,
    mode: s.dark ? "dark" : "light",
    ...(s.radius ? { radius: s.radius } : {}),
    ...(s.density ? { density: s.density } : {}),
    ...(s.mobile ? { mobile: s.mobile } : {}),
    tab: s.tab,
    ...(s.role ? { role: s.role } : {}),
    ...(s.device !== "desktop" ? { device: s.device } : {}),
    ...extra,
  })

/** Whether the mobile app mode applies to a view (admin is web-first: never). */
export type AppModeRule = (settings: Settings) => boolean

function apply(settings: Settings, appMode: AppModeRule) {
  const root = document.documentElement
  root.dataset.palette = settings.palette
  root.classList.toggle("dark", settings.dark)
  const values = { radius: settings.radius, density: settings.density, mobile: appMode(settings) ? settings.mobile : "" }
  for (const [key, value] of Object.entries(values)) {
    if (value) root.dataset[key] = value
    else delete root.dataset[key]
  }
}

/** Reads the view from the URL (#palette=…&mode=dark&radius=…&density=…&mobile=app&tab=…&role=…
 *  &device=phone) and applies it to <html> before the first render, so nothing flashes.
 *  `embedded=1` is the page inside the device frame. */
export function boot(defaults: { tab: string; role?: string }, appMode: AppModeRule) {
  const params = new URLSearchParams(location.hash.slice(1))
  const device = params.get("device")
  const initial: Settings = {
    palette: params.get("palette") ?? DEFAULT_PALETTE,
    dark: params.get("mode") === "dark",
    radius: params.get("radius") ?? "",
    density: params.get("density") ?? "",
    mobile: params.get("mobile") ?? "",
    device: device === "tablet" || device === "phone" ? device : "desktop",
    tab: params.get("tab") ?? defaults.tab,
    role: params.get("role") ?? defaults.role ?? "",
  }
  apply(initial, appMode)
  return { initial, embedded: params.get("embedded") === "1" }
}

/** The view's state: applied to <html> and mirrored in the URL on every change. */
export function useSettings(initial: Settings, embedded: boolean, appMode: AppModeRule) {
  const [settings, setSettings] = useState(initial)
  const set = (patch: Partial<Settings>) => setSettings((current) => ({ ...current, ...patch }))
  useEffect(() => {
    apply(settings, appMode)
    if (!embedded) history.replaceState(null, "", `#${toParams(settings)}`)
  }, [settings, embedded, appMode])
  return [settings, set] as const
}

/** The review toolbar. `extra` holds the page's own pickers (screen, signed-in role). Phones get one
 *  row and the controls in a sheet, so the toolbar never fills the screen; `compact` (the app mocks)
 *  keeps only `extra` in the bar at every width, so the app below keeps its height. */
export function SettingsBar({
  title,
  settings,
  set,
  extra,
  mobileMode = true,
  compact = false,
}: {
  title: string
  settings: Settings
  set: (patch: Partial<Settings>) => void
  extra?: ReactNode
  mobileMode?: boolean
  compact?: boolean
}) {
  return (
    <div className="sticky top-0 z-40 flex items-center gap-3 border-b bg-card/90 px-4 py-3 backdrop-blur sm:flex-wrap sm:px-6">
      <span className="font-heading text-lg font-semibold">{title}</span>
      <Badge variant="outline">review</Badge>
      <div className="ml-auto hidden flex-wrap items-center gap-3 sm:flex">
        {extra}
        {compact ? null : <ViewControls settings={settings} set={set} mobileMode={mobileMode} />}
      </div>
      <Sheet>
        <SheetTrigger asChild>
          <Button variant="outline" size="sm" className={cn(compact ? "max-sm:ml-auto" : "ml-auto sm:hidden")}>
            <SlidersHorizontal /> View
          </Button>
        </SheetTrigger>
        <SheetContent side={compact ? "right" : "bottom"}>
          <SheetHeader>
            <SheetTitle>View</SheetTitle>
            <SheetDescription>What to show, and how: device, palette, mode, radius and density.</SheetDescription>
          </SheetHeader>
          <SheetBody className="flex flex-wrap items-center gap-3">
            {extra}
            <ViewControls settings={settings} set={set} mobileMode={mobileMode} />
          </SheetBody>
        </SheetContent>
      </Sheet>
    </div>
  )
}

function ViewControls({ settings, set, mobileMode }: { settings: Settings; set: (patch: Partial<Settings>) => void; mobileMode: boolean }) {
  const { palette, dark, radius, density, mobile, device } = settings
  const darkId = useId()
  return (
    <>
      <div role="radiogroup" aria-label="Device" className="flex rounded-md border bg-muted p-0.5">
        {(["desktop", "tablet", "phone"] as const).map((d) => {
          const Icon = { desktop: Monitor, tablet: Tablet, phone: Smartphone }[d]
          return (
            <button
              key={d}
              type="button"
              role="radio"
              aria-checked={device === d}
              onClick={() => set({ device: d })}
              className={cn(
                "flex h-control-xs items-center gap-1.5 rounded-sm px-2.5 text-sm font-medium text-muted-foreground transition-colors focus-ring [&_svg]:size-4",
                device === d && "bg-card text-foreground shadow-xs",
              )}
            >
              <Icon aria-hidden />
              {d[0]!.toUpperCase() + d.slice(1)}
            </button>
          )
        })}
      </div>
      <Select value={palette} onValueChange={(value) => set({ palette: value })}>
        <SelectTrigger size="sm" className="w-48" aria-label="Palette">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {PALETTE_CATALOG.map((p) => (
            <SelectItem key={p.id} value={p.id}>
              {p.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Select value={radius || "default"} onValueChange={(v) => set({ radius: v === "default" ? "" : v })}>
        <SelectTrigger size="sm" className="w-36" aria-label="Radius">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {["default", "none", "sm", "md", "lg", "xl"].map((r) => (
            <SelectItem key={r} value={r}>
              {r === "default" ? "Palette radius" : `Radius ${r}`}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Select value={density || "comfortable"} onValueChange={(v) => set({ density: v === "comfortable" ? "" : v })}>
        <SelectTrigger size="sm" className="w-36" aria-label="Density">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {["compact", "comfortable", "spacious"].map((d) => (
            <SelectItem key={d} value={d}>
              {d[0]!.toUpperCase() + d.slice(1)}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {mobileMode ? (
        <Select value={mobile || "responsive"} onValueChange={(v) => set({ mobile: v === "responsive" ? "" : v })}>
          <SelectTrigger size="sm" className="w-36" aria-label="Mobile mode">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="responsive">Responsive</SelectItem>
            <SelectItem value="app">Mobile app mode</SelectItem>
          </SelectContent>
        </Select>
      ) : null}
      <div className="flex items-center gap-2">
        <Switch id={darkId} checked={dark} onCheckedChange={(value) => set({ dark: value })} />
        <Label htmlFor={darkId}>Dark</Label>
      </div>
    </>
  )
}

/** The page at a device's real viewport: this same file, framed at that exact size. */
export function DeviceStage({ settings }: { settings: Settings }) {
  const device = DEVICES[settings.device as Exclude<Device, "desktop">]
  const src = `${location.href.split("#")[0]}#${toParams({ ...settings, device: "desktop" }, { embedded: "1" })}`
  const phone = settings.device === "phone"
  return (
    <div className="flex flex-col items-center gap-4 px-4 py-8">
      <div className="grid max-w-2xl gap-1 text-center">
        <p className="font-heading text-lg font-semibold">
          {device.label} · {device.width} × {device.height}
        </p>
        <p className="text-sm text-muted-foreground">
          Layout is real: the framed page has exactly this viewport, so every breakpoint fires as on the device. Touch-only
          behaviour (44 px targets, long-press labels, 16 px fields) needs a touch screen: check it on a phone, or in your
          browser&apos;s device toolbar (F12).
        </p>
      </div>
      <div className={cn("shrink-0 overflow-hidden border-zinc-900 bg-zinc-900 shadow-xl ring-1 ring-zinc-700", phone ? "rounded-[2.75rem] border-[12px]" : "rounded-[2rem] border-[14px]")}>
        <iframe
          key={src}
          src={src}
          title={`${device.label} preview`}
          width={device.width}
          height={device.height}
          className={cn("block bg-background", phone ? "rounded-[2rem]" : "rounded-[1.25rem]")}
        />
      </div>
    </div>
  )
}

/** A preview window: the app fills it as it fills a device's screen, and its drawer, sheets and
 *  dialogs open inside it (the portal container), not over the review page. */
export function Frame({ children, scroll = false, className }: { children: ReactNode; scroll?: boolean; className?: string }) {
  const [container, setContainer] = useState<HTMLElement | null>(null)
  return (
    <div ref={setContainer} className={cn("relative h-[52rem] overflow-hidden rounded-xl border shadow-md [transform:translateZ(0)]", className)}>
      <PortalContainerProvider container={container}>
        <div className={cn("h-full", scroll && "overflow-auto")}>{children}</div>
      </PortalContainerProvider>
    </div>
  )
}

export function BrandMark({ mark }: { mark: ReactNode }) {
  return <span className="grid size-7 shrink-0 place-items-center rounded-md bg-primary text-primary-foreground [&_svg]:size-4">{mark}</span>
}

export function Brand({ name, mark, tag }: { name: string; mark: ReactNode; tag?: string }) {
  return (
    <a href="#" className="flex min-w-0 items-center gap-2 rounded-md px-1 focus-ring" onClick={(e) => e.preventDefault()}>
      <BrandMark mark={mark} />
      <span className="truncate font-heading text-lg font-semibold">{name}</span>
      {tag ? (
        <Badge variant="outline" className="shrink-0">
          {tag}
        </Badge>
      ) : null}
    </a>
  )
}

/** Top-bar actions both apps share: notifications (with an unread dot) and help. */
export function TopbarActions({ unread }: { unread?: boolean }) {
  return (
    <>
      <span className="relative">
        <IconButton icon={<Bell />} label={unread ? "Notifications (3 unread)" : "Notifications"} size="sm" side="bottom" />
        {unread ? <span aria-hidden className="pointer-events-none absolute top-1.5 right-1.5 size-2 rounded-full bg-primary ring-2 ring-background" /> : null}
      </span>
      <IconButton icon={<CircleHelp />} label="Help" size="sm" side="bottom" />
    </>
  )
}

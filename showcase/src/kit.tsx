// The review chrome of the single showcase page (index.html): the view carried in the URL, the one
// toolbar (app, screen, role, device, palette, mode, view options, Spec notes), the device frame,
// and the brand marks and top-bar actions of the sample apps. The views below it are the real
// @jairus/ui components; only this chrome belongs to the review.
import { Bell, CircleHelp, Monitor, Moon, SlidersHorizontal, Smartphone, Sun, Tablet } from "lucide-react"
import { useCallback, useEffect, useId, useState, type ReactNode } from "react"
import {
  Badge,
  Button,
  IconButton,
  Label,
  PortalContainerProvider,
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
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
  ToggleGroup,
  ToggleGroupItem,
  Tooltip,
  TooltipContent,
  TooltipTrigger,
  cn,
} from "@jairus/ui"
import { accentColor, DEFAULT_PALETTE, PALETTE_CATALOG } from "@jairus/ui/theme"
import { SpecLegend, type SpecKind } from "./spec"

export type AppId = "portal" | "admin" | "components"
export type Device = "desktop" | "tablet" | "phone"

export interface Settings {
  /** The view: an app's screens, or the design system. */
  app: AppId
  /** The app's screen, or the Components view's section. */
  screen: string
  /** Who is signed in (an organization role, or a staff role); unused by the Components view. */
  role: string
  palette: string
  dark: boolean
  radius: string
  density: string
  mobile: string
  device: Device
  /** Spec notes shown. */
  spec: boolean
}

/** Real device viewports: the framed page gets exactly this width and height, so every breakpoint
 *  fires as on the device. */
const DEVICES: Record<Exclude<Device, "desktop">, { label: string; width: number; height: number }> = {
  tablet: { label: "Tablet", width: 820, height: 1180 },
  phone: { label: "Phone", width: 390, height: 844 },
}

const APP_IDS: readonly AppId[] = ["portal", "admin", "components"]

/** The view as URL parameters (shareable; the device frame loads the page with them). */
export const toParams = (s: Settings, extra: Record<string, string> = {}) =>
  new URLSearchParams({
    app: s.app,
    screen: s.screen,
    ...(s.role && s.app !== "components" ? { role: s.role } : {}),
    palette: s.palette,
    mode: s.dark ? "dark" : "light",
    ...(s.radius ? { radius: s.radius } : {}),
    ...(s.density ? { density: s.density } : {}),
    ...(s.mobile ? { mobile: s.mobile } : {}),
    ...(s.device !== "desktop" ? { device: s.device } : {}),
    ...(s.spec ? { spec: "1" } : {}),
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

/** Reads the view from the URL (#app=portal&screen=members&role=owner&palette=…&mode=dark&radius=…
 *  &density=…&mobile=app&device=phone&spec=1) and applies it to <html> before the first render, so
 *  nothing flashes. `embedded=1` is the page inside the device frame. */
export function boot(defaults: (app: AppId) => { screen: string; role: string }, appMode: AppModeRule) {
  const params = new URLSearchParams(location.hash.slice(1))
  const app = APP_IDS.find((id) => id === params.get("app")) ?? "portal"
  const device = params.get("device")
  const initial: Settings = {
    app,
    screen: params.get("screen") ?? defaults(app).screen,
    role: params.get("role") ?? defaults(app).role,
    palette: params.get("palette") ?? DEFAULT_PALETTE,
    dark: params.get("mode") === "dark",
    radius: params.get("radius") ?? "",
    density: params.get("density") ?? "",
    mobile: params.get("mobile") ?? "",
    device: device === "tablet" || device === "phone" ? device : "desktop",
    spec: params.get("spec") === "1",
  }
  apply(initial, appMode)
  return { initial, embedded: params.get("embedded") === "1" }
}

/** The view's state: applied to <html> and mirrored in the URL on every change. */
export function useSettings(initial: Settings, embedded: boolean, appMode: AppModeRule) {
  const [settings, setSettings] = useState(initial)
  const set = useCallback((patch: Partial<Settings>) => setSettings((current) => ({ ...current, ...patch })), [])
  useEffect(() => {
    apply(settings, appMode)
    if (!embedded) history.replaceState(null, "", `#${toParams(settings)}`)
  }, [settings, embedded, appMode])
  return [settings, set] as const
}

export interface PickerItem {
  id: string
  label: string
  group: string
}

export interface ToolbarProps {
  settings: Settings
  set: (patch: Partial<Settings>) => void
  apps: readonly { id: AppId; label: string }[]
  switchApp: (app: AppId) => void
  /** The screen (an app) or section (Components) picker. */
  screens: readonly PickerItem[]
  screenLabel: string
  /** Who may be signed in; absent for the Components view. */
  roles?: readonly { id: string; label: string }[]
  /** Whether the mobile app mode applies to this view (admin: never). */
  mobileMode: boolean
  legend: readonly SpecKind[]
}

/** The review toolbar, in the order of the screen spec: app, screen, signed in as, device, palette,
 *  mode, Spec notes; radius, density and the mobile app mode in the View sheet. Narrow screens keep
 *  the app switch and the View sheet in the bar; the sheet holds every control at every width. */
export function Toolbar(props: ToolbarProps) {
  const { settings, set, apps, switchApp } = props
  return (
    <div data-review="toolbar" className="sticky top-0 z-40 grid gap-2 border-b bg-card/95 px-4 py-2.5 backdrop-blur sm:px-6">
      <div className="flex items-center gap-3">
        <span className="flex shrink-0 items-center gap-2">
          <span className="font-heading text-lg font-semibold">Jairus</span>
          <Badge variant="outline" className="max-sm:hidden 2xl:inline-flex xl:hidden">
            review
          </Badge>
        </span>
        <ToggleGroup
          type="single"
          variant="outline"
          size="sm"
          aria-label="App"
          value={settings.app}
          onValueChange={(value) => value && switchApp(value as AppId)}
        >
          {apps.map((a) => (
            <ToggleGroupItem key={a.id} value={a.id}>
              {a.label}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        <div className="hidden items-center gap-2 md:flex">
          <ScreenPicker {...props} />
          {props.roles ? <RolePicker {...props} roles={props.roles} /> : null}
        </div>
        <div className="ml-auto hidden items-center gap-2 xl:flex">
          <DevicePicker settings={settings} set={set} />
          <PalettePicker settings={settings} set={set} />
          <ModePicker settings={settings} set={set} />
          <SpecSwitch settings={settings} set={set} />
        </div>
        <Sheet>
          <SheetTrigger asChild>
            <Button variant="outline" size="sm" className="max-xl:ml-auto">
              <SlidersHorizontal /> View
            </Button>
          </SheetTrigger>
          <SheetContent side="right">
            <SheetHeader>
              <SheetTitle>View</SheetTitle>
              <SheetDescription>What to show, and how: screen, role, device, palette, mode, radius, density and Spec notes.</SheetDescription>
            </SheetHeader>
            <SheetBody className="grid content-start gap-4">
              <ScreenPicker {...props} />
              {props.roles ? <RolePicker {...props} roles={props.roles} /> : null}
              <DevicePicker settings={settings} set={set} />
              <PalettePicker settings={settings} set={set} wrap />
              <ModePicker settings={settings} set={set} />
              <ViewOptions settings={settings} set={set} mobileMode={props.mobileMode} />
              <SpecSwitch settings={settings} set={set} />
            </SheetBody>
          </SheetContent>
        </Sheet>
      </div>
      {settings.spec ? <SpecLegend kinds={props.legend} /> : null}
    </div>
  )
}

type Controls = { settings: Settings; set: (patch: Partial<Settings>) => void }

function ScreenPicker({ settings, set, screens, screenLabel }: ToolbarProps) {
  const groups = [...new Set(screens.map((s) => s.group))]
  return (
    <Select value={settings.screen} onValueChange={(screen) => set({ screen })}>
      <SelectTrigger size="sm" className="w-52" aria-label={screenLabel}>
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
  )
}

function RolePicker({ settings, set, roles }: ToolbarProps & { roles: NonNullable<ToolbarProps["roles"]> }) {
  return (
    <Select value={settings.role} onValueChange={(role) => set({ role })}>
      <SelectTrigger size="sm" className="w-48" aria-label="Signed in as">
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
  )
}

const DEVICE_ICONS = { desktop: Monitor, tablet: Tablet, phone: Smartphone } as const

function DevicePicker({ settings, set }: Controls) {
  return (
    <ToggleGroup type="single" variant="outline" size="sm" aria-label="Device" value={settings.device} onValueChange={(value) => value && set({ device: value as Device })}>
      {(["desktop", "tablet", "phone"] as const).map((d) => {
        const Icon = DEVICE_ICONS[d]
        const label = d[0]!.toUpperCase() + d.slice(1)
        return (
          <ToggleGroupItem key={d} value={d} aria-label={label} title={label}>
            <Icon aria-hidden />
          </ToggleGroupItem>
        )
      })}
    </ToggleGroup>
  )
}

/** The whole @jairus/ui palette catalogue as swatches, each in its primary colour. */
function PalettePicker({ settings, set, wrap = false }: Controls & { wrap?: boolean }) {
  return (
    <ToggleGroup
      type="single"
      size="sm"
      aria-label="Palette"
      value={settings.palette}
      onValueChange={(value) => value && set({ palette: value })}
      className={cn(wrap && "flex-wrap")}
    >
      {PALETTE_CATALOG.map((p) => (
        <Tooltip key={p.id}>
          <TooltipTrigger asChild>
            <ToggleGroupItem value={p.id} aria-label={p.label} className="min-w-0 rounded-md! px-1">
              <span aria-hidden className="size-4 rounded-full ring-1 ring-border ring-offset-1 ring-offset-card" style={{ background: accentColor(p.id) }} />
            </ToggleGroupItem>
          </TooltipTrigger>
          <TooltipContent>{p.label}</TooltipContent>
        </Tooltip>
      ))}
    </ToggleGroup>
  )
}

function ModePicker({ settings, set }: Controls) {
  return (
    <ToggleGroup type="single" variant="outline" size="sm" aria-label="Mode" value={settings.dark ? "dark" : "light"} onValueChange={(value) => value && set({ dark: value === "dark" })}>
      <ToggleGroupItem value="light" aria-label="Light" title="Light">
        <Sun aria-hidden />
      </ToggleGroupItem>
      <ToggleGroupItem value="dark" aria-label="Dark" title="Dark">
        <Moon aria-hidden />
      </ToggleGroupItem>
    </ToggleGroup>
  )
}

function SpecSwitch({ settings, set }: Controls) {
  const id = useId()
  return (
    <div className="flex items-center gap-2">
      <Switch id={id} checked={settings.spec} onCheckedChange={(spec) => set({ spec })} />
      <Label htmlFor={id} className="whitespace-nowrap">
        Spec notes
      </Label>
    </div>
  )
}

function ViewOptions({ settings, set, mobileMode }: Controls & { mobileMode: boolean }) {
  const { radius, density, mobile } = settings
  return (
    <>
      <Select value={radius || "default"} onValueChange={(v) => set({ radius: v === "default" ? "" : v })}>
        <SelectTrigger size="sm" className="w-48" aria-label="Radius">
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
        <SelectTrigger size="sm" className="w-48" aria-label="Density">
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
          <SelectTrigger size="sm" className="w-48" aria-label="Mobile mode">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="responsive">Responsive</SelectItem>
            <SelectItem value="app">Mobile app mode</SelectItem>
          </SelectContent>
        </Select>
      ) : null}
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

/** The sample brand's logos, the starter's neutral mark, inline (the showcase is one HTML file): drawn
 *  with @jairus/ui's BrandLockup, as the starter draws its product's brand. */
export const SAMPLE_LOGO = {
  light: "data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%2032%2032%22%20width%3D%2232%22%20height%3D%2232%22%20role%3D%22img%22%20aria-label%3D%22Logo%22%3E%3Ctitle%3ELogo%3C%2Ftitle%3E%3Crect%20x%3D%222%22%20y%3D%222%22%20width%3D%2228%22%20height%3D%2228%22%20rx%3D%227%22%20fill%3D%22none%22%20stroke%3D%22currentColor%22%20stroke-width%3D%222.5%22%2F%3E%3Ccircle%20cx%3D%2216%22%20cy%3D%2216%22%20r%3D%225%22%20fill%3D%22currentColor%22%2F%3E%3C%2Fsvg%3E",
  dark: "data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20color%3D%22white%22%20viewBox%3D%220%200%2032%2032%22%20width%3D%2232%22%20height%3D%2232%22%20role%3D%22img%22%20aria-label%3D%22Logo%22%3E%3Ctitle%3ELogo%3C%2Ftitle%3E%3Crect%20x%3D%222%22%20y%3D%222%22%20width%3D%2228%22%20height%3D%2228%22%20rx%3D%227%22%20fill%3D%22none%22%20stroke%3D%22currentColor%22%20stroke-width%3D%222.5%22%2F%3E%3Ccircle%20cx%3D%2216%22%20cy%3D%2216%22%20r%3D%225%22%20fill%3D%22currentColor%22%2F%3E%3C%2Fsvg%3E",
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

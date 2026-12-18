// Spec notes: the review layer over the real components (never part of @hey-jairus/ui or an app). With
// the toolbar's "Spec notes" on, a marked part of a Portal or Admin screen gets a dashed outline in
// its kind's colour and a label naming what decides it (a policy, the plan, a plugin, an AppShell
// slot, or a gap) and, where it has one, a link to the @hey-jairus/ui section in the Components view.
// In the Components view, each section lists its states, accessibility notes and gaps. Off, every
// marker renders its children alone: the screens are exactly the app's DOM.
import { createContext, useContext, type ReactNode } from "react"
import { Badge, cn } from "@hey-jairus/ui"
import { sectionOf, type SectionId } from "./sections"

export type SpecKind = "policy" | "plan" | "plugin" | "slot" | "gap" | "state" | "a11y"

type BadgeVariant = "info" | "success" | "primary" | "neutral" | "warning" | "outline"

/** Each kind: its label, its legend line, the badge it shows in and the outline it draws. */
export const SPEC_KINDS: Record<SpecKind, { label: string; legend: string; badge: BadgeVariant; outline: string }> = {
  policy: { label: "Policy", legend: "@product/branding", badge: "info", outline: "outline-info" },
  plan: { label: "Plan", legend: "features and limits", badge: "success", outline: "outline-success" },
  plugin: { label: "Plugin", legend: "nav, audit, export", badge: "primary", outline: "outline-primary" },
  slot: { label: "Slot", legend: "an AppShell prop", badge: "neutral", outline: "outline-muted-foreground" },
  gap: { label: "Gap", legend: "not built yet", badge: "warning", outline: "outline-warning" },
  state: { label: "State", legend: "what it shows, and when", badge: "outline", outline: "outline-border" },
  a11y: { label: "Accessibility", legend: "usable by everyone", badge: "info", outline: "outline-info" },
}

/** The kinds each view's legend lists. */
export const SCREEN_KINDS: readonly SpecKind[] = ["policy", "plan", "plugin", "slot", "gap"]
export const COMPONENT_KINDS: readonly SpecKind[] = ["state", "a11y", "gap"]

export interface SpecState {
  on: boolean
  /** Opens a section of the Components view. */
  openSection: (id: SectionId) => void
}

export const SpecContext = createContext<SpecState>({ on: false, openSection: () => {} })
export const useSpec = () => useContext(SpecContext)

/** Marks a part of a screen. `section` names the @hey-jairus/ui section it is built from. */
export function Spec({
  kind,
  note,
  section,
  inline = false,
  align = "start",
  className,
  children,
}: {
  kind: SpecKind
  note: string
  section?: SectionId
  /** Shrink to the part's own width, inside text or a row (a hint line, a slot, the legal line). */
  inline?: boolean
  /** Which edge the label starts from: "end" for a part at the window's right edge. */
  align?: "start" | "end"
  className?: string
  children: ReactNode
}) {
  const { on, openSection } = useSpec()
  if (!on) return <>{children}</>
  const target = section ? sectionOf(section) : undefined
  // Inline: a span, so it can sit in text (the legal line) without breaking the paragraph.
  const Wrapper = inline ? "span" : "div"
  return (
    <Wrapper
      data-spec={kind}
      className={cn(
        "relative rounded-md outline-[1.5px] outline-offset-[3px] outline-dashed",
        SPEC_KINDS[kind].outline,
        inline ? "inline-block w-fit justify-self-start" : "block",
        // Room for the label above the part, so it never covers it. A slot sits in a bar with room above.
        kind !== "slot" && "pt-5",
        className,
      )}
    >
      {children}
      <span
        className={cn(
          "pointer-events-none absolute z-30 flex items-center gap-1",
          kind === "slot" ? "-top-3" : "top-0",
          align === "end" ? "right-0 flex-row-reverse" : "left-0 max-w-full",
        )}
      >
        <Badge variant={SPEC_KINDS[kind].badge} className="truncate shadow-xs">
          {SPEC_KINDS[kind].label} · {note}
        </Badge>
        {target ? (
          <button
            type="button"
            className="pointer-events-auto shrink-0 rounded-sm focus-ring"
            onClick={() => openSection(target.id)}
            title={`Open ${target.label} in the Components view`}
          >
            <Badge variant="outline" className="bg-card shadow-xs">
              @hey-jairus/ui: {target.label}
            </Badge>
          </button>
        ) : null}
      </span>
    </Wrapper>
  )
}

/** A note on its own line: what the screen cannot show yet (kind "gap"), or a decision with no single
 *  part to mark. Shown only with Spec notes on. */
export function SpecNote({ kind = "gap", children }: { kind?: SpecKind; children: ReactNode }) {
  const { on } = useSpec()
  if (!on) return null
  return (
    <p data-spec-note={kind} className={cn("rounded-md border border-dashed px-3 py-2 text-sm text-foreground", kind === "gap" ? "border-warning bg-warning/10" : "border-border bg-muted")}>
      <span className="font-semibold">{SPEC_KINDS[kind].label}: </span>
      {children}
    </p>
  )
}

/** The Components view: a section's notes, listed under its title. */
export function SpecNotes({ notes }: { notes?: readonly { kind: SpecKind; text: string }[] }) {
  const { on } = useSpec()
  if (!on || !notes?.length) return null
  return (
    <ul data-spec-notes className="grid gap-1.5 rounded-md border border-dashed bg-muted/50 p-3 text-sm">
      {notes.map((n) => (
        <li key={n.text} className="flex items-start gap-2">
          <Badge variant={SPEC_KINDS[n.kind].badge} className="mt-px shrink-0">
            {SPEC_KINDS[n.kind].label}
          </Badge>
          <span>{n.text}</span>
        </li>
      ))}
    </ul>
  )
}

/** What each colour means, under the toolbar while Spec notes are on. */
export function SpecLegend({ kinds }: { kinds: readonly SpecKind[] }) {
  return (
    <ul aria-label="Spec notes legend" className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-muted-foreground">
      {kinds.map((kind) => (
        <li key={kind} className="flex items-center gap-1.5">
          <Badge variant={SPEC_KINDS[kind].badge}>{SPEC_KINDS[kind].label}</Badge>
          {SPEC_KINDS[kind].legend}
        </li>
      ))}
    </ul>
  )
}

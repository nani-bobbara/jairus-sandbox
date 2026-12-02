// The Components view's sections, in page order, grouped by its tabs: the toolbar's section picker,
// the anchors a Spec note in the Portal and Admin views links to, and each <Section id>.
export const COMPONENT_TABS = [
  { id: "foundations", label: "Foundations" },
  { id: "components", label: "Components" },
  { id: "auth", label: "Sign-in" },
  { id: "a11y", label: "Accessibility" },
] as const

export type ComponentTab = (typeof COMPONENT_TABS)[number]["id"]

export const SECTIONS = [
  { id: "colour-tokens", label: "Colour tokens", tab: "foundations" },
  { id: "type-scale", label: "Type scale", tab: "foundations" },
  { id: "control-heights", label: "Control heights", tab: "foundations" },
  { id: "radius-elevation", label: "Radius and elevation", tab: "foundations" },
  { id: "buttons", label: "Buttons", tab: "components" },
  { id: "forms", label: "Forms", tab: "components" },
  { id: "choice", label: "Choice, range and progress", tab: "components" },
  { id: "popovers", label: "Popovers, previews and regions", tab: "components" },
  { id: "status", label: "Status", tab: "components" },
  { id: "overlays", label: "Overlays", tab: "components" },
  { id: "cards", label: "Cards, tabs, avatars, loading", tab: "components" },
  { id: "page-sections", label: "Page sections", tab: "components" },
  { id: "sheets", label: "Sheets and action menus", tab: "components" },
  { id: "states", label: "States", tab: "components" },
  { id: "disclosure", label: "Disclosure (expandable rows)", tab: "components" },
  { id: "auth-pages", label: "Auth pages", tab: "auth" },
  { id: "contrast", label: "Contrast report", tab: "a11y" },
] as const satisfies readonly { id: string; label: string; tab: ComponentTab }[]

export type SectionId = (typeof SECTIONS)[number]["id"]

export const DEFAULT_SECTION: SectionId = "buttons"

export const sectionOf = (id: string) => SECTIONS.find((s) => s.id === id)
export const firstSectionOf = (tab: string) => SECTIONS.find((s) => s.tab === tab)!.id

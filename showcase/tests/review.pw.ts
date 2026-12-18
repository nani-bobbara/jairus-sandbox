// The single page itself (index.html), per device: one toolbar switches Portal, Admin and Components;
// each view keeps its screen and role while another is shown; the URL carries the whole view; the
// Spec notes layer is absent until switched on, then marks the screens, shows its legend and links
// a marked part to its @hey-jairus/ui section; the toolbar never widens the page.
import { expect, test, type Page } from "@playwright/test"

const PAGE = new URL("../index.html", import.meta.url).href

async function open(page: Page, view: Record<string, string>) {
  await page.goto(`${PAGE}#${new URLSearchParams({ palette: "obsidian-gold", mode: "light", ...view })}`, { waitUntil: "domcontentloaded" })
  // Only the hash differs between views, so reload to boot the page on the new one.
  await page.reload({ waitUntil: "domcontentloaded" })
  await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible()
}

const app = (page: Page) => page.getByRole("radiogroup", { name: "App" })
const hash = (page: Page) => page.evaluate(() => Object.fromEntries(new URLSearchParams(location.hash.slice(1))))

test("one page, three views: each keeps its screen and role, and the URL follows", async ({ page }) => {
  await open(page, { app: "portal", screen: "billing", role: "admin" })
  await expect(page.getByRole("heading", { level: 1, name: "Billing" })).toBeVisible()

  await app(page).getByRole("radio", { name: "Admin" }).click()
  await expect(page.getByRole("heading", { level: 1, name: "Subscribers" })).toBeVisible()
  expect(await hash(page)).toMatchObject({ app: "admin", screen: "subscribers", role: "super_admin" })

  await app(page).getByRole("radio", { name: "Components" }).click()
  await expect(page.getByRole("tab", { name: "Components", selected: true })).toBeVisible()
  expect(await hash(page)).toMatchObject({ app: "components", screen: "buttons" })
  expect(await hash(page)).not.toHaveProperty("role")

  await app(page).getByRole("radio", { name: "Portal" }).click()
  await expect(page.getByRole("heading", { level: 1, name: "Billing" })).toBeVisible()
  await expect(page.getByText("Only an owner can manage billing")).toBeVisible()
  expect(await hash(page)).toMatchObject({ app: "portal", screen: "billing", role: "admin" })
})

test("Spec notes: off, the screen is the app alone; on, markers, gap notes and the legend", async ({ page }, info) => {
  await open(page, { app: "portal", screen: "settings", role: "owner" })
  await expect(page.locator("[data-spec], [data-spec-note]")).toHaveCount(0)
  await expect(page.getByRole("list", { name: "Spec notes legend" })).toHaveCount(0)

  await open(page, { app: "portal", screen: "settings", role: "owner", spec: "1" })
  await expect(page.locator("[data-spec=plan]").first()).toBeAttached()
  await expect(page.locator("[data-spec=policy]").first()).toBeAttached()
  await expect(page.locator("[data-spec-note=gap]").first()).toBeVisible()
  // The legend sits in the toolbar (the View sheet holds the switch on narrow screens).
  const legend = page.getByRole("list", { name: "Spec notes legend" })
  await expect(legend).toBeVisible()
  for (const kind of ["Policy", "Plan", "Plugin", "Slot", "Gap"]) await expect(legend.getByText(kind, { exact: true })).toBeVisible()
  if (info.project.name === "desktop") {
    await page.getByRole("switch", { name: "Spec notes" }).click()
    await expect(page.locator("[data-spec], [data-spec-note]")).toHaveCount(0)
    expect(await hash(page)).not.toHaveProperty("spec")
  }
})

test("Spec notes: a marked part links to its @hey-jairus/ui section in the Components view", async ({ page }) => {
  await open(page, { app: "portal", screen: "settings", role: "owner", spec: "1" })
  await page.getByRole("button", { name: "@hey-jairus/ui: Page sections" }).first().click()
  await expect(page.getByRole("tab", { name: "Components", selected: true })).toBeVisible()
  await expect(page.getByRole("heading", { level: 2, name: "Page sections" })).toBeInViewport()
  expect(await hash(page)).toMatchObject({ app: "components", screen: "page-sections", spec: "1" })
  // In the Components view, each section lists its notes.
  await expect(page.locator("section#page-sections [data-spec-notes]")).toBeVisible()
})

test("Components view: a section opens its tab, scrolled to it", async ({ page }) => {
  await open(page, { app: "components", screen: "states" })
  await expect(page.getByRole("tab", { name: "Components", selected: true })).toBeVisible()
  await expect(page.getByRole("heading", { level: 2, name: "States" })).toBeInViewport()
  await open(page, { app: "components", screen: "type-scale" })
  await expect(page.getByRole("tab", { name: "Foundations", selected: true })).toBeVisible()
  await expect(page.getByRole("heading", { level: 2, name: "Type scale" })).toBeInViewport()
})

test("the toolbar never widens the page, in every view, in the app mode too", async ({ page }) => {
  for (const view of ["portal", "admin", "components"]) {
    for (const mobile of ["", "app"]) {
      await open(page, { app: view, ...(mobile ? { mobile } : {}), spec: "1" })
      const bar = page.locator("[data-review=toolbar]")
      const { width, screen } = await bar.evaluate((el) => ({ width: el.scrollWidth, screen: innerWidth }))
      expect(width, `${view} ${mobile}: toolbar ${width}px on a ${screen}px screen`).toBeLessThanOrEqual(screen)
      await expect(bar.getByRole("button", { name: "View" })).toBeInViewport()
    }
  }
})

test("the sample brand is Jairus", async ({ page }) => {
  for (const [view, screen] of [["portal", "members"], ["portal", "sign-in"], ["admin", "subscribers"], ["admin", "audit"]]) {
    await open(page, { app: view!, screen: screen! })
    await expect(page.getByText(/acme/i)).toHaveCount(0)
    await expect(page.getByText("Jairus").first()).toBeVisible()
  }
})

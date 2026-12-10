// The Portal and Admin views of index.html in a real browser, per device: every screen fits the
// screen and passes axe, the app shell adapts (sidebar, drawer, tab bar, pinned action, table or
// list), links move between screens, and the role rules of the use cases hold.
import { expect, test, type Page } from "@playwright/test"
import { createRequire } from "node:module"

const PAGE = new URL("../index.html", import.meta.url).href
const AXE = createRequire(import.meta.url).resolve("axe-core/axe.min.js")

const SCREENS = {
  portal: ["sign-in", "sign-up", "verify-email", "forgot", "reset", "invite", "new-org", "dashboard", "members", "billing", "settings", "profile", "notifications", "deleted", "not-found"],
  admin: ["sign-in", "forgot", "reset", "overview", "subscribers", "subscriber", "staff", "roles", "role", "permissions", "audit", "system", "profile"],
} as const

async function show(page: Page, app: keyof typeof SCREENS, view: Record<string, string>) {
  // Only the hash differs between screens, so reload to boot the page on the new one. Wait for the
  // DOM, not "load": that also waits for the review-only Google Fonts stylesheet, a network call.
  await page.goto(`${PAGE}#${new URLSearchParams({ app, palette: "obsidian-gold", mode: "light", ...view })}`, { waitUntil: "domcontentloaded" })
  await page.reload({ waitUntil: "domcontentloaded" })
  await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible()
}

for (const app of ["portal", "admin"] as const) {
  test(`${app} mock: every screen fits the screen, with no page errors`, async ({ page }) => {
    // One test walks every screen of the app: a budget per screen, not per test.
    test.setTimeout(SCREENS[app].length * 15_000)
    const errors: string[] = []
    page.on("pageerror", (error) => errors.push(error.message))
    for (const tab of SCREENS[app]) {
      await show(page, app, { screen: tab, mobile: "app" })
      const { width, screen, inner } = await page.evaluate(() => ({
        width: document.documentElement.scrollWidth,
        screen: innerWidth,
        inner: Math.max(0, ...[...document.querySelectorAll("main")].map((el) => el.scrollWidth - el.clientWidth)),
      }))
      expect(width, `${tab}: page ${width}px on a ${screen}px screen`).toBeLessThanOrEqual(screen)
      expect(inner, `${tab}: main scrolls sideways`).toBeLessThanOrEqual(1)
    }
    expect(errors).toEqual([])
  })

  test(`${app} mock: axe with real colour contrast on every screen`, async ({ page }, info) => {
    test.setTimeout(SCREENS[app].length * 15_000)
    test.skip(info.project.name !== "desktop", "contrast does not depend on the viewport")
    for (const tab of SCREENS[app]) {
      await show(page, app, { screen: tab })
      await page.addScriptTag({ path: AXE })
      const violations = await page.evaluate(async () => {
        const axe = (window as unknown as { axe: { run: (ctx: unknown, opts: unknown) => Promise<{ violations: { id: string; nodes: { target: string[] }[] }[] }> } }).axe
        // The review toolbar is not part of the app.
        const result = await axe.run({ exclude: ["[data-review]"] }, { rules: { region: { enabled: false } } })
        return result.violations.map((v) => `${v.id}: ${v.nodes.slice(0, 3).map((n) => n.target.join(" ")).join(" | ")}`)
      })
      expect(violations, tab).toEqual([])
    }
  })
}

test("portal mock: links move between screens (sidebar, or the tab bar on app-mode phones)", async ({ page }, info) => {
  await show(page, "portal", { screen: "members", mobile: "app" })
  if (info.project.name === "desktop") await page.getByRole("link", { name: "Billing" }).first().click()
  else await page.getByRole("navigation", { name: "Tabs" }).getByRole("link", { name: "Billing" }).click()
  await expect(page.getByRole("heading", { level: 1, name: "Billing" })).toBeVisible()
})

test("portal mock: owners and admins manage members; members only see them", async ({ page }) => {
  await show(page, "portal", { screen: "members", role: "owner" })
  await expect(page.getByRole("tab", { name: /Invitations/ })).toBeVisible()
  await expect(page.getByRole("button", { name: "Invite member" }).first()).toBeAttached()
  await show(page, "portal", { screen: "members", role: "member" })
  await expect(page.getByRole("tab", { name: /Invitations/ })).toHaveCount(0)
  await expect(page.getByRole("button", { name: "Invite member" })).toHaveCount(0)
  await show(page, "portal", { screen: "billing", role: "admin" })
  await expect(page.getByText("Only an owner can manage billing")).toBeVisible()
})

test("admin mock: support is read-only; the console never takes the app mode", async ({ page }) => {
  await show(page, "admin", { screen: "staff", role: "support", mobile: "app" })
  await expect(page.getByText("Read-only: you are signed in as Support")).toBeVisible()
  await expect(page.getByRole("button", { name: "Add staff member" })).toHaveCount(0)
  expect(await page.evaluate(() => document.documentElement.dataset.mobile)).toBeUndefined()
  await expect(page.getByRole("navigation", { name: "Tabs" })).toHaveCount(0)
})

test("the primary action shows its label from sm up; a secondary action stays icon-only", async ({ page }, info) => {
  await show(page, "portal", { screen: "members" })
  const invite = page.getByRole("button", { name: "Invite member" }).first()
  const label = invite.getByText("Invite member")
  if (info.project.name === "phone") await expect(label).toBeHidden()
  else await expect(label).toBeVisible()
  await show(page, "portal", { screen: "billing" })
  await expect(page.getByRole("button", { name: "Open the billing portal" }).getByText("Open the billing portal")).toBeHidden()
})

test("the app shell: a drawer below 1024px, the sidebar above", async ({ page }, info) => {
  await show(page, "portal", { screen: "members" })
  const sidebar = page.locator("aside[aria-label=Sidebar]")
  const menu = page.getByRole("button", { name: "Open navigation" })
  if (info.project.name === "desktop") {
    await expect(sidebar).toBeVisible()
    await expect(menu).toBeHidden()
    await expect(page.getByRole("button", { name: "Collapse sidebar" })).toBeVisible()
  } else {
    await expect(sidebar).toBeHidden()
    await menu.click()
    const drawer = page.getByRole("dialog", { name: "Navigation" })
    await expect(drawer.getByRole("link", { name: /Members/ })).toHaveAttribute("aria-current", "page")
    await drawer.getByRole("button", { name: "Close navigation" }).click()
    await expect(drawer).toBeHidden()
  }
})

test("mobile app mode: a bottom tab bar on phones and tablets (hidden while typing), never on desktop", async ({ page }, info) => {
  for (const mobile of ["app", ""]) {
    await show(page, "portal", { screen: "members", ...(mobile ? { mobile } : {}) })
    const tabbar = page.getByRole("navigation", { name: "Tabs" })
    if (mobile && info.project.name !== "desktop") {
      await expect(tabbar).toBeVisible()
      await expect(tabbar.getByRole("link", { name: /Members/ })).toHaveAttribute("aria-current", "page")
      const bar = (await tabbar.boundingBox())!
      expect(Math.round(bar.y + bar.height)).toBe(page.viewportSize()!.height)
      expect(bar.height).toBeGreaterThanOrEqual(56)
      await page.getByRole("searchbox", { name: "Search members" }).focus()
      await expect(tabbar).toBeHidden()
    } else {
      await expect(tabbar).toBeHidden()
    }
  }
})

test("collections: a table from sm up, a list of items on phones (same rows, row actions)", async ({ page }, info) => {
  await show(page, "portal", { screen: "members" })
  const table = page.getByRole("table", { name: "Members" })
  const list = page.getByRole("list", { name: "Members" })
  if (info.project.name === "phone") {
    await expect(table).toBeHidden()
    await expect(list.getByRole("listitem")).toHaveCount(4)
    await expect(list.getByRole("button", { name: "Actions for Chen Wei" })).toBeVisible()
  } else {
    await expect(list).toBeHidden()
    await expect(table.getByRole("row")).toHaveCount(5)
  }
})

test("mobile app mode: the page's primary action is pinned above the tab bar on phones", async ({ page }, info) => {
  await show(page, "portal", { screen: "members", mobile: "app" })
  const pinned = page.locator("[data-slot=page-primary-action]")
  if (info.project.name === "phone") {
    await expect(pinned.getByRole("button", { name: "Invite member" })).toBeVisible()
    const [bar, tabs] = [(await pinned.boundingBox())!, (await page.getByRole("navigation", { name: "Tabs" }).boundingBox())!]
    expect(Math.abs(bar.y + bar.height - tabs.y)).toBeLessThanOrEqual(1)
  } else {
    await expect(pinned).toBeHidden()
    await expect(page.locator("[data-slot=page-header]").getByRole("button", { name: "Invite member" })).toBeVisible()
  }
})

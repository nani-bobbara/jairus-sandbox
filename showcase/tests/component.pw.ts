// The Components view of index.html in a real browser, per device (playwright.config.ts projects):
// layout fits the screen, touch sizing follows the input (not the width), the phone patterns
// (sheets) appear in app mode, and axe passes with real colour contrast. Each view's screenshot is
// attached to the report. The app shell and pages are checked on the Portal and Admin views
// (mockups.pw.ts); the toolbar and Spec notes in review.pw.ts.
import { expect, test, type Page } from "@playwright/test"
import { createRequire } from "node:module"

const PAGE = new URL("../index.html", import.meta.url).href
const AXE = createRequire(import.meta.url).resolve("axe-core/axe.min.js")

// Each tab, and the section the view opens it at.
const TABS = [
  ["foundations", "Foundations", "colour-tokens"],
  ["components", "Components", "buttons"],
  ["auth", "Sign-in", "auth-pages"],
  ["a11y", "Accessibility", "contrast"],
] as const

/** Opens the Components view at a tab (its first section). */
async function open(page: Page, view: Record<string, string>) {
  const { tab = "components", ...rest } = view
  const screen = TABS.find(([id]) => id === tab)![2]
  await page.goto(`${PAGE}#${new URLSearchParams({ app: "components", screen, palette: "obsidian-gold", mode: "light", ...rest })}`, { waitUntil: "domcontentloaded" })
  const label = TABS.find(([id]) => id === tab)![1]
  await expect(page.getByRole("tab", { name: label, selected: true })).toBeVisible()
}

for (const [tab, label] of TABS) {
  test(`${label}: the page fits the screen, in light and dark`, async ({ page }, info) => {
    for (const mode of ["light", "dark"]) {
      await open(page, { tab, mode })
      const { page: width, screen } = await page.evaluate(() => ({ page: document.documentElement.scrollWidth, screen: window.innerWidth }))
      expect(width, `${mode}: page ${width}px on a ${screen}px screen`).toBeLessThanOrEqual(screen)
      await info.attach(`${tab}-${mode}`, { body: await page.screenshot({ fullPage: true }), contentType: "image/png" })
    }
  })
}

test("mobile app mode: 44px controls on touch screens; mouse keeps desktop sizes", async ({ page }, info) => {
  await open(page, { tab: "components", mobile: "app" })
  const heights = await page
    .locator(["button", "input", "select-trigger"].map((slot) => `[role=tabpanel] [data-slot=${slot}]:visible`).join(", "))
    .evaluateAll((els) => els.map((el) => Math.round(el.getBoundingClientRect().height)))
  expect(heights.length).toBeGreaterThan(10)
  if (info.project.name === "desktop") expect(Math.min(...heights)).toBeLessThan(44)
  else expect(Math.min(...heights), `smallest control ${Math.min(...heights)}px`).toBeGreaterThanOrEqual(44)
})

test("responsive mode keeps desktop sizes everywhere, and fields use 16px text on touch (no iOS zoom)", async ({ page }, info) => {
  await open(page, { tab: "components" })
  const field = page.locator("[role=tabpanel] [data-slot=input]").first()
  const fontSize = await field.evaluate((el) => getComputedStyle(el).fontSize)
  expect(fontSize).toBe(info.project.name === "desktop" ? "14px" : "16px")
  const button = await page.locator("[role=tabpanel] [data-slot=button]").first().boundingBox()
  expect(button!.height).toBeLessThan(44)
})

for (const tab of ["components", "auth"] as const) {
  test(`axe in a real browser (with colour contrast): ${tab}`, async ({ page }) => {
    for (const mode of ["light", "dark"]) {
      await open(page, { tab, mode })
      await page.addScriptTag({ path: AXE })
      // The Sign-in tab shows four whole auth pages side by side in its section, each with its own <main>
      // (alone and top-level in an app).
      const pages = tab === "auth" ? ["landmark-no-duplicate-main", "landmark-unique", "landmark-main-is-top-level"] : []
      const violations = await page.evaluate(async (off) => {
        const axe = (window as unknown as { axe: { run: (ctx: unknown, opts: unknown) => Promise<{ violations: { id: string; nodes: { target: string[] }[] }[] }> } }).axe
        const rules = Object.fromEntries(["region", ...off].map((id) => [id, { enabled: false }]))
        const result = await axe.run({ include: ["[role=tabpanel]"] }, { rules })
        return result.violations.map((v) => `${v.id}: ${v.nodes.slice(0, 3).map((n) => n.target.join(" ")).join(" | ")}`)
      }, pages)
      expect(violations, mode).toEqual([])
    }
  })
}

test("mobile app mode: a dialog is a bottom sheet on phones (swipe to close), centred elsewhere", async ({ page }, info) => {
  await open(page, { tab: "components", mobile: "app" })
  await page.getByRole("button", { name: "Open a dialog" }).click()
  const dialog = page.getByRole("dialog", { name: "Rename organization" })
  await expect(dialog).toBeVisible()
  await page.waitForTimeout(400)
  const box = (await dialog.boundingBox())!
  const viewport = page.viewportSize()!
  const handle = dialog.locator("[data-slot=sheet-handle]")
  if (info.project.name === "phone") {
    expect(Math.round(box.y + box.height)).toBe(viewport.height)
    expect(Math.round(box.width)).toBe(viewport.width)
    const grip = (await handle.boundingBox())!
    await page.mouse.move(grip.x + grip.width / 2, grip.y + grip.height / 2)
    await page.mouse.down()
    await page.mouse.move(grip.x + grip.width / 2, grip.y + 300, { steps: 8 })
    await page.mouse.up()
    await expect(dialog).toBeHidden()
  } else {
    await expect(handle).toBeHidden()
    expect(box.y + box.height).toBeLessThan(viewport.height - 40)
    expect(Math.abs(box.x + box.width / 2 - viewport.width / 2)).toBeLessThan(2)
  }
})

test("the device switch frames the page at the device's exact viewport", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "the switch is a desktop review tool")
  for (const [device, width, height] of [["tablet", 820, 1180], ["phone", 390, 844]] as const) {
    // Only the hash differs between devices, so reload to boot the page with it.
    await page.goto(`${PAGE}#${new URLSearchParams({ app: "components", screen: "buttons", palette: "obsidian-gold", mode: "light", device })}`, { waitUntil: "domcontentloaded" })
    await page.reload({ waitUntil: "domcontentloaded" })
    await expect(page.getByRole("radio", { name: new RegExp(device, "i") })).toHaveAttribute("aria-checked", "true")
    const frame = page.frameLocator(`iframe[title="${device === "phone" ? "Phone" : "Tablet"} preview"]`)
    await expect(frame.getByRole("tab", { name: "Components", selected: true })).toBeVisible()
    const handle = await page.locator("iframe").elementHandle()
    const inner = (await handle!.contentFrame())!
    const size = await inner.evaluate(() => ({ w: innerWidth, h: innerHeight, page: document.documentElement.scrollWidth, bar: !!document.querySelector("[aria-label=Device]") }))
    expect(size).toEqual({ w: width, h: height, page: width, bar: false })
  }
})

test("mobile app mode: select lists and menus open as bottom sheets on phones; small controls get 44px touch areas", async ({ page }, info) => {
  await open(page, { tab: "components", mobile: "app" })
  const panel = page.getByRole("tabpanel")
  const viewport = page.viewportSize()!
  const sheetLike = async (surface: ReturnType<typeof page.getByRole>) => {
    await expect(surface).toBeVisible()
    await page.waitForTimeout(350)
    const box = (await surface.boundingBox())!
    return { bottom: Math.round(box.y + box.height), width: Math.round(box.width) }
  }
  for (const [open, surface] of [
    [() => panel.getByRole("combobox", { name: "Role" }).click(), page.getByRole("listbox")],
    [() => panel.getByRole("button", { name: "Menu", exact: true }).click(), page.getByRole("menu")],
  ] as const) {
    await open()
    const box = await sheetLike(surface)
    if (info.project.name === "phone") expect(box).toEqual({ bottom: viewport.height, width: viewport.width })
    else expect(box.width).toBeLessThan(viewport.width / 2)
    await page.keyboard.press("Escape")
    await expect(surface).toBeHidden()
  }
  const hit = await panel.locator("[data-slot=checkbox]").first().evaluate((el) => getComputedStyle(el, "::after").width)
  expect(hit).toBe(info.project.name === "desktop" ? "auto" : "44px")
})

test("auth pages: the brand panel beside the form from 1024px, the form alone on phones and tablets; Google first", async ({ page }, info) => {
  await open(page, { tab: "auth" })
  const signIn = page.getByRole("main").first()
  const about = signIn.getByRole("region", { name: "About" })
  if (info.project.name === "desktop") await expect(about).toBeVisible()
  else await expect(about).toBeHidden()
  const google = signIn.getByRole("button", { name: "Continue with Google" })
  const email = signIn.getByLabel("Email", { exact: true })
  await expect(google).toBeVisible()
  expect((await google.boundingBox())!.y).toBeLessThan((await email.boundingBox())!.y)
  // One reveal control: ours (Edge's own is hidden by a ::-ms-reveal rule, which computed style can't read).
  await expect(signIn.getByRole("button", { name: "Show password" })).toHaveCount(1)

  const forgot = page.getByRole("main").nth(2)
  await forgot.getByLabel("Email", { exact: true }).fill("ana@jairus.test")
  await forgot.getByRole("button", { name: "Send reset link" }).click()
  const done = forgot.getByRole("status")
  await expect(done.getByText("Check your inbox")).toBeVisible()
  await expect(done.getByRole("button", { name: /Resend in \d+s/ })).toBeDisabled()
  const { page: width, screen } = await page.evaluate(() => ({ page: document.documentElement.scrollWidth, screen: innerWidth }))
  expect(width).toBeLessThanOrEqual(screen)
})

test("a busy button keeps its colour (the spinner says working); only a disabled one fades", async ({ page }, info) => {
  await open(page, { tab: "components" })
  const panel = page.getByRole("tabpanel")
  const opacity = (name: string) => panel.getByRole("button", { name }).first().evaluate((el) => getComputedStyle(el).opacity)
  expect(await opacity("Saving")).toBe("1")
  expect(await opacity("Disabled")).toBe("0.5")
  const labelled = panel.getByRole("button", { name: "Sending invitation" })
  expect(await opacity("Sending invitation")).toBe("1")
  const label = labelled.getByText("Sending invitation")
  if (info.project.name === "phone") await expect(label).toBeHidden()
  else await expect(label).toBeVisible()
})

test("mobile app mode: page sections collapse from their header on phones", async ({ page }, info) => {
  await open(page, { tab: "components", mobile: "app" })
  const danger = page.getByRole("button", { name: /Danger zone/ })
  if (info.project.name === "phone") {
    await expect(danger).toHaveAttribute("aria-expanded", "false")
    await danger.click()
    await expect(page.getByText("Deleting removes every member")).toBeVisible()
  } else {
    await expect(danger).toHaveCount(0)
    await expect(page.getByText("Deleting removes every member")).toBeVisible()
  }
})

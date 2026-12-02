import { defineConfig } from "@playwright/test"

// Browser validation of the showcase page (index.html, built first by `test:ui`): its toolbar and
// Spec notes, and every Components tab and Portal and Admin screen, at phone, tablet and desktop size,
// in a real browser. Invariants, not pixel baselines: they hold on every OS. Screenshots are attached
// to the report for review.
//
// Browser: Playwright's bundled Chromium (`pnpm exec playwright install
// chromium` once). To use an installed browser instead, set UI_BROWSER_CHANNEL=msedge or chrome.
const channel = process.env.UI_BROWSER_CHANNEL || undefined

export default defineConfig({
  testDir: "./tests",
  testMatch: "**/*.pw.ts",
  outputDir: "./test-results",
  fullyParallel: true,
  // Each worker is a browser rendering a 0.7 MB page; more than two starve each other (timeouts).
  workers: 2,
  timeout: 60_000,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["list"], ["html", { open: "never", outputFolder: "./playwright-report" }]] : [["list"]],
  use: { channel, colorScheme: "light" },
  projects: [
    // A current mid-size phone and tablet: touch, coarse pointer, no hover.
    { name: "phone", use: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } },
    { name: "tablet", use: { viewport: { width: 820, height: 1180 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } },
    { name: "desktop", use: { viewport: { width: 1440, height: 900 } } },
  ],
})

import { defineConfig, devices } from "@playwright/test";
import { existsSync } from "node:fs";

const executablePath =
  process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE ||
  (existsSync("/usr/bin/chromium") ? "/usr/bin/chromium" : undefined);
const chromiumLaunchOptions = { executablePath, args: ["--no-sandbox"] };
const webkitLaunchOptions = process.env.PLAYWRIGHT_WEBKIT_EXECUTABLE
  ? { executablePath: process.env.PLAYWRIGHT_WEBKIT_EXECUTABLE }
  : {};

export default defineConfig({
  testDir: "./tests",
  testMatch: "**/*.spec.js",
  fullyParallel: false,
  workers: 1,
  maxFailures: process.env.CI ? 1 : 0,
  timeout: 45_000,
  expect: { timeout: 10_000 },
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: "http://127.0.0.1:4173",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    { name: "iphone-webkit", testMatch: ["**/public-release.spec.js", "**/appearance.spec.js", "**/jobs-intro.spec.js", "**/theme-navigation.spec.js", "**/job-notes.spec.js", "**/job-creation.spec.js", "**/assets-workspace.spec.js", "**/certificates.spec.js", "**/job-first-forms.spec.js", "**/maintenance-certificates.spec.js", "**/day-transfer.spec.js", "**/office-dashboard.spec.js", "**/offline-startup.spec.js"], use: { ...devices["iPhone 13"], browserName: "webkit", launchOptions: webkitLaunchOptions } },
    { name: "desktop-chromium", use: { ...devices["Desktop Chrome"], launchOptions: chromiumLaunchOptions } },
    { name: "mobile-chromium", use: { ...devices["Pixel 7"], launchOptions: chromiumLaunchOptions } },
  ],
  webServer: {
    command: "npm run preview -- --port 4173 --strictPort",
    url: "http://127.0.0.1:4173",
    reuseExistingServer: !process.env.CI,
  },
});

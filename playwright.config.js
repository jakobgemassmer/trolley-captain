const { defineConfig, devices } = require("@playwright/test");
const PORT = 8123;
module.exports = defineConfig({
  testDir: "tests/e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: process.env.CI ? 4 : 3,
  timeout: 30_000,
  reporter: process.env.CI ? [["list"], ["github"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: `http://localhost:${PORT}/`,
    locale: "de-DE",
    serviceWorkers: "block",
    trace: "retain-on-failure",
    launchOptions: {},
  },
  projects: [
    { name: "android", use: { ...devices["Pixel 7"] } },
    /* Safari-Technik mit iPhone-Kennung. @chromium braucht Funktionen, die nur Chromium im Test steuern kann. */
    { name: "iphone", use: { ...devices["iPhone 14"] }, grepInvert: /@chromium/ },
  ],
  webServer: { command: "node tests/server.js", url: `http://localhost:${PORT}/`, env: { PORT: String(PORT) }, reuseExistingServer: !process.env.CI },
});

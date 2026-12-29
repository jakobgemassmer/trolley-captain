const { defineConfig, devices } = require("@playwright/test");
const PORT = 8123;
module.exports = defineConfig({
  testDir: "tests/e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: process.env.CI ? 4 : 3,
  /* Der Rechner von GitHub ist mal schnell, mal nur halb so schnell. Jede einzelne Prüfung hat trotzdem nur fünf Sekunden. */
  timeout: process.env.CI ? 60_000 : 30_000,
  reporter: process.env.CI ? [["list"], ["github"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: `http://localhost:${PORT}/`,
    locale: "de-DE",
    serviceWorkers: "block",
    trace: process.env.CI ? "on-first-retry" : "retain-on-failure" /* Aufzeichnen kostet viel Zeit */,
    launchOptions: {},
  },
  projects: [
    /* @chromium und @webkit laufen nur in einem Browser: weil nur der es im Test kann, oder weil das Ergebnis nicht vom Browser abhängt */
    { name: "android", use: { ...devices["Pixel 7"] }, grepInvert: /@webkit/ },
    /* Safari-Technik mit iPhone-Kennung */
    { name: "iphone", use: { ...devices["iPhone 14"] }, grepInvert: /@chromium/ },
  ],
  webServer: {
    command: "node tests/server.js",
    url: `http://localhost:${PORT}/`,
    env: { PORT: String(PORT) },
    reuseExistingServer: !process.env.CI,
  },
});

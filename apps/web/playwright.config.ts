import { fileURLToPath } from "node:url";
import { defineConfig } from "@playwright/test";

const evidence = fileURLToPath(new URL("../../artifacts/prototype/", import.meta.url));
const baseURL = "http://127.0.0.1:4173";

export default defineConfig({
  testDir: "./tests/e2e",
  workers: 1,
  outputDir: `${evidence}test-results`,
  reporter: [["list"], ["html", { outputFolder: `${evidence}playwright-report`, open: "never" }]],
  use: {
    baseURL,
    browserName: "chromium",
    locale: "id-ID",
    timezoneId: "Asia/Jakarta",
    colorScheme: "dark",
    deviceScaleFactor: 1,
    trace: "on",
    screenshot: "only-on-failure",
  },
  projects: [
    { name: "chromium-desktop", use: { viewport: { width: 1440, height: 900 } } },
    { name: "chromium-tablet", grep: /@responsive/, use: { viewport: { width: 768, height: 1024 }, hasTouch: true } },
    { name: "chromium-mobile", grep: /@responsive/, use: { viewport: { width: 360, height: 800 }, hasTouch: true } },
  ],
  webServer: {
    command: "bun run preview",
    cwd: fileURLToPath(new URL("./", import.meta.url)),
    url: baseURL,
    reuseExistingServer: false,
  },
});

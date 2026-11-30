import { fileURLToPath } from "node:url";
import { defineConfig } from "@playwright/test";

const evidence = fileURLToPath(new URL("../../artifacts/prototype/reaudit-iii/", import.meta.url));
const port = Number(process.env.ORBIT_TEST_PORT ?? "4175");
const baseURL = `http://127.0.0.1:${port}`;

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
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    { name: "chromium-desktop", use: { viewport: { width: 1440, height: 900 } } },
    { name: "chromium-tablet", grep: /@responsive/, use: { viewport: { width: 768, height: 1024 }, hasTouch: true } },
    { name: "chromium-mobile", grep: /@responsive/, use: { viewport: { width: 360, height: 800 }, hasTouch: true } },
  ],
  webServer: {
    command: `bunx vite preview --host 127.0.0.1 --port ${port} --strictPort --bypass-lock`,
    cwd: fileURLToPath(new URL("./", import.meta.url)),
    url: baseURL,
    reuseExistingServer: false,
  },
});

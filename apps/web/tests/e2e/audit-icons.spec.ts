import { expect, test } from "@playwright/test";
import { enter } from "./support";

test("workspace navigation uses Lucide without adding icon text to link names", async ({ page }) => {
  await page.goto("/demo");
  await enter(page, "Dosen");
  const link = page.getByRole("navigation", { name: "Navigasi primer" }).getByRole("link", { name: "Jadwal", exact: true });
  const icon = link.locator("svg.lucide");
  await expect(icon).toHaveAttribute("aria-hidden", "true");
  await link.click();
  await expect(page).toHaveURL("/workspace/dosen/jadwal");
});

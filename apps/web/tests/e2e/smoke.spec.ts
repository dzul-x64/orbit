import { expect, test } from "@playwright/test";

const DESTINATIONS = [
  { path: "/tentang-sistem", label: "Tentang Sistem" },
  { path: "/ekosistem", label: "Ekosistem" },
  { path: "/cara-kerja", label: "Cara Kerja" },
  { path: "/demo", label: "Workspace" },
] as const;

test("smoke: landing destinations reachable without WebGL, deep links reload, and demo workflow works", async ({ page }) => {
  const pageErrors: string[] = [];
  page.on("pageerror", (err) => pageErrors.push(err.message));

  await page.addInitScript(() => {
    const orig = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type: string, ...args: unknown[]) {
      if (type === "webgl" || type === "webgl2" || type === "2d") return null;
      return orig.apply(this, [type, ...args] as never);
    };
  });

  await page.goto("/");
  await expect(page.locator("[data-renderer]")).toHaveAttribute("data-renderer", "static");

  // Even with both WebGL2 and 2D contexts unavailable (0 spatial anchors), all 4 destinations remain reachable.
  const nav = page.getByRole("navigation", { name: "Navigasi utama" });
  for (const dest of DESTINATIONS) {
    await expect(nav.getByRole("link", { name: new RegExp(dest.label) })).toBeVisible();
  }

  // Deep link reload directly on a public route.
  await page.goto("/ekosistem");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Empat peran");
  await page.reload();
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Empat peran");

  // Demo sign-in and one workspace workflow.
  await page.goto("/demo");
  await page.getByRole("button", { name: /Dosen/ }).click();
  await expect(page).toHaveURL(/\/workspace\/dosen\/beranda/);
  await page.goto("/workspace/dosen/jadwal");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

  expect(pageErrors).toEqual([]);
});

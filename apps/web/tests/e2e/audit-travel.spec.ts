import { expect, test } from "@playwright/test";

test("Ekosistem returns through a painted scene before restoring the landing", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("orbit.public.presentation.v1", JSON.stringify({ renderer: "2d", motion: "full" })));
  await page.goto("/ekosistem");
  await page.locator('.pub[data-renderer="3d"], .pub[data-renderer="simple"], .pub[data-renderer="2d"]').waitFor();
  // Sample immediately after the listener, before the next rendered frame.
  const pathnameAfterClick = page.evaluate(() => new Promise<string>(resolve => {
    document.addEventListener("click", () => queueMicrotask(() => resolve(location.pathname)), { once: true });
  }));
  await page.getByRole("link", { name: "Kembali ke orbit" }).click();
  expect(await pathnameAfterClick).toBe("/ekosistem");
  await expect(page.locator(".pub-field canvas:visible")).toBeVisible();
  await expect(page).toHaveURL("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
});

test("settled public routes keep one painted orbital field through navigation", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("orbit.public.presentation.v1", JSON.stringify({ renderer: "2d", motion: "full" })));
  await page.goto("/ekosistem");
  const field = page.locator(".pub-field canvas:visible");
  await expect(field).toHaveCount(1);
  const original = await field.elementHandle();
  await expect.poll(() => field.evaluate((canvas: HTMLCanvasElement) => {
    const ctx = canvas.getContext("2d");
    if (!ctx) return false;
    const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    for (let i = 3; i < pixels.length; i += 4) if (pixels[i]! > 100) return true;
    return false;
  })).toBe(true);
  await page.getByRole("link", { name: "Kembali ke orbit" }).click();
  await expect(page).toHaveURL("/");
  await expect(page.locator("[data-signature]")).toHaveCount(0);
  expect(await field.evaluate((node, initial) => node === initial, original)).toBe(true);
});

test("static destinations preserve role relationships, revision path and demo access", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("orbit.public.presentation.v1", JSON.stringify({ renderer: "static", motion: "off" })));
  await page.goto("/ekosistem");
  const map = page.getByRole("region", { name: "Hubungan peran dengan jadwal aktif" });
  await expect(map.getByRole("heading", { name: "Jadwal aktif" })).toBeVisible();
  await expect(map.getByRole("listitem")).toHaveCount(4);
  await page.getByRole("link", { name: "Ikuti alur jadwal" }).press("Enter");
  await expect(page).toHaveURL("/cara-kerja");
  const stages = page.getByRole("list", { name: "Transfer orbital dari draf ke jadwal aktif" });
  await expect(stages.getByRole("listitem")).toHaveCount(4);
  await expect(stages.getByText("Jika draf dikembalikan, BAAK mengulang tahap 02.")).toBeVisible();
  await page.getByRole("link", { name: "Coba demo" }).press("Enter");
  await expect(page).toHaveURL("/demo");
  await expect(page.getByRole("region", { name: "Akun demo" })).toBeVisible();
  await expect(page.locator("[data-signature]")).toHaveCount(0);
});

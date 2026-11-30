import { enter, expect, primaryNav, test, expectReflow } from "./support";

test("A21 contextual stack: course -> request -> back returns to course, close exits", async ({ page }) => {
  await page.goto("/demo");
  await enter(page, "Dosen");
  await primaryNav(page).getByRole("link", { name: "Jadwal", exact: true }).click();
  await expect(page).toHaveURL("/workspace/dosen/jadwal");
  const calendar = page.getByRole("region", { name: "Linimasa jadwal" });
  await calendar.getByRole("button", { name: /Struktur Data/ }).first().click();
  await expect(page.getByRole("dialog", { name: /Detail sesi/i })).toBeVisible();
  await page.getByRole("button", { name: /Ajukan perubahan jadwal/i }).click();
  await expect(page.getByRole("dialog", { name: /Ajukan perubahan jadwal/i })).toBeVisible();
  await page.getByRole("button", { name: /^Kembali$/ }).click();
  await expect(page.getByRole("dialog", { name: /Detail sesi/i })).toBeVisible();
  await expect(page.getByRole("dialog", { name: /Buang perubahan/ })).toHaveCount(0);
  await page.getByRole("button", { name: /Tutup panel/i }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page).toHaveURL("/workspace/dosen/jadwal");
  await expectReflow(page);
});

test("A21 dirty-state confirmation blocks back until explicitly confirmed", async ({ page }) => {
  await page.goto("/demo");
  await enter(page, "Dosen");
  await primaryNav(page).getByRole("link", { name: "Jadwal", exact: true }).click();
  const calendar = page.getByRole("region", { name: "Linimasa jadwal" });
  await calendar.getByRole("button", { name: /Struktur Data/ }).first().click();
  await expect(page.getByRole("dialog", { name: /Detail sesi/i })).toBeVisible();
  await page.getByRole("button", { name: /Ajukan perubahan jadwal/i }).click();
  await expect(page.getByRole("dialog", { name: /Ajukan perubahan jadwal/i })).toBeVisible();
  await page.getByRole("radio", { name: /Permanen/ }).first().click();
  await page.getByRole("button", { name: /^Kembali$/ }).click();
  await expect(page.getByRole("dialog", { name: /Buang perubahan/ })).toBeVisible();
  await page.getByRole("button", { name: /Lanjutkan mengedit/ }).click();
  await expect(page.getByRole("dialog", { name: /Buang perubahan/ })).toHaveCount(0);
  await expect(page.getByRole("dialog", { name: /Ajukan perubahan jadwal/i })).toBeVisible();
  await page.getByRole("button", { name: /^Kembali$/ }).click();
  await expect(page.getByRole("dialog", { name: /Buang perubahan/ })).toBeVisible();
  await page.getByRole("button", { name: /Buang dan lanjutkan/ }).click();
  await expect(page.getByRole("dialog", { name: /Buang perubahan/ })).toHaveCount(0);
  await expect(page.getByRole("dialog", { name: /Detail sesi/i })).toBeVisible();
});

test("A21 history single frame closes on Escape and restores focus to trigger", async ({ page }) => {
  await page.goto("/demo");
  await enter(page, "Mahasiswa");
  await primaryNav(page).getByRole("link", { name: "Jadwal", exact: true }).click();
  await expect(page).toHaveURL("/workspace/mahasiswa/jadwal");
  const trigger = page.getByRole("button", { name: /Riwayat perubahan/i });
  await trigger.click();
  await expect(page.getByRole("dialog", { name: /Riwayat perubahan/i })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(trigger).toBeFocused();
  await expect(page).toHaveURL("/workspace/mahasiswa/jadwal");
});

test("A19 exploration mode: optional semantic map from route registry, named icons, geometry", async ({ page }) => {
  await page.goto("/demo");
  await enter(page, "Dosen");
  await page.getByRole("button", { name: /Buka peta destinasi kerja/i }).click();
  await expect(page.getByRole("heading", { name: /Peta destinasi kerja/i })).toBeVisible();
  const places = page.locator(".ws-explore-place");
  await expect(places).toHaveCount(3);
  await expect(page.locator(".ws-explore-place svg")).toHaveCount(3);
  await expect(places.first()).toHaveAttribute("href", "/workspace/dosen/beranda");
  await expect(places.first().locator("span")).toHaveCount(2);
  await page.getByRole("button", { name: /Tutup peta destinasi kerja/i }).click();
  await expect(page.getByRole("heading", { name: /Peta destinasi kerja/i })).toHaveCount(0);
  await expect(primaryNav(page)).toHaveCount(1);
  await expect(page).toHaveURL("/workspace/dosen/beranda");
});

test("A19 exploration navigation preserves path and mode across switch", async ({ page }) => {
  await page.goto("/demo");
  await enter(page, "Dosen");
  await page.getByRole("button", { name: /Buka peta destinasi kerja/i }).click();
  await page.getByRole("link", { name: "Jadwal", exact: true }).click();
  await expect(page).toHaveURL("/workspace/dosen/jadwal");
  await expect(page.getByRole("heading", { name: /Peta destinasi kerja/i })).toHaveCount(0);
  await expect(primaryNav(page).getByRole("link", { name: "Jadwal", exact: true })).toHaveAttribute("aria-current", "page");
});

test("A24 exploration preference scoped to current account, no cross-account leakage", async ({ page }) => {
  await page.goto("/demo");
  await enter(page, "Dosen");
  await page.getByRole("button", { name: /Buka peta destinasi kerja/i }).click();
  await expect(page.getByRole("button", { name: /Tutup peta destinasi kerja/i })).toBeVisible();
  await page.goto("/demo");
  await enter(page, "Mahasiswa");
  await expect(page.getByRole("button", { name: /Buka peta destinasi kerja/i })).toBeVisible();
  await expect(page.locator(".ws-explore-place")).toHaveCount(0);
  await page.goto("/demo");
  await enter(page, "Dosen");
  await expect(page.getByRole("button", { name: /Tutup peta destinasi kerja/i })).toBeVisible();
  await expect(page.getByRole("heading", { name: /Peta destinasi kerja/i })).toBeVisible();
});

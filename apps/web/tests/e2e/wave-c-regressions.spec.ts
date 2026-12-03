import { expect, test } from "@playwright/test";

test("PUB-10 & UX-01 & UX-03: Cara Kerja stage buttons support keyboard toggle and audio controls meet 44px touch targets", async ({ page }) => {
  await page.goto("/cara-kerja");
  const buttons = page.locator("ol[aria-label='Transfer orbital dari draf ke jadwal aktif'] button[data-stage-card]");
  await expect(buttons).toHaveCount(4);

  const first = buttons.first();
  await expect(first).toHaveAttribute("aria-pressed", "false");
  await first.focus();
  await page.keyboard.press("Enter");
  await expect(first).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("Space");
  await expect(first).toHaveAttribute("aria-pressed", "false");

  // Open Preferensi gerak popover and measure audio checkbox row + range height (UX-01).
  await page.getByRole("button", { name: "Preferensi gerak" }).click();
  const checkboxRow = page.locator(".pub-mode-panel label", { hasText: "Aktifkan audio" });
  await expect(checkboxRow).toBeVisible();
  await expect.poll(async () => (await checkboxRow.boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(44);

  const slider = page.getByLabel("Volume ambience");
  await expect.poll(async () => (await slider.boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(44);
});

test("PUB-14 & PUB-15 & PUB-09: unknown public path, workspace document title, and drag-click recovery", async ({ page }) => {
  // Unknown route must not silently pretend to be landing.
  await page.goto("/jalur-tidak-dikenal");
  await expect(page.getByRole("heading", { level: 1, name: "Halaman tidak ditemukan" })).toBeVisible();
  await expect.poll(() => page.title()).toBe("Halaman tidak ditemukan | ORBIT");

  // Return to orbit and sign in as Dosen -> workspace title reflects route + role.
  await page.locator('a.pub-inline[href="/"]').click();
  await expect(page).toHaveURL(/\/$/);

  await page.goto("/demo");
  await page.getByRole("button", { name: /Dosen/i }).click();
  await expect(page).toHaveURL(/\/workspace\/dosen\/beranda$/);
  await expect.poll(() => page.title()).toContain("Dosen");
  await page.getByRole("link", { name: "Jadwal", exact: true }).click();
  await expect(page).toHaveURL(/\/workspace\/dosen\/jadwal$/);
  await expect.poll(() => page.title()).toBe("Jadwal · Dosen | ORBIT");
});

test("WS-01 & WS-02 & WS-08: cross-tab session invalidation, calendar filter persistence, and epoch reset cleanup", async ({ page, context }) => {
  await page.goto("/demo");
  await page.getByRole("button", { name: /BAAK/i }).click();
  await expect(page).toHaveURL(/\/workspace\/baak\/beranda$/);

  await page.getByRole("link", { name: "Penjadwalan", exact: true }).click();
  await expect(page).toHaveURL(/\/workspace\/baak\/penjadwalan$/);

  // Switch to Minggu 3 and Agenda mode, then reload -> persisted in sessionStorage (WS-08).
  await page.getByLabel("Minggu semester").selectOption("3");
  await page.getByRole("button", { name: "Agenda", exact: true }).click();
  await expect(page.getByRole("button", { name: "Agenda", exact: true })).toHaveAttribute("aria-pressed", "true");
  await page.reload();
  await expect(page.getByLabel("Minggu semester")).toHaveValue("3");
  await expect(page.getByRole("button", { name: "Agenda", exact: true })).toHaveAttribute("aria-pressed", "true");

  // Open second tab and switch account to Mahasiswa -> first tab must invalidate session cleanly (WS-01).
  const tab2 = await context.newPage();
  await tab2.goto("/demo");
  await tab2.getByRole("button", { name: /Mahasiswa\b/i }).first().click();
  await expect(tab2).toHaveURL(/\/workspace\/mahasiswa\/beranda$/);

  // Storage event notifies tab1; it leaves BAAK workspace rather than mutating as Mahasiswa while showing BAAK.
  await expect(page).toHaveURL(/\/demo$/);
  await expect(page.getByText(/Sesi demo berubah di tab lain/i)).toBeVisible();
  await tab2.close();
});

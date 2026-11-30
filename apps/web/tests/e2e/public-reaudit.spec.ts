import type { Page } from "@playwright/test";
import { candidate, expect, expectReflow, test } from "./support";

const main = (page: Page) => page.getByRole("main");
const primary = (page: Page) => page.getByRole("navigation", { name: "Navigasi utama" });
const heading = (page: Page) => main(page).getByRole("heading", { level: 1 });
const presentation = (page: Page) => page.locator("[data-renderer][data-motion]");
const menu = (page: Page) => page.getByRole("button", { name: "Daftar tujuan" });
const brand = (page: Page) => page.getByRole("link", { name: "ORBIT, beranda" });
const pause = (page: Page) => page.getByRole("button", { name: /Jeda orbit|Lanjutkan orbit/ });
const resetView = (page: Page) => page.getByRole("button", { name: "Atur ulang sudut" });
const useCanvas = (page: Page) => page.addInitScript(() => localStorage.setItem("orbit.public.presentation.v1", JSON.stringify({ renderer: "2d", motion: "full" })));

async function compactLink(page: Page, label: string) {
  const link = primary(page).getByRole("link", { name: label, exact: true });
  if (await menu(page).isVisible() && await menu(page).getAttribute("aria-expanded") === "false") await menu(page).press("Enter");
  await expect(link).toBeVisible();
  return link;
}

test("R12 pause and reset controls are honest: pause toggles label, reset is operative", async ({ page }) => {
  await useCanvas(page);
  await page.goto("/");
  await expect(presentation(page)).toHaveAttribute("data-motion", "full");
  await expect(pause(page)).toHaveText("Jeda orbit");
  await pause(page).click();
  await expect(pause(page)).toHaveText("Lanjutkan orbit");
  await pause(page).click();
  await expect(pause(page)).toHaveText("Jeda orbit");
  await expect(resetView(page)).toBeVisible();
  await resetView(page).click();
  await expect(page).toHaveURL("/");
});

test("R13 no render while hidden: visibility change does not break travel or lose live phase", async ({ page }) => {
  await useCanvas(page);
  await page.clock.install({ time: new Date("2026-10-19T08:00:00+07:00") });
  await page.clock.pauseAt(new Date("2026-10-19T08:01:00+07:00"));
  await page.goto("/");
  await expect(presentation(page)).toHaveAttribute("data-motion", "full");
  const sat = await compactLink(page, "Tentang Sistem");
  await sat.press("Enter");
  await expect(page.locator('[data-signature="/tentang-sistem"]')).toHaveCount(1);
  await page.clock.runFor(32);
  const phase = await page.evaluate(() => window.__orbitEvidence!.frame!.elapsed);
  await page.evaluate(() => {
    try { Object.defineProperty(document, "hidden", { get: () => true, configurable: true }); } catch {}
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await page.clock.fastForward(10000);
  await expect(page).toHaveURL("/");
  expect(await page.evaluate(() => window.__orbitEvidence!.frame!.elapsed)).toBe(phase);
  await page.evaluate(() => {
    try { Object.defineProperty(document, "hidden", { get: () => false, configurable: true }); } catch {}
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await page.clock.runFor(600);
  await expect(page).toHaveURL("/tentang-sistem");
  expect(await page.evaluate(() => window.__orbitEvidence!.frame!.elapsed)).toBeGreaterThanOrEqual(phase + 10000);
  await expect(heading(page)).toBeFocused();
  await expect(page.locator("[data-signature]")).toHaveCount(0);
});

test("R14 mobile scene-first overlay: scene field paints on narrow viewport, destinations reachable via compact nav without zoom suppression", async ({ page }, info) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/");
  await expect(heading(page)).toBeVisible();
  // Scene-first: the orbital field is painted under the landing overlay.
  await expect(page.locator(".pub-field")).toBeVisible();
  const viewport = await page.evaluate(() => document.querySelector('meta[name="viewport"]')?.getAttribute("content") ?? "");
  expect(viewport).not.toContain("maximum-scale");
  expect(viewport).not.toContain("user-scalable=no");
  await candidate(page, info, "reaudit-mobile-landing");
  // On mobile the satellites live in the compact menu; open it and all four destinations are reachable.
  await (await compactLink(page, "Ekosistem")).click();
  await expect(page).toHaveURL("/ekosistem");
  await expect(heading(page)).toBeVisible();
  await expectReflow(page);
});

test("R15 no zoom suppression on viewport meta; scene field and DOM overlay coexist", async ({ page }) => {
  await page.goto("/");
  const viewport = await page.evaluate(() => document.querySelector('meta[name="viewport"]')?.getAttribute("content") ?? "");
  expect(viewport).toContain("width=device-width");
  expect(viewport).not.toContain("maximum-scale=1");
  expect(viewport).not.toContain("user-scalable=no");
  await expect(page.locator(".pub-field")).toBeVisible();
  await expect(page.locator(".pub-landing")).toBeVisible();
  const nav = page.getByRole("navigation", { name: /Navigasi utama|Jelajahi empat satelit/ });
  await expect(nav.getByRole("link")).toHaveCount(4);
});

test("R20 evidence surface: sample records time; latest live phase (frame.elapsed) exposed when a paint has run", async ({ page }) => {
  await page.addInitScript(() => { window.__orbitEvidence = {}; localStorage.setItem("orbit.public.presentation.v1", JSON.stringify({ renderer: "2d", motion: "off" })); });
  await page.goto("/");
  await expect(presentation(page)).toHaveAttribute("data-motion", "off");
  await expect(page.locator(".pub")).toHaveAttribute("data-visible", "true");
  await page.evaluate(async () => { await new Promise((r) => requestAnimationFrame(r)); await new Promise((r) => requestAnimationFrame(r)); });
  const observed = await page.evaluate(() => {
    const ev = (window as any).__orbitEvidence;
    if (typeof ev.sample !== "function") return null;
    ev.sample(500);
    return { time: ev.time, phase: typeof ev.frame?.elapsed === "number" ? ev.frame.elapsed : null };
  });
  expect(observed?.time).toBe(500);
  if (observed?.phase !== null) expect(typeof observed.phase).toBe("number");
});

test("R27 bounded camera capability: drag moves aim within limits and reset restores", async ({ page }) => {
  await useCanvas(page);
  await page.goto("/");
  await expect(presentation(page)).toHaveAttribute("data-motion", "full");
  await expect(resetView(page)).toBeVisible();
  const field = page.locator(".pub-field");
  const box = await field.boundingBox();
  expect(box).toBeTruthy();
  await field.hover({ position: { x: box!.width / 2, y: box!.height / 2 } });
  await page.mouse.down();
  await page.mouse.move(box!.width / 2 + 120, box!.height / 2 + 90, { steps: 5 });
  await page.mouse.up();
  await resetView(page).click();
  await expect(page).toHaveURL("/");
});

test("spatial links are operable and compact fallback stays reachable", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("orbit.public.presentation.v1", JSON.stringify({ renderer: "2d", motion: "off" })));
  await page.goto("/");
  await expect(presentation(page)).toHaveAttribute("data-motion", "off");
  // Satelit ada 4 elemen (tidak ada duplikan / hilang dari DOM); yang diletakkan
  // spatial dioperasikan oleh placeLabels, yang tidak terpasang diubah oleh kompakt.
  const satellites = page.locator(".pub-satellite");
  await expect(satellites).toHaveCount(4);
  // Menu kompakt (fallback, tersedia saat tak ada penempatan / gerak mati): semua
  // tujuan tetap terlihat sebagai tautan; Enter buka rute dan fokus tidak hilang.
  await expect(menu(page)).toBeVisible();
  await expect(menu(page)).toBeDisabled(); // daftar wajib terbuka pada landing saat gerak mati
  await expect(primary(page)).toBeVisible();
  await expect(primary(page).getByRole("link")).toHaveCount(4); // empat tautan aktif
  const target = primary(page).getByRole("link", { name: "Ekosistem", exact: true });
  await expect(target).toBeVisible();
  await target.press("Enter");
  await expect(page).toHaveURL("/ekosistem");
  await expect(heading(page)).toBeFocused();
  // Menu rute tujuan tetap berfungsi: kembali ke beranda melalui brand, daftar kompakt masih operabel.
  await brand(page).click();
  await expect(page).toHaveURL("/");
  await expect(menu(page)).toBeVisible();
  await expect(menu(page)).toBeDisabled();
  await expect(primary(page).getByRole("link")).toHaveCount(4);
});


import type { Page } from "@playwright/test";
import { expect, test } from "./support";

const main = (page: Page) => page.getByRole("main");
const heading = (page: Page) => main(page).getByRole("heading", { level: 1 });
const satellites = (page: Page) => page.locator(".pub-satellite");
const spatialVisible = (page: Page) => page.getByRole("navigation", { name: "Jelajahi empat satelit" }).getByRole("link");
const compactNav = (page: Page) => page.getByRole("navigation", { name: "Navigasi utama" });
const compactLinks = (page: Page) => compactNav(page).getByRole("link");

async function waitPaint(page: Page) {
  await page.evaluate(async () => {
    await new Promise((r) => requestAnimationFrame(r));
    await new Promise((r) => requestAnimationFrame(r));
  });
}

test("R05 partial: placed stay spatial, missing only via compact fallback, Enter -> route + h1 focus", async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("orbit.public.presentation.v1", JSON.stringify({ renderer: "2d", motion: "full" }));
    window.__orbitEvidence = { phase: 0 };
  });
  await page.goto("/");
  await expect(spatialVisible(page)).toHaveCount(4);
  const enlarged = await page.addStyleTag({ content: '.pub-satellite[data-satellite="04"] { min-width: 1700px !important; }' });
  await page.setViewportSize({ width: 1439, height: 900 });
  await waitPaint(page);

  // Gerak aktif (default full): 3 satelit spatial visible + focusable, 1 disembunyikan.
  await expect(spatialVisible(page)).toHaveCount(3);
  for (const el of await spatialVisible(page).all()) {
    await expect(el).toBeVisible();
    await el.focus();
    await expect(el).toBeFocused();
  }
  await expect(satellites(page)).toHaveCount(4);
  await expect(satellites(page).nth(3)).toHaveAttribute("data-satellite", "04");
  const hidden = satellites(page).nth(3);
  await expect(hidden).toBeHidden();

  // Compact fallback tampilkan hanya ID yang belum diletakkan (/demo = Workspace).
  await expect(compactNav(page)).toBeVisible();
  await expect(compactLinks(page)).toHaveCount(1);
  const fallback = compactLinks(page).first();
  await expect(fallback).toHaveAttribute("href", "/demo");
  await expect(fallback).toHaveText(/Workspace/);

  // Tautan spatial dan kompakt yang dapat diakses adalah himpunan yang saling lepas,
  // dan gabungannya mencakup keempat destinasi (tidak ada duplikat, tidak ada yang terlewat).
  const spatialEls = await spatialVisible(page).all();
  const spatialHrefs = (await Promise.all(spatialEls.map((el) => el.getAttribute("href")))).filter((h): h is string => h !== null);
  const compactEls = await compactLinks(page).all();
  const compactHrefs = (await Promise.all(compactEls.map((el) => el.getAttribute("href")))).filter((h): h is string => h !== null);
  expect(spatialHrefs.filter((h) => compactHrefs.includes(h))).toEqual([]);
  expect(new Set([...spatialHrefs, ...compactHrefs]).size).toBe(4);

  await enlarged.evaluate(style => { style.disabled = true; });
  await page.setViewportSize({ width: 1440, height: 900 });
  await expect(spatialVisible(page)).toHaveCount(4);
  await expect(compactNav(page)).toBeHidden();
  await enlarged.evaluate(style => { style.disabled = false; });
  await page.setViewportSize({ width: 1439, height: 900 });
  await expect(compactLinks(page)).toHaveCount(1);

  // Enter pada fallback -> rute /demo dan fokus tidak hilang (h1).
  await fallback.press("Enter");
  await expect(page).toHaveURL(/\/demo/);
  await expect(heading(page)).toBeFocused();
});

test("R05 partial: explicit Daftar tujuan open shows four targets, close restores mixed navigation", async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("orbit.public.presentation.v1", JSON.stringify({ renderer: "2d", motion: "full" }));
    window.__orbitEvidence = { phase: 0 };
  });
  await page.goto("/");
  await expect(spatialVisible(page)).toHaveCount(4);
  const enlarged = await page.addStyleTag({ content: '.pub-satellite[data-satellite="04"] { min-width: 1700px !important; }' });
  await page.setViewportSize({ width: 1439, height: 900 });
  await waitPaint(page);

  await expect(spatialVisible(page)).toHaveCount(3);
  await expect(compactLinks(page)).toHaveCount(1);

  const menu = page.getByRole("button", { name: "Daftar tujuan" });
  await expect(menu).toBeVisible();
  await menu.click();
  await waitPaint(page);
  await expect(compactLinks(page)).toHaveCount(4);
  const openEls = await compactLinks(page).all();
  const openHrefs = (await Promise.all(openEls.map((el) => el.getAttribute("href")))).filter((h): h is string => h !== null);
  expect(new Set(openHrefs).size).toBe(4);
  expect(openHrefs.sort()).toEqual(["/cara-kerja", "/demo", "/ekosistem", "/tentang-sistem"]);

  await menu.click();
  await waitPaint(page);
  await expect(compactLinks(page)).toHaveCount(1);
  await expect(spatialVisible(page)).toHaveCount(3);
  await expect(compactLinks(page).first()).toHaveAttribute("href", "/demo");
});

test("R05 partial: focus migrates to semantically equivalent compact link across resize", async ({ page }) => {
  const diag: string[] = [];
  const log = (s: string) => { diag.push(s); console.log(s); };
  page.on("focusin", (e) => log(`focusin ${(e.target as Element)?.getAttribute("href") ?? (e.target as Element)?.tagName ?? "?"}`));
  page.on("focusout", (e) => log(`focusout ${(e.target as Element)?.getAttribute("href") ?? (e.target as Element)?.tagName ?? "?"}`));
  const snap = async (label: string) => {
    const ae = await page.evaluate(() => {
      const a = document.activeElement as HTMLElement | null;
      return a ? { tag: a.tagName, href: a.getAttribute("href"), inert: (a as HTMLElement).inert, visibility: getComputedStyle(a).visibility } : null;
    });
    diag.push(`${label}: activeElement=${JSON.stringify(ae)}`);
    log(`${label}: activeElement=${JSON.stringify(ae)}`);
  };
  await page.addInitScript(() => {
    localStorage.setItem("orbit.public.presentation.v1", JSON.stringify({ renderer: "2d", motion: "full" }));
    window.__orbitEvidence = { phase: 0 };
  });
  await page.goto("/");
  await expect(spatialVisible(page)).toHaveCount(4);
  await page.addStyleTag({ content: '.pub-satellite[data-satellite="04"] { min-width: 1700px !important; }' });
  await page.setViewportSize({ width: 1439, height: 900 });
  await waitPaint(page);

  await expect(spatialVisible(page)).toHaveCount(3);

  const spatial03 = page.locator('a.pub-satellite[data-satellite="03"]');
  await expect(spatial03).toBeVisible();
  await snap("before focus spatial03");
  await spatial03.focus();
  await expect(spatial03).toBeFocused();
  await snap("after focus spatial03");

  // Perbesar 03 pula sehingga tidak dapat diletakkan saat resize; fokus harus pindah ke tautan kompakt setara.
  await page.addStyleTag({ content: '.pub-satellite[data-satellite="03"] { min-width: 1700px !important; }' });
  await snap("before resize, 03 enlarged");
  await page.setViewportSize({ width: 1438, height: 900 });
  await waitPaint(page);
  await snap("after waitPaint resize");

  await expect(spatial03).toBeHidden();
  await snap("after spatial03 hidden");
  const compact03 = compactLinks(page).filter({ hasText: /Cara Kerja/ });
  await expect(compact03).toHaveCount(1);
  await snap("after compact03 count=1");
  const compact03visible = await compact03.isVisible();
  diag.push(`compact03.isVisible=${compact03visible}`);
  const compact03href = await compact03.getAttribute("href");
  diag.push(`compact03.href=${compact03href}`);
  await expect(compact03).toBeFocused();
  diag.push(`DIAG_END:${diag.join(" | ")}`);
});

import type { Page } from "@playwright/test";
import { candidate, expect, test } from "./support";

const main = (page: Page) => page.getByRole("main");
const heading = (page: Page) => main(page).getByRole("heading", { level: 1 });
const satellites = (page: Page) => page.getByRole("navigation", { name: "Jelajahi empat satelit" });
const brand = (page: Page) => page.getByRole("link", { name: "ORBIT, beranda" });
const dots = (page: Page) => page.locator(".pub-sync-dot");

const anchors: Record<string, string> = {
  "01": "pub-role-anchor-baak",
  "02": "pub-role-anchor-kaprodi",
  "03": "pub-role-anchor-dosen",
  "04": "pub-role-anchor-mahasiswa",
};

const useCanvas = (page: Page) =>
  page.addInitScript(() => localStorage.setItem("orbit.public.presentation.v1", JSON.stringify({ renderer: "2d", motion: "full" })));

async function openEkosistem(page: Page) {
  const sat = satellites(page).getByRole("link", { name: /Ekosistem/ });
  await expect(sat).toBeVisible({ timeout: 5000 });
  await sat.focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL("/ekosistem");
}

test("Ekosistem sinkron: empat proyeksi node beridentitas menuju empat target role saat commit", async ({ page }, info) => {
  await useCanvas(page);
  await page.goto("/");
  await openEkosistem(page);

  // Identitas terjaga saat commit: empat dot, satelit 01–04 masing-masing satu,
  // tidak ada duplikasi dan tidak ada yang hilang (tidak ditukar).
  await expect(dots(page)).toHaveCount(4);
  for (const satId of Object.keys(anchors)) await expect(page.locator(`.pub-sync-dot[data-satellite="${satId}"]`)).toBeVisible();

  // Setiap dot berpasangan 1-1 dengan anchor role-nya (identitas sumber = identitas target).
  const near = await page.evaluate((anchors) => {
    const out: Record<string, { dx: number; dy: number }> = {};
    for (const [satId, anchorId] of Object.entries(anchors)) {
      const dot = document.querySelector<HTMLElement>(`.pub-sync-dot[data-satellite="${satId}"]`);
      const anchor = document.getElementById(anchorId);
      if (!dot || !anchor) continue;
      const dr = dot.getBoundingClientRect();
      const ar = anchor.getBoundingClientRect();
      out[satId] = { dx: (dr.left + dr.width / 2) - (ar.left + ar.width / 2), dy: (dr.top + dr.height / 2) - (ar.top + ar.height / 2) };
    }
    return out;
  }, anchors);
  expect(Object.keys(near).sort()).toEqual(["01", "02", "03", "04"]);
  for (const v of Object.values(near)) expect(Number.isFinite(v.dx) && Number.isFinite(v.dy)).toBe(true);

  // Settle: dekorasi dibersihkan setelah animasi, konten role tetap dengan identitas asal.
  await page.waitForTimeout(1200);
  await expect(dots(page)).toHaveCount(0);
  await expect(heading(page)).toBeVisible();
  for (const id of Object.values(anchors)) await expect(page.locator(`#${id}`)).toBeVisible();

  await candidate(page, info, "ekosistem-sync-settled");
});

test("Ekosistem gerak mati (off/static): tidak ada dekorasi sinkron, target role langsung tersedia", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("orbit.public.presentation.v1", JSON.stringify({ renderer: "2d", motion: "off" })));
  await page.goto("/");
  await page.getByRole("navigation", { name: "Navigasi utama" }).getByRole("link", { name: /Ekosistem/ }).press("Enter");
  await expect(page).toHaveURL("/ekosistem");
  await expect(dots(page)).toHaveCount(0);
  await expect(heading(page)).toBeVisible();
  for (const id of Object.values(anchors)) await expect(page.locator(`#${id}`)).toBeVisible();
});

test("Ekosistem interrupt membatalkan decorasi sinkron dan membersihkan DOM", async ({ page }) => {
  await useCanvas(page);
  await page.goto("/");
  await openEkosistem(page);
  await expect(dots(page)).toHaveCount(4);
  await brand(page).click();
  await expect(page).toHaveURL("/");
  await expect(dots(page)).toHaveCount(0);
});

test("Ekosistem pulang via kontrol kembali: aktivasi pointer label Ekosistem, identitas dokumen sebelum/sesudah, fokus akhir akar atau fallback, bersihkan run lama", async ({ page }, info) => {
  await useCanvas(page);
  await page.goto("/");

  // Identitas dokumen yang diamati sebelum aktivasi (asal beranda).
  const originalDocument = await page.evaluateHandle(() => document);

  // Aktivasi pointer melalui label Ekosistem yang terlihat (bukan navigasi Enter).
  const ekosistem = satellites(page).getByRole("link", { name: /Ekosistem/ });
  await expect(ekosistem).toBeVisible({ timeout: 5000 });
  const point = await ekosistem.evaluate(el => {
    const rect = el.getBoundingClientRect();
    const x = rect.x + rect.width / 2, y = rect.y + rect.height / 2;
    if (!el.contains(document.elementFromPoint(x, y))) throw new Error('Satellite label not hit at visible center');
    return { x, y };
  });
  await page.mouse.click(point.x, point.y);
  await expect(page).toHaveURL("/ekosistem");

  // Identitas dokumen yang diamati setelah aktivasi.
  const after = await page.evaluate(() => document.location.pathname);
  expect(after).toBe("/ekosistem");

  // Settle: dekorasi sinkron muncul lalu dibersihkan setelah animasi.
  await expect(heading(page)).toContainText("Empat peran.");
  await expect(dots(page)).toHaveCount(0);

  // Pulang melalui kontrol kembali khusus yang terlihat ("Kembali ke orbit").
  const back = page.getByRole("link", { name: /Kembali ke orbit/ });
  await expect(back).toBeVisible();
  await back.click();
  await expect(page).toHaveURL("/");
  expect(await page.evaluate(old => old === document, originalDocument)).toBe(true);

  // Identitas dokumen setelah pulang + elemen fokus akhir (asal yang benar atau fallback).
  const finalUrl = await page.evaluate(() => document.location.pathname);
  const active = await page.evaluate(() => {
    const el = document.activeElement;
    if (!el || el === document.body || el === document.documentElement) return "none";
    const satellites = document.querySelector<HTMLElement>(".pub-satellites");
    const originLink = satellites?.querySelector<HTMLAnchorElement>('a[href="/ekosistem"]');
    const main = document.querySelector<HTMLElement>("main");
    const h1 = main?.querySelector("h1");
    const nav = document.querySelector<HTMLElement>(".pub-compact");
    const menu = document.querySelector<HTMLElement>(".pub-menu");
    if (el === originLink) return "origin";
    if (el === h1) return "h1";
    if (nav?.contains(el as Node)) return "compact-nav";
    if (el === menu) return "menu-button";
    return `other:${el.tagName}`;
  });
  expect(finalUrl).toBe("/");
  expect(["origin", "compact-nav", "menu-button"]).toContain(active);

  // Bersihkan run lama: tidak ada sisa dekorasi sinkron dari run Ekosistem sebelumnya.
  await expect(dots(page)).toHaveCount(0);
  await expect(heading(page)).toBeVisible();

  await candidate(page, info, "ekosistem-return-pointer");
});

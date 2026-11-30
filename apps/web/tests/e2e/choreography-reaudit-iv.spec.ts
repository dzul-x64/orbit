import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import { test, expect, type Page } from "@playwright/test";

const APP = "/home/da578/Documents/ORBIT Figma/apps/web";
const OUT = "/home/da578/Documents/ORBIT Figma/artifacts/prototype/reaudit-iv/integrated-check/choreography";
fs.mkdirSync(OUT, { recursive: true });

const indexHtml = fs.readFileSync(path.join(APP, "dist/index.html"), "utf8");
const assetMatch = indexHtml.match(/src="([^"]*\.js)"/);
const servedJsAsset = assetMatch ? assetMatch[1] : null;
const servedJsHash = servedJsAsset
  ? createHash("sha256").update(fs.readFileSync(path.join(APP, "dist", servedJsAsset.replace(/^\//, "")))).digest("hex")
  : null;
const buildMode = "production"; // `panda cssgen --minify && vite build`, tanpa --mode evidence

const ROUTES = [
  { path: "/cara-kerja", name: "workflow", landmark: "pub-transfer-revision", satelliteHref: "/cara-kerja", overlayClass: "cara-kerja" },
  { path: "/demo", name: "demo", landmark: "pub-gateway-chooser", satelliteHref: "/demo", overlayClass: "demo" },
] as const;

const runResults: any[] = [];
test.afterEach(async ({}, info) => {
  runResults.push({ title: info.title, status: info.status, errors: info.errors.map((e) => e.message) });
});
test.afterAll(() => {
  fs.writeFileSync(
    path.join(OUT, "run-result.json"),
    JSON.stringify(
      {
        build: buildMode,
        servedJsAsset,
        servedJsHash,
        snapshotDir: OUT,
        results: runResults,
      },
      null,
      2,
    ) + "\n",
  );
});

async function captureChoreoOverlay(page: Page, overlayClass: string) {
  return await page.evaluate<{ svg: Record<string, string>; elements: any[] } | null>((cls) => {
    const svg = document.querySelector(`.pub-${cls}-overlay`);
    if (!svg) return null;
    const result: any = { svg: {}, elements: [] };
    for (const attr of svg.attributes) result.svg[attr.name] = attr.value;
    for (const child of Array.from(svg.children)) {
      const el: any = { tagName: child.tagName, attrs: {} };
      for (const attr of child.attributes) el.attrs[attr.name] = attr.value;
      result.elements.push(el);
    }
    return result;
  }, overlayClass);
}

async function getLandmarkRect(page: Page, landmarkId: string) {
  return await page.evaluate<{ left: number; top: number; width: number; height: number; right: number; bottom: number } | null>(
    (id) => {
      const el = document.getElementById(id);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { left: r.left, top: r.top, width: r.width, height: r.height, right: r.right, bottom: r.bottom };
    },
    landmarkId,
  );
}

// Observer terpasang SEBELUM aktivasi tautan (sebagai workflow-commit-trace).
async function installChoreoObserver(page: Page) {
  await page.evaluate(() => {
    window.__mobRecords = [];
    const obs = new MutationObserver((mutations) => {
      const now = Date.now();
      for (const m of mutations) {
        const t = m.target;
        if (!(t instanceof Element)) continue;
        const inOverlay = t.classList.contains("pub-choreo-overlay") || !!t.closest(".pub-choreo-overlay");
        if (!inOverlay) continue;
        window.__mobRecords.push({ t: now, type: m.type, target: t.tagName, id: t.id || null, attr: m.attributeName, added: m.addedNodes.length, removed: m.removedNodes.length });
      }
    });
    obs.observe(document.body, { childList: true, subtree: true, attributes: true });
    window.__mobObs = obs;
  });
}

async function waitForOverlay(page: Page, overlayClass: string) {
  await page.waitForFunction((cls) => Boolean(document.querySelector(`.pub-${cls}-overlay`)), overlayClass);
}

// Tunggu hingga setidaknya satu atribut elemen pertama berubah vs initial (titik tengah aktual, bukan fixed sleep).
async function waitForAttributeChange(page: Page, overlayClass: string, prev: Record<string, string>) {
  await page.waitForFunction(
    ({ cls, prev: p }) => {
      const svg = document.querySelector(`.pub-${cls}-overlay`);
      if (!svg || svg.children.length === 0) return false;
      const cur: Record<string, string> = {};
      for (const attr of svg.children[0].attributes) cur[attr.name] = attr.value;
      return Object.keys(p).some((k) => cur[k] !== undefined && cur[k] !== p[k]);
    },
    { cls: overlayClass, prev },
  );
}

// Tunggu hingga geometri terminal aktual tercapai (bukan fixed sleep, tidak ada ambang timing baru).
async function waitForTerminalGeometry(page: Page, route: (typeof ROUTES)[number], rect: { left: number; top: number; width: number; height: number; right: number; bottom: number }) {
  await page.waitForFunction(
    ({ cls, name, rect: r }) => {
      const svg = document.querySelector(`.pub-${cls}-overlay`);
      if (!svg || svg.children.length === 0) return false;
      const a: Record<string, string> = {};
      for (const attr of svg.children[0].attributes) a[attr.name] = attr.value;
      if (name === "about") {
        // Garis berakhir sebagai underline pada rect judul: x1=left, x2=right, y1=y2=bottom.
        return a.x1 === String(r.left) && a.x2 === String(r.right) && a.y1 === String(r.bottom) && a.y2 === String(r.bottom);
      }
      if (name === "workflow") {
        return a["stroke-dashoffset"] === "0";
      }
      if (name === "demo") {
        // Elips mendarat di pusat chooser dengan radius chooser.
        const cx = r.left + r.width / 2;
        const cy = r.top + r.height / 2;
        return a.cx === String(cx) && a.cy === String(cy) && a.rx === String(r.width / 2 + 24) && a.ry === String(r.height / 2 + 24);
      }
      return false;
    },
    { cls: route.overlayClass, name: route.name, rect },
  );
}

function routeAttrChanges(route: (typeof ROUTES)[number], initial: any, final: any) {
  const a = initial.elements?.[0]?.attrs || {};
  const b = final.elements?.[0]?.attrs || {};
  let differs = false;
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  for (const k of keys) if (a[k] !== b[k]) { differs = true; break; }
  let routeOK = false;
  if (route.name === "about") routeOK = Boolean(b && b.y1 === b.y2); // underline horizontal
  if (route.name === "workflow") routeOK = Boolean(b && b["stroke-dashoffset"] === "0");
  if (route.name === "demo") routeOK = Boolean(b && (b.rx !== a.rx || b.cx !== a.cx || b.cy !== a.cy));
  return { differs, routeOK };
}

test.describe("Choreography reaudit IV: three journeys + reduced/direct", () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem("orbit.public.presentation.v1", JSON.stringify({ renderer: "2d", motion: "full" }));
    });
  });

  for (const route of ROUTES) {
    test(`${route.name}: SVG attributes at initial, middle, final + source vs rect`, async ({ page }) => {
      const result: any = {
        route: route.path,
        routeName: route.name,
        landmark: route.landmark,
        activation: "enter",
        urlChanged: false,
        h1Focused: false,
        landmarkRect: null,
        elapsedMs: null,
        timestamps: {} as any,
        shape: {},
        cleanup: {},
        overlay: { initial: null, middle: null, final: null, mobRecords: null },
      };

      await page.goto("/");
      await expect(page.locator('[data-renderer][data-motion]')).toHaveAttribute("data-motion", "full");

      // Hanya tautan tujuan sendiri harus terlihat dan beroperasi (bukan semua satelit).
      const satelliteLink = page.locator(`.pub-satellite[href="${route.satelliteHref}"]:not([hidden])`);
      await expect(satelliteLink).toBeVisible();
      await satelliteLink.focus();
      await expect(satelliteLink).toBeFocused();

      // Pasang observer SEBELUM Enter.
      await installChoreoObserver(page);

      // Aktivasi asli via keyboard Enter pada tautan terfokus (tidak force, tidak goto tujuan langsung).
      await satelliteLink.press("Enter");

      // URL harus berpindah ke tujuan.
      await expect(page).toHaveURL(new RegExp(route.path.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "$"));
      result.urlChanged = true;

      // Fokus pindah ke h1 tujuan (efek route memfokuskan main h1 setelah navigasi).
      await expect(page.locator("main h1").first()).toBeFocused();
      result.h1Focused = true;

      // Landmark sudah montir; ukur rect setelah mount.
      await page.waitForFunction((id) => Boolean(document.getElementById(id)), route.landmark);
      result.landmarkRect = await getLandmarkRect(page, route.landmark);
      expect(result.landmarkRect).not.toBeNull();

      // Overlay dibuat setelah navigasi commit.
      await waitForOverlay(page, route.overlayClass);

      const initial = await captureChoreoOverlay(page, route.overlayClass);
      const tInitial = Date.now();
      result.overlay.initial = { timestamp: tInitial, overlay: initial };
      result.timestamps.initial = tInitial;

      // Tengah: tunggu aktual hingga setidaknya satu atribut berubah vs initial.
      await waitForAttributeChange(page, route.overlayClass, initial.elements[0].attrs);
      const middle = await captureChoreoOverlay(page, route.overlayClass);
      const tMiddle = Date.now();
      result.overlay.middle = { timestamp: tMiddle, overlay: middle };
      result.timestamps.middle = tMiddle;

      // Akhir: tunggu aktual hingga geometri terminal per route.
      await waitForTerminalGeometry(page, route, result.landmarkRect);
      const final = await captureChoreoOverlay(page, route.overlayClass);
      const tFinal = Date.now();
      result.overlay.final = { timestamp: tFinal, overlay: final };
      result.timestamps.final = tFinal;
      result.elapsedMs = tFinal - tInitial;

      // Urutan timestamp awal < tengah < akhir, dan ≥1 atribut berbeda per route.
      expect(tInitial).toBeLessThan(tMiddle);
      expect(tMiddle).toBeLessThan(tFinal);

      result.shape = routeAttrChanges(route, initial, final);
      expect(result.shape.differs).toBe(true);
      expect(result.shape.routeOK).toBe(true);

      // Cleanup lewat navigasi dalam dokumen yang sama via kontrol aplikasi (back link), bukan page.goto.
      const atSettle = await captureChoreoOverlay(page, route.overlayClass);
      expect(atSettle).not.toBeNull(); // overlay masih ada pada waktu selesai

      const backLink = page.locator('a.pub-inline[href="/"]').first();
      await expect(backLink).toBeVisible();
      await backLink.click();
      await expect(page).toHaveURL("/");
      await page.waitForFunction(() => document.querySelector(".pub-choreo-overlay") === null);
      const afterExit = await captureChoreoOverlay(page, route.overlayClass);
      expect(afterExit).toBeNull(); // overlay dihapus saat keluar, dokumen sama
      await expect(page.locator("main h1").first()).toHaveText(/Penjadwalan akademik/);

      result.cleanup = { atSettleOverlayPresent: true, afterExitOverlayRemoved: true, sameDocument: true };

      const mobRecords = await page.evaluate(() => (window.__mobRecords || []).slice());
      const [shape, attribute] = route.name === "about" ? ["line", "x2"] : route.name === "workflow" ? ["path", "stroke-dashoffset"] : ["ellipse", "rx"];
      expect(mobRecords).toContainEqual(expect.objectContaining({ type: "attributes", target: shape, attr: attribute }));
      result.overlay.mobRecords = mobRecords;

      console.log(`=== ${route.name} RESULT ===`);
      console.log(JSON.stringify(result, null, 2));
    });
  }

  test("reduced/direct: landing and ekosistem have no overlay", async ({ page }) => {
    await page.goto("/");
    expect(await page.evaluate(() => document.querySelector(".pub-choreo-overlay"))).toBeNull();

    await page.goto("/ekosistem");
    expect(await page.evaluate(() => document.querySelector(".pub-choreo-overlay"))).toBeNull();
  });

  test("reduced motion (OS reduce + localStorage full): UI navigasi dari landing, heading visible + nol overlay", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.addInitScript(() => {
      localStorage.setItem("orbit.public.presentation.v1", JSON.stringify({ renderer: "2d", motion: "full" }));
    });
    await page.goto("/");
    // Preferensi perangkat reduce mengalahkan localStorage motion full -> motion off.
    await expect(page.locator('[data-renderer][data-motion]')).toHaveAttribute("data-motion", "off");
    expect(await page.evaluate(() => document.querySelector(".pub-choreo-overlay"))).toBeNull();

    for (const route of ROUTES) {
      const compactLink = page.locator(`.pub-compact a[href="${route.path}"]`);
      await expect(compactLink).toBeVisible();
      await compactLink.click();
      await expect(page).toHaveURL(new RegExp(route.path.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "$"));
      await expect(page.locator("main h1").first()).toBeVisible();
      expect(await page.evaluate(() => document.querySelector(".pub-choreo-overlay"))).toBeNull();

      // Kembali ke landing via kontrol aplikasi (same-document).
      const back = page.locator('a.pub-inline[href="/"]').first();
      if ((await back.count()) > 0) {
        await back.click();
        await expect(page).toHaveURL("/");
      }
      expect(await page.evaluate(() => document.querySelector(".pub-choreo-overlay"))).toBeNull();
    }

    await expect(page.locator("main h1").first()).toHaveText(/Penjadwalan akademik/);
  });

  test("About: underline menempel pada #pub-about-heading, mengikuti scroll/resize; tidak ada overlay fixed viewport", async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem("orbit.public.presentation.v1", JSON.stringify({ renderer: "2d", motion: "full" }));
    });
    await page.goto("/tentang-sistem");
    await expect(page.locator("#pub-about-heading")).toBeVisible();

    // About tidak pakai overlay fixed viewport lagi; underline diatur oleh CSS ::after
    // yang menempel pada judul, sehingga ikut scroll dan resize.
    expect(await page.evaluate(() => document.querySelector(".pub-choreo-overlay"))).toBeNull();

    const before = await page.evaluate(() => {
      const el = document.getElementById("pub-about-heading")!;
      const r = el.getBoundingClientRect();
      const s = window.getComputedStyle(el, "::after");
      return {
        top: r.top,
        position: s.getPropertyValue("position"),
        bottomCss: s.getPropertyValue("bottom"),
        heightCss: s.getPropertyValue("height"),
        background: s.getPropertyValue("background-color"),
      };
    });
    expect(before.position).toBe("absolute");
    expect(before.bottomCss).toBe("0px");
    expect(before.heightCss).toBe("3px");
    expect(before.background).toBe("rgb(231, 199, 119)"); // #e7c777

    // Scroll: judul bergerak bersama dokumen; underline tetap menempel di bawah judul,
    // bukan di-pin ke viewport (bukan fixed overlay yang tetap diam saat discroll).
    await page.evaluate(() => window.scrollBy(0, 300));
    const afterScroll = await page.evaluate(() => {
      const el = document.getElementById("pub-about-heading")!;
      const r = el.getBoundingClientRect();
      const s = window.getComputedStyle(el, "::after");
      return { top: r.top, bottomCss: s.getPropertyValue("bottom"), heightCss: s.getPropertyValue("height") };
    });
    expect(afterScroll.top).not.toBe(before.top); // dokumen tergeser saat scroll
    expect(afterScroll.bottomCss).toBe("0px"); // underline masih menempel pada bawah judul
    expect(afterScroll.heightCss).toBe("3px");

    // Resize: underline tetap ada dan tetap menempel pada judul.
    await page.setViewportSize({ width: 800, height: 600 });
    const afterResize = await page.evaluate(() => {
      const el = document.getElementById("pub-about-heading")!;
      const s = window.getComputedStyle(el, "::after");
      return { bottomCss: s.getPropertyValue("bottom"), heightCss: s.getPropertyValue("height") };
    });
    expect(afterResize.bottomCss).toBe("0px");
    expect(afterResize.heightCss).toBe("3px");
  });
});

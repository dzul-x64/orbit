import type { Page } from "@playwright/test";
import { candidate, expect, expectReflow, expectTouchTarget, test } from "./support";

const destinations = [
  { path: "/tentang-sistem", label: "Tentang Sistem", content: /masalah|tantangan/i },
  { path: "/ekosistem", label: "Ekosistem", content: /Mahasiswa/i },
  { path: "/cara-kerja", label: "Cara Kerja", content: /jika draf dikembalikan/i },
  { path: "/demo", label: "Workspace", content: /akun dan jadwal di sini sintetis/i },
];
const main = (page: Page) => page.getByRole("main");
const primary = (page: Page) => page.getByRole("navigation", { name: "Navigasi utama" });
const satellites = (page: Page) => page.getByRole("navigation", { name: "Jelajahi empat satelit" });
const brand = (page: Page) => page.getByRole("link", { name: "ORBIT, beranda" });
const heading = (page: Page) => main(page).getByRole("heading", { level: 1 });
const presentation = (page: Page) => page.locator("[data-renderer][data-motion]");
const signature = (page: Page) => page.locator("[data-signature]");
const menu = (page: Page) => page.getByRole("button", { name: "Daftar tujuan" });
const useCanvas = (page: Page) => page.addInitScript(() => localStorage.setItem("orbit.public.presentation.v1", JSON.stringify({ renderer: "2d", motion: "full" })));

async function compactLink(page: Page, label: string) {
  const link = primary(page).getByRole("link", { name: label, exact: true });
  const closedMenu = menu(page).and(page.locator('[aria-expanded="false"]'));
  await expect(async () => {
    if (!(await link.isVisible()) && await closedMenu.isVisible()) {
      await closedMenu.press("Enter", { timeout: 1000 });
    }
    await link.focus({ timeout: 1000 });
    await expect(link).toBeFocused({ timeout: 1000 });
  }).toPass({ timeout: 8000 });
  return link;
}

test("V01/V02 four public destinations, compact links and deep links @responsive", async ({ page }, info) => {
  await useCanvas(page);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await expect(heading(page)).toHaveText("Penjadwalan akademik");
  await expect(presentation(page)).toHaveAttribute("data-motion", "off");
  await candidate(page, info, "landing");

  const viewTitles = new Set<string>();
  for (const { path, label, content } of destinations) {
    const sat = await compactLink(page, label);
    await expect(satellites(page).getByRole("link")).toHaveCount(0);
    await expect(primary(page).getByRole("link")).toHaveCount(4);
    await expectTouchTarget(sat);
    if (info.project.name === "chromium-desktop") {
      await sat.focus();
      await page.keyboard.press("Enter");
    } else {
      await sat.tap();
    }
    await expect(page).toHaveURL(path);
    await expect(heading(page)).toBeVisible();
    await expect(main(page)).toContainText(content);
    await expectReflow(page);
    await expect(signature(page)).toHaveCount(0);
    const title = await heading(page).innerText();
    expect(viewTitles.has(title), title).toBe(false);
    viewTitles.add(title);
    await candidate(page, info, `public-${path.slice(1)}`);
    await brand(page).click();
    await expect(page).toHaveURL("/");
    // Serve each route from production preview directly, without an initiating interaction.
    await page.goto(path);
    await expect(heading(page)).toHaveText(title);
    await expect(signature(page)).toHaveCount(0);
    await brand(page).click();
  }

  await (await compactLink(page, "Workspace")).click();
  await expect(page.getByRole("region", { name: "Akun demo" })).toBeVisible();
});

test("V02/V10 reduced motion wins over presentation preference and static persists", async ({ page }) => {
  await page.goto("/");
  const display = page.getByText("Tampilan", { exact: true });
  await display.click();
  await page.getByLabel("Visual orbit").selectOption("simple");
  await expect(presentation(page)).toHaveAttribute("data-renderer", "simple");
  await page.getByLabel("Visual orbit").selectOption("2d");
  await expect(presentation(page)).toHaveAttribute("data-renderer", "2d");
  await page.getByLabel("Intensitas gerak").selectOption("full");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(presentation(page)).toHaveAttribute("data-motion", "off");
  await expect(page.getByLabel("Intensitas gerak")).toBeDisabled();
  await expect(page.getByRole("status")).toContainText("Gerak nonaktif mengikuti preferensi perangkat");
  await page.getByLabel("Visual orbit").selectOption("static");
  await page.reload();
  await expect(presentation(page)).toHaveAttribute("data-renderer", "static");
  await (await compactLink(page, "Ekosistem")).click();
  await expect(page).toHaveURL("/ekosistem");
  for (const role of ["BAAK", "Kaprodi", "Dosen", "Mahasiswa"]) await expect(main(page)).toContainText(role, { ignoreCase: true });
  await expect(signature(page)).toHaveCount(0);
});

test("V02 keyboard target lock, interruption, focus return and history without replay", async ({ page }) => {
  await useCanvas(page);
  await page.clock.install({ time: new Date("2026-10-19T08:00:00+07:00") });
  await page.clock.pauseAt(new Date("2026-10-19T08:01:00+07:00"));
  await page.goto("/");
  await expect(presentation(page)).toHaveAttribute("data-motion", "full");
  const first = await compactLink(page, "Tentang Sistem");
  await first.press("Enter");
  const firstTravel = page.locator('[data-signature="/tentang-sistem"]');
  await expect(firstTravel).toHaveCount(1);
  await (await compactLink(page, "Cara Kerja")).press("Enter");
  await page.clock.resume();
  await expect(page).toHaveURL("/cara-kerja");
  await expect(firstTravel).toHaveCount(0);
  await expect(signature(page)).toHaveCount(0);
  await expect(heading(page)).toBeFocused();
  await page.goBack();
  await expect(page).toHaveURL(/\/$|\/tentang-sistem$/);
  await expect(signature(page)).toHaveCount(0);
  await page.goForward();
  await expect(page).toHaveURL("/cara-kerja");
  await expect(signature(page)).toHaveCount(0);
});

test("V01/V11 WebGL unavailable preserves accessible orbital navigation", async ({ page }) => {
  await page.addInitScript(() => {
    const getContext = HTMLCanvasElement.prototype.getContext;
    Object.defineProperty(HTMLCanvasElement.prototype, "getContext", {
      value(this: HTMLCanvasElement, context: string, options: unknown) {
        if (context === "webgl2" || context === "webgl") return null;
        return Reflect.apply(getContext, this, [context, options]);
      },
    });
  });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await expect(presentation(page)).toHaveAttribute("data-renderer", "2d");
  await (await compactLink(page, "Tentang Sistem")).click();
  await expect(page).toHaveURL("/tentang-sistem");
  await expect(heading(page)).toBeFocused();
  await expect(signature(page)).toHaveCount(0);
});

test("V12 each public destination exposes a distinct travel signature", async ({ page }, info) => {
  await useCanvas(page);
  await page.goto("/");
  await expect(presentation(page)).toHaveAttribute("data-motion", "full");

  for (const { path, label, content } of destinations) {
    const sat = await compactLink(page, label);
    await expectTouchTarget(sat);
    await sat.evaluate((link) => {
      const scene = document.querySelector(".pub-golden")!;
      scene.removeAttribute("data-observed-journey");
      link.addEventListener("click", () => {
        const observer = new MutationObserver(() => {
          const target = scene.getAttribute("data-signature");
          if (target && scene.getAttribute("data-stage")) {
            scene.setAttribute("data-observed-journey", target);
            observer.disconnect();
          }
        });
        observer.observe(scene, { attributes: true, attributeFilter: ["data-signature", "data-stage"] });
      }, { once: true });
    });
    if (info.project.name === "chromium-desktop") {
      await sat.focus();
      await page.keyboard.press("Enter");
    } else {
      await sat.tap();
    }
    await expect(page).toHaveURL(path);
    await expect(page.locator(".pub-golden")).toHaveAttribute("data-observed-journey", path);
    await expect(heading(page)).toBeVisible();
    await expect(main(page)).toContainText(content);
    await expectReflow(page);
    await expect(page.locator("[data-signature]")).toHaveCount(0);
    await brand(page).click();
    await expect(page).toHaveURL("/");
  }
});

test("V13 compact and reduced motion preserve destination navigation and semantics", async ({ page }) => {
  await useCanvas(page);
  await page.goto("/");
  await expect(presentation(page)).toHaveAttribute("data-motion", "full");

  const display = page.getByText("Tampilan", { exact: true });
  await display.click();
  await page.getByLabel("Intensitas gerak").selectOption("compact");
  await expect(presentation(page)).toHaveAttribute("data-motion", "compact");
  await display.click();

  let sat = await compactLink(page, "Ekosistem");
  await sat.focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL("/ekosistem");
  await expect(heading(page)).toBeVisible();
  await expectReflow(page);
  await expect(page.locator("[data-signature]")).toHaveCount(0);
  await brand(page).click();
  await expect(page).toHaveURL("/");

  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(presentation(page)).toHaveAttribute("data-motion", "off");
  sat = await compactLink(page, "Ekosistem");
  await sat.focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL("/ekosistem");
  await expect(heading(page)).toBeVisible();
  await expectReflow(page);
  await expect(page.locator("[data-signature]")).toHaveCount(0);
});

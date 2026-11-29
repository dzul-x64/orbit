import type { Page } from "@playwright/test";
import { candidate, expect, expectReflow, expectTouchTarget, test } from "./support";

const destinations = [
  { path: "/tentang-sistem", label: "Tentang Sistem", content: /masalah|tantangan/i },
  { path: "/ekosistem", label: "Ekosistem", content: /Mahasiswa/i },
  { path: "/cara-kerja", label: "Cara Kerja", content: /revisi/i },
  { path: "/demo", label: "Workspace", content: /akun dan jadwal di sini sintetis/i },
];
const main = (page: Page) => page.getByRole("main");
const primary = (page: Page) => page.getByRole("navigation", { name: "Navigasi utama" });
const satellites = (page: Page) => page.getByRole("navigation", { name: "Jelajahi empat satelit" });
const brand = (page: Page) => page.getByRole("link", { name: "ORBIT, beranda" });
const heading = (page: Page) => main(page).getByRole("heading", { level: 1 });
const presentation = (page: Page) => page.locator("[data-renderer][data-motion]");
const signature = (page: Page) => page.locator("[data-signature]");

test("V01/V02 four public destinations, compact links and deep links @responsive", async ({ page }, info) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await expect(heading(page)).toHaveText(/Satu orbit\.\s*Jadwal selaras\./i);
  await expect(presentation(page)).toHaveAttribute("data-motion", "off");
  await expect(satellites(page).getByRole("link")).toHaveCount(4);
  await expect(primary(page).getByRole("link")).toHaveCount(4);
  await candidate(page, info, "landing");

  const viewTitles = new Set<string>();
  for (const { path, label, content } of destinations) {
    const sat = satellites(page).getByRole("link", { name: label, exact: true });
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
    const compact = primary(page).getByRole("link", { name: label, exact: true });
    await expectTouchTarget(compact);
    await compact.click();
    await expect(heading(page)).toHaveText(title);
    await expect(compact).toHaveAttribute("aria-current", "page");
    // Serve each route from production preview directly, without an initiating interaction.
    await page.goto(path);
    await expect(heading(page)).toHaveText(title);
    await expect(signature(page)).toHaveCount(0);
    await brand(page).click();
  }

  await main(page).getByRole("link", { name: "Lihat alur perubahan" }).click();
  await expect(page).toHaveURL("/cara-kerja");
  await page.goBack();
  await expect(heading(page)).toHaveText(/Satu orbit/);
  await main(page).getByRole("link", { name: "Coba demo" }).click();
  await expect(page.getByRole("region", { name: "Akun demo" })).toBeVisible();
});

test("V02/V10 reduced motion wins over presentation preference and static persists", async ({ page }) => {
  await page.goto("/");
  const display = page.getByText("Tampilan", { exact: true });
  await display.click();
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
  await satellites(page).getByRole("link", { name: "Ekosistem" }).click();
  await expect(page).toHaveURL("/ekosistem");
  for (const role of ["BAAK", "Kaprodi", "Dosen", "Mahasiswa"]) await expect(main(page)).toContainText(role, { ignoreCase: true });
  await expect(signature(page)).toHaveCount(0);
});

test("V02 keyboard target lock, interruption, focus return and history without replay", async ({ page }, info) => {
  await page.goto("/");
  await expect(presentation(page)).toHaveAttribute("data-motion", "full");
  const first = satellites(page).getByRole("link", { name: "Tentang Sistem" });
  await first.focus();
  await expect(page.locator('svg[aria-hidden="true"] [data-satellite="01"][data-locked="true"]')).toHaveCount(2);
  await page.keyboard.press("Enter");
  await expect(heading(page)).toBeFocused();
  await brand(page).click();
  await expect(first).toBeFocused();
  await page.keyboard.press("Enter");
  // Freeze active travel before triggering next intent, not a race against a timeout.
  const firstTravel = page.locator('[data-signature="/tentang-sistem"]');
  await firstTravel.evaluate((node) => {
    const running = node.getAnimations().at(0);
    if (!running || running.playState !== "running") throw new Error("Expected active destination transition");
    running.pause();
    running.currentTime = 190;
  });
  await candidate(page, info, "motion-descent-190ms", "allow");
  await primary(page).getByRole("link", { name: "Cara Kerja", exact: true }).click();
  await expect(page).toHaveURL("/cara-kerja");
  await expect(firstTravel).toHaveCount(0);
  await expect(signature(page)).toHaveCount(0);
  await expect(heading(page)).toBeFocused();
  await page.goBack();
  await expect(page).toHaveURL("/tentang-sistem");
  await expect(signature(page)).toHaveCount(0);
  await page.goForward();
  await expect(page).toHaveURL("/cara-kerja");
  await expect(signature(page)).toHaveCount(0);
});

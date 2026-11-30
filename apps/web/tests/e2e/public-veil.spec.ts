import { expect, test } from "@playwright/test";

const MOTION_FULL = { renderer: "2d", motion: "full" };
const MOTION_OFF = { renderer: "2d", motion: "off" };

function setPrefs(page: any, prefs: Record<string, string>) {
  return page.addInitScript((p) => localStorage.setItem("orbit.public.presentation.v1", JSON.stringify(p)), prefs);
}

function veilPresent(page: any) {
  return page.locator(".pub-golden[data-travel]");
}

function veilOpacity(page: any) {
  return page.evaluate(() => {
    const at = document.querySelector(".pub-atmosphere");
    if (!at) return null;
    return getComputedStyle(at, "::before").opacity;
  });
}

test("veil covers edge-to-edge during landing→about and return, commits while covered", async ({ page }) => {
  await setPrefs(page, MOTION_FULL);
  await page.goto("/");
  await expect(page.locator(".pub-intro h1")).toBeVisible();
  await expect(veilPresent(page)).toHaveCount(0);
  expect(Number(await veilOpacity(page))).toBe(0);

  // Landing → about.
  const sat = page.locator('.pub-satellite[href="/tentang-sistem"]:not([hidden])');
  await expect(sat).toBeVisible();
  await sat.focus();
  await sat.press("Enter");

  // Veil active + covering before URL changes (outgoing groups still in DOM).
  await expect(veilPresent(page)).toHaveCount(1);
  expect(Number(await veilOpacity(page))).toBeGreaterThan(0);
  await expect(page.locator(".pub-intro")).toHaveCount(1);

  // Commit lands while the veil still covers (travel not yet at t=1).
  await expect(page).toHaveURL(/\/tentang-sistem$/);
  await expect(veilPresent(page)).toHaveCount(1); // covered at commit, not after motion ends
  await expect(page.locator(".pub-intro")).toHaveCount(0); // outgoing retired while covered
  await expect(page.locator("#pub-about-heading")).toBeVisible(); // incoming mounted while covered

  // Veil clears by end of travel; incoming fully revealed.
  await expect(veilPresent(page)).toHaveCount(0);
  expect(Number(await veilOpacity(page))).toBe(0);
  await expect(page.locator(".pub-atlas-notes")).toBeVisible();

  // About → landing (return).
  const back = page.locator('a.pub-inline[href="/"]').first();
  await expect(back).toBeVisible();
  await back.click();

  await expect(veilPresent(page)).toHaveCount(1);
  expect(Number(await veilOpacity(page))).toBeGreaterThan(0);
  await expect(page.locator(".pub-atlas-notes")).toHaveCount(1);

  await expect(page).toHaveURL("/");
  await expect(veilPresent(page)).toHaveCount(1); // return commits while covered
  await expect(page.locator(".pub-atlas-notes")).toHaveCount(0); // outgoing retired while covered
  await expect(page.locator(".pub-intro h1")).toBeVisible(); // landing revealed

  await expect(veilPresent(page)).toHaveCount(0);
  expect(Number(await veilOpacity(page))).toBe(0);
});

test("reduced / off / static: no veil, instant switch", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await setPrefs(page, MOTION_OFF);
  await page.goto("/");
  await expect(page.locator('[data-motion]')).toHaveAttribute("data-motion", "off");

  const sat = page.locator('.pub-satellite[href="/tentang-sistem"]:not([hidden])');
  await expect(sat).toBeVisible();
  await sat.click();
  await expect(page).toHaveURL(/\/tentang-sistem$/);
  await expect(veilPresent(page)).toHaveCount(0);
  expect(Number(await veilOpacity(page))).toBe(0);
  await expect(page.locator("#pub-about-heading")).toBeVisible();

  const back = page.locator('a.pub-inline[href="/"]').first();
  await back.click();
  await expect(page).toHaveURL("/");
  await expect(veilPresent(page)).toHaveCount(0);
  await expect(page.locator(".pub-intro h1")).toBeVisible();
});

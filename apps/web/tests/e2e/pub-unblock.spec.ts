import { expect, test } from "@playwright/test";

test("PUB-01: zero placed spatial labels still shows all 4 destinations in compact nav", async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("orbit.public.presentation.v1", JSON.stringify({ renderer: "2d", motion: "full" }));
    window.__orbitEvidence = { phase: 0 };
  });
  await page.goto("/");
  // Force all 4 satellite labels oversize so layoutAnchors places 0 spatial labels.
  await page.addStyleTag({ content: ".pub-satellite { min-width: 2400px !important; }" });
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.evaluate(async () => {
    await new Promise((r) => requestAnimationFrame(r));
    await new Promise((r) => requestAnimationFrame(r));
  });

  const spatialLinks = page.getByRole("navigation", { name: "Jelajahi empat satelit" }).getByRole("link");
  await expect(spatialLinks).toHaveCount(0);

  const compactNav = page.getByRole("navigation", { name: "Navigasi utama" });
  await expect(compactNav).toBeVisible();
  await expect(compactNav.getByRole("link")).toHaveCount(4);
});

test("PUB-02: keyboard enter on satellite -> return restores focus to origin link or semantic fallback", async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("orbit.public.presentation.v1", JSON.stringify({ renderer: "2d", motion: "full" }));
  });
  await page.goto("/");
  const sat = page.getByRole("navigation", { name: "Jelajahi empat satelit" }).getByRole("link", { name: /Tentang Sistem/ });
  await expect(sat).toBeVisible();
  await sat.focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL("/tentang-sistem");
  await expect(page.getByRole("heading", { level: 1 })).toBeFocused();

  await page.getByRole("link", { name: "Kembali ke orbit" }).click();
  await expect(page).toHaveURL("/");
  // Focus returns to the origin satellite (or compact link / h1 if unplaced), NEVER menu button.
  await expect.poll(async () => {
    return page.evaluate(() => {
      const ae = document.activeElement as HTMLElement | null;
      if (!ae) return "none";
      if (ae.getAttribute("href") === "/tentang-sistem") return "origin";
      if (ae.tagName === "H1") return "h1";
      return ae.className || ae.tagName;
    });
  }).toMatch(/^(origin|h1)$/);
});

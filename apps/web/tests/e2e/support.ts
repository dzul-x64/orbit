import { expect, test as base, type Locator, type Page, type TestInfo } from "@playwright/test";

export const test = base.extend<{ browserChecks: void }>({
  browserChecks: [async ({ page }, use) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("console", (message) => {
      if (message.type() === "error") errors.push(message.text());
    });
    await page.clock.setFixedTime(new Date("2026-10-19T08:00:00+07:00"));
    await use();
    expect(errors, "unexpected browser/console errors").toEqual([]);
  }, { auto: true }],
});
export { expect };

export const primaryNav = (page: Page) => page.getByRole("navigation", { name: "Navigasi primer" });

export async function enter(page: Page, role: "BAAK" | "Kaprodi" | "Dosen" | "Mahasiswa" | "Kontrol") {
  const accounts = page.getByRole("region", { name: "Akun demo" });
  const label = role === "Kontrol" ? /^Mahasiswa kontrol/ : role === "Mahasiswa" ? /^Mahasiswa (?!kontrol)/ : new RegExp(`^${role} `);
  await accounts.getByRole("button", { name: label }).click();
  await expect(page).toHaveURL(new RegExp(`/workspace/${role === "Kontrol" ? "mahasiswa" : role.toLowerCase()}/beranda$`));
}

export async function candidate(page: Page, info: TestInfo, name: string, animations: "disabled" | "allow" = "disabled") {
  await page.evaluate(async () => { await document.fonts.ready; });
  const path = info.outputPath("candidates", `${name}.png`);
  await page.screenshot({ path, animations, caret: "hide", scale: "css" });
  await info.attach(`candidate: ${name}`, { path, contentType: "image/png" });
}

export async function expectReflow(page: Page) {
  // One CSS pixel permits integer scrollWidth rounding, not a horizontal page scrollbar.
  await expect.poll(() => page.evaluate(() =>
    document.documentElement.scrollWidth - document.documentElement.clientWidth,
  )).toBeLessThanOrEqual(1);
}

export async function expectTouchTarget(control: Locator) {
  await expect(control).toBeVisible();
  const bounds = await control.boundingBox();
  expect(bounds?.width).toBeGreaterThanOrEqual(44);
  expect(bounds?.height).toBeGreaterThanOrEqual(44);
}

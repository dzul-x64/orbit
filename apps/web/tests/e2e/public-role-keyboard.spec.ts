import { expect, test } from "@playwright/test";

test("Ekosistem exposes role links only when their descriptions are visible @responsive", async ({ page }) => {
  await page.goto("/ekosistem");
  const compact = await page.evaluate(() => matchMedia("(max-width: 790px)").matches);
  for (const name of ["BAAK", "Kaprodi", "Dosen", "Mahasiswa"]) {
    const role = page.locator(`#pub-role-anchor-${name.toLowerCase()}`);
    await expect(role.getByText(name, { exact: true })).toBeVisible();
    const link = role.getByRole("link", { name, exact: true });
    if (!compact) {
      await expect(link).toHaveCount(0);
      continue;
    }
    await link.press("Enter");
    const id = `pub-role-desc-${name.toLowerCase()}`;
    await expect(page).toHaveURL(new RegExp(`#${id}$`));
    await expect(page.locator(`#${id}`)).toBeInViewport();
  }
});

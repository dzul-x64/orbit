import { candidate, enter, expect, expectReflow, expectTouchTarget, primaryNav, test } from "./support";

const roles = [
  { id: "baak", name: "BAAK", routes: { "beranda": "Beranda", "data-akademik": "Data Akademik", "penjadwalan": "Penjadwalan", "pengajuan": "Pengajuan" } },
  { id: "kaprodi", name: "Kaprodi", routes: { "beranda": "Beranda", "review": "Review", "publikasi": "Publikasi" } },
  { id: "dosen", name: "Dosen", routes: { "beranda": "Beranda", "jadwal": "Jadwal", "permintaan": "Permintaan" } },
  { id: "mahasiswa", name: "Mahasiswa", routes: { "beranda": "Beranda", "jadwal": "Jadwal" } },
] as const;

for (const role of roles) {
  test(`V03 ${role.name} primary routes and reload`, async ({ page }, info) => {
    await page.goto("/demo");
    await enter(page, role.name);
    const nav = primaryNav(page);
    const links = Object.entries(role.routes);
    await expect(page).toHaveURL(`/workspace/${role.id}/beranda`);
    await expect(nav.getByRole("link")).toHaveText(links.map(([, label]) => label));
    await candidate(page, info, `home-${role.id}`);

    const headings = new Set<string>();
    for (const [slug, label] of links) {
      const route = nav.getByRole("link", { name: label, exact: true });
      await route.click();
      await expect(page).toHaveURL(`/workspace/${role.id}/${slug}`);
      await expect(route).toHaveAttribute("aria-current", "page");
      const heading = page.getByRole("main").getByRole("heading", { level: 1 });
      await expect(heading).toBeVisible();
      const text = (await heading.innerText()).trim();
      expect(text).not.toBe("");
      expect(headings.has(text), text).toBe(false);
      headings.add(text);
      await expectReflow(page);
    }

    const url = page.url();
    await page.reload();
    await expect(page).toHaveURL(url);
    await expect(nav.locator('a[aria-current="page"]')).toHaveAttribute("href", new URL(url).pathname);
  });
}

test("V03 direct route gives no other-account workspace", async ({ page }) => {
  await page.goto("/workspace/baak/data-akademik");
  await expect(page.getByRole("region", { name: "Akun demo" })).toBeVisible();
  await expect(primaryNav(page)).toHaveCount(0);
  await enter(page, "Mahasiswa");
  await expect(page).toHaveURL("/workspace/mahasiswa/beranda");
  await page.goto("/workspace/baak/data-akademik");
  await expect(page.getByRole("status").filter({ hasText: "Pilih akun yang sesuai" })).toBeVisible();
  await expect(primaryNav(page)).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Data Akademik" })).toHaveCount(0);
});

test("V03/V10 compact shell navigation and panel focus @responsive", async ({ page }, info) => {
  await page.goto("/demo");
  await enter(page, "Dosen");
  const schedule = primaryNav(page).getByRole("link", { name: "Jadwal", exact: true });
  await expectTouchTarget(schedule);
  await schedule.click();
  await expect(page).toHaveURL("/workspace/dosen/jadwal");
  await expectReflow(page);
  const notifications = page.getByRole("button", { name: /Notifikasi/i });
  await expectTouchTarget(notifications);
  await notifications.focus();
  await page.keyboard.press("Enter");
  const panel = page.getByRole("dialog", { name: /Notifikasi/i });
  await expect(panel).toBeVisible();
  await expect(panel.getByRole("heading")).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(panel).toBeHidden();
  await expect(notifications).toBeFocused();
  await candidate(page, info, "calendar");

  const viewport = page.viewportSize()!;
  await page.setViewportSize(viewport.width === 360 ? { width: 1440, height: 900 } : { width: 360, height: 800 });
  await expect(schedule).toHaveAttribute("aria-current", "page");
  await expectReflow(page);
});

test("V04 calendar renders actual theory and lab durations on time grid", async ({ page }) => {
  await page.goto("/demo");
  await enter(page, "Dosen");
  await primaryNav(page).getByRole("link", { name: "Jadwal" }).click();
  const calendar = page.getByRole("region", { name: "Kalender jadwal" });
  await calendar.getByLabel("Minggu semester").selectOption("5");
  await calendar.getByRole("button", { name: "Minggu", exact: true }).click();
  const timeline = calendar.getByRole("region", { name: "Linimasa jadwal" });
  const theory = timeline.getByRole("button", { name: /Struktur Data.*09\.00–10\.40/ });
  const lab = timeline.getByRole("button", { name: /Praktikum Pemrograman.*08\.00–10\.50/ });
  await expect(theory).toBeVisible();
  await expect(lab).toBeVisible();
  const height = (control: typeof theory) => control.evaluate((event) =>
    100 * event.getBoundingClientRect().height / event.parentElement!.getBoundingClientRect().height,
  );
  // Half percentage point allows subpixel rounding, not multiminute inflation.
  expect(Math.abs(await height(theory) - 100 / 660 * 100)).toBeLessThan(0.5);
  expect(Math.abs(await height(lab) - 170 / 660 * 100)).toBeLessThan(0.5);
  await expect(timeline.getByRole("button")).toHaveCount(3);
});

test("V04 calendar changes view without losing week, day, or room filter @responsive", async ({ page }) => {
  await page.goto("/demo");
  await enter(page, "BAAK");
  await primaryNav(page).getByRole("link", { name: "Penjadwalan" }).click();
  const calendar = page.getByRole("region", { name: "Kalender jadwal" });
  const modes = calendar.getByRole("group", { name: "Tampilan jadwal" });
  const week = calendar.getByLabel("Minggu semester");
  const room = calendar.getByLabel("Ruangan");
  await expect(week.getByRole("option")).toHaveCount(16);
  await week.selectOption("6");
  const roomId = await room.selectOption({ index: 1 });
  await modes.getByRole("button", { name: "Hari" }).click();
  await calendar.getByRole("button", { name: /^Rabu,/ }).click();
  const timeline = calendar.getByRole("region", { name: "Linimasa jadwal" });
  await expect(timeline.getByRole("heading", { level: 3 })).toHaveCount(1);
  await expect(timeline.getByRole("heading", { name: /Rabu/ })).toBeVisible();
  await modes.getByRole("button", { name: "Minggu" }).click();
  await expect(timeline.getByRole("heading", { level: 3 })).toHaveCount(5);
  await modes.getByRole("button", { name: "Agenda" }).click();
  await expect(timeline).toHaveCount(0);
  await expect(modes.getByRole("button", { name: "Agenda" })).toHaveAttribute("aria-pressed", "true");
  await modes.getByRole("button", { name: "Hari" }).click();
  await expect(calendar.getByRole("button", { name: /^Rabu,/ })).toHaveAttribute("aria-pressed", "true");
  await expect(week).toHaveValue("6");
  await expect(room).toHaveValue(roomId[0]!);
  await expectReflow(page);
});

test("V06 role-specific lifecycle regions and retained primary actions", async ({ page }, info) => {
  const cases = [
    { role: "BAAK", id: "baak", region: "Siklus jadwal induk", link: "Buka penjadwalan", target: "/workspace/baak/penjadwalan", targetHeading: "Penjadwalan" },
    { role: "Kaprodi", id: "kaprodi", region: /menunggu review/, link: "Buka antrean review", target: "/workspace/kaprodi/review", targetHeading: "Review Kaprodi" },
    { role: "Dosen", id: "dosen", region: "Interaksi Manusia dan Komputer", button: "Detail sesi", panel: "Detail sesi" },
    { role: "Mahasiswa", id: "mahasiswa", region: "Hari ini", week: "Minggu 5", jadwal: "/workspace/mahasiswa/jadwal", history: "Riwayat perubahan", historyPanel: "Riwayat perubahan" },
  ];

  for (const c of cases) {
    await page.goto("/demo");
    await enter(page, c.role);
    await expect(page).toHaveURL(new RegExp(`/workspace/${c.id}/beranda$`));
    await candidate(page, info, `role-home-${c.id}`);

    const home = page.getByRole("main");
    await expect(home.getByRole("heading", { name: c.region, exact: typeof c.region === "string" })).toBeVisible();
    if (c.week) await expect(home.getByRole("heading", { name: c.week, exact: true })).toBeVisible();

    if (c.link) {
      await home.getByRole("link", { name: c.link, exact: true }).click();
      await expect(page).toHaveURL(c.target!);
      await expect(page.getByRole("heading", { level: 1, name: c.targetHeading!, exact: true })).toBeVisible();
      await expectReflow(page);
    }

    if (c.button) {
      await home.getByRole("button", { name: c.button, exact: true }).click();
      await expect(page.getByRole("dialog", { name: c.panel!, exact: true })).toBeVisible();
    }

    if (c.jadwal) {
      await page.goto(c.jadwal);
      await expect(page).toHaveURL(c.jadwal);
      await page.getByRole("button", { name: c.history!, exact: true }).click();
      await expect(page.getByRole("dialog", { name: c.historyPanel!, exact: true })).toBeVisible();
    }
  }
});

import type { Locator, Page } from "@playwright/test";
import { candidate, enter, expect, primaryNav, test } from "./support";

const oldTime = /09[.:]00\s*[–-]\s*10[.:]40/;
const newTime = /13[.:]05\s*[–-]\s*14[.:]45/;
const activeDialog = (page: Page) => page.getByRole("dialog");
const classButton = (scope: Locator) => scope.getByRole("button", { name: /Struktur Data/ });
const chooseNav = (page: Page, name: string) => primaryNav(page).getByRole("link", { name, exact: true }).click();
const calendar = (page: Page) => page.getByRole("region", { name: "Kalender jadwal" });

async function agenda(page: Page, destination = "Jadwal") {
  await chooseNav(page, destination);
  await calendar(page).getByLabel("Minggu semester").selectOption("5");
  await calendar(page).getByRole("button", { name: "Agenda", exact: true }).click();
  return calendar(page);
}

async function closePanel(page: Page) {
  await activeDialog(page).getByRole("button", { name: "Tutup panel" }).click();
  await expect(activeDialog(page)).toBeHidden();
}

async function signOut(page: Page) {
  await page.getByRole("button", { name: /Profil/i }).click();
  await activeDialog(page).getByRole("button", { name: /Keluar/i }).click();
  await expect(page).toHaveURL("/demo");
}

async function draft(page: Page, inspectBlocked = false) {
  await enter(page, "Dosen");
  const list = await agenda(page);
  await expect(list.getByRole("button", { name: /Basis Data|Jaringan Komputer/ })).toHaveCount(0);
  await expect(classButton(list)).toHaveAccessibleName(oldTime);
  await classButton(list).press("Enter");
  const dialog = activeDialog(page);
  await expect(dialog.getByText(/2 SKS · TEORI · 100 menit/)).toBeVisible();
  await expect(dialog.getByText(/Terpublikasi/)).toBeVisible();
  await dialog.getByRole("button", { name: "Ajukan perubahan jadwal" }).click();
  if (inspectBlocked) {
    await dialog.getByRole("radio", { name: /Permanen/ }).check();
    await expect(dialog.getByRole("radio", { name: /Permanen/ })).toBeChecked();
  }
  await dialog.getByRole("radio", { name: /Insidental/ }).check();
  await dialog.getByRole("button", { name: "Lanjut ke slot" }).press("Enter");
  await expect(dialog.getByRole("heading", { name: "Pilih waktu dan ruangan" })).toBeFocused();
  await dialog.getByText("Periksa slot lain", { exact: true }).click();
  const start = dialog.getByRole("combobox", { name: "Mulai (WIB)", exact: true });
  await dialog.getByRole("combobox", { name: "Hari", exact: true }).selectOption("2");
  if (inspectBlocked) {
    await expect(start.getByRole("option")).toHaveCount(132);
    await expect(start.getByRole("option", { name: "07.05", exact: true })).toHaveAttribute("value", "425");
    await expect(start.getByRole("option", { name: "07.03", exact: true })).toHaveCount(0);
    await start.selectOption("540");
    await dialog.getByLabel("Ruangan").selectOption("GKU-203");
    await expect(dialog.getByRole("button", { name: "Pilih slot ini" })).toHaveCount(0);
    await expect(dialog.getByRole("button", { name: "Kirim permintaan" })).toHaveCount(0);
    await dialog.getByRole("button", { name: "Evaluasi slot" }).click();
    await expect(dialog.getByRole("status").filter({ hasText: "Slot diblokir atau belum terverifikasi" })).toBeVisible();
    await expect(dialog.getByText(/Kuota GKU: ruang dipakai program studi lain/)).toBeVisible();
    await expect(dialog.getByRole("button", { name: "Pilih slot ini" })).toHaveCount(0);
  }
  await start.selectOption("785");
  await dialog.getByLabel("Ruangan").selectOption("GK1-102");
  await dialog.getByRole("button", { name: "Evaluasi slot" }).click();
  await expect(dialog.getByRole("status").filter({ hasText: "Valid untuk cakupan ini" })).toBeVisible();
  await dialog.getByRole("button", { name: "Pilih slot ini" }).click();
  await expectComparison(dialog);
  await expect(dialog.getByText(/1 pertemuan · 20 peserta/)).toBeVisible();
  await expect(dialog.getByText(/00\.00 WIB pada tanggal paling awal/)).toBeVisible();
  return dialog;
}

async function expectComparison(panel: Locator) {
  await expect(panel.getByText("Sebelum", { exact: true })).toBeVisible();
  await expect(panel.getByText("Sesudah", { exact: true })).toBeVisible();
  await expect(panel.getByText(oldTime)).toBeVisible();
  await expect(panel.getByText(newTime)).toBeVisible();
}

async function scenario(panel: Locator, label: string) {
  await panel.getByText("Skenario simulasi", { exact: true }).click();
  await panel.getByLabel("Skenario berikutnya").selectOption({ label });
}

async function submit(page: Page, dialog: Locator) {
  await dialog.getByRole("button", { name: "Kirim permintaan" }).click();
  await expect(dialog.getByRole("button", { name: "Kirim permintaan" })).toBeHidden();
  await expect(activeDialog(page).getByText(/Kunci sementara \(SOFT_LOCK\)/)).toBeVisible();
  await closePanel(page);
  await openTicket(page, "Permintaan");
  await expect(activeDialog(page).getByText(/Kunci sementara \(SOFT_LOCK\)/)).toBeVisible();
}

async function openTicket(page: Page, destination: string, history = false) {
  const dialog = activeDialog(page);
  const navLink = primaryNav(page).getByRole("link", { name: destination, exact: true });
  if (await navLink.getAttribute("aria-current") !== "page") await navLink.click();
  if (history) await page.getByRole("group", { name: "Jenis antrean" }).getByRole("button", { name: "Riwayat" }).click();
  await page.getByRole("main").getByRole("button", { name: /Struktur Data.*OR-001/ }).click();
  await expect(dialog.getByText(/OR-001 · Revisi tiket/)).toBeVisible();
  return dialog;
}

test("V06–09 approve once: pending keeps schedule; only enrolled student receives effective change", async ({ page }, info) => {
  await page.goto("/demo");
  await enter(page, "BAAK");
  await expect(page.getByRole("main")).toContainText("Ganjil 2026/2027");
  await expect(page.getByRole("main")).toContainText(/Terpublikasi/);
  await chooseNav(page, "Data Akademik");
  await expect(page.getByRole("main")).toContainText("GKU-203");
  await expect(classButton(await agenda(page, "Penjadwalan"))).toHaveAccessibleName(oldTime);
  await signOut(page);

  const preview = await draft(page, true);
  await candidate(page, info, "dosen-review");
  await submit(page, preview);
  await expect(activeDialog(page).getByText(/WAITING_KAPRODI_APPROVAL/)).toBeAttached();
  await candidate(page, info, "waiting-soft-lock");
  await closePanel(page);
  await expect(classButton(await agenda(page))).toHaveAccessibleName(oldTime);
  await signOut(page);

  await enter(page, "Kaprodi");
  const ticket = await openTicket(page, "Review");
  await expectComparison(ticket);
  await expect(ticket.getByText("Validasi ulang: valid")).toBeVisible();
  await candidate(page, info, "kaprodi-validation");
  await ticket.getByRole("button", { name: "Setujui", exact: true }).click();
  await ticket.getByRole("button", { name: "Konfirmasi setujui" }).click();
  await expect(ticket.getByText(/Disetujui/)).toBeVisible();
  await closePanel(page);
  const approved = await openTicket(page, "Review", true);
  await expect(approved.getByText(/Disetujui/)).toBeVisible();
  await expect(approved.getByText(/SOFT_LOCK/)).toHaveCount(0);
  await closePanel(page);
  await signOut(page);

  await enter(page, "Mahasiswa");
  const schedule = await agenda(page);
  const effective = classButton(schedule);
  await expect(effective).toHaveAccessibleName(newTime);
  await expect(effective).toHaveAccessibleName(/Berubah/);
  await expect(schedule.getByRole("button", { name: /Jaringan Komputer|Interaksi Manusia/ })).toHaveCount(0);
  await effective.click();
  await activeDialog(page).getByRole("button", { name: "Lihat riwayat perubahan" }).click();
  await expectComparison(activeDialog(page));
  await candidate(page, info, "student-effective-change");
  await closePanel(page);
  await page.getByRole("button", { name: /Notifikasi/i }).click();
  await expect(activeDialog(page)).toContainText("Jadwal diperbarui");
  await closePanel(page);
  await signOut(page);

  await enter(page, "Kontrol");
  const control = await agenda(page);
  await expect(control.getByRole("button", { name: /Jaringan Komputer/ })).toBeVisible();
  await expect(classButton(control)).toHaveCount(0);
  await page.getByRole("button", { name: /Notifikasi/i }).click();
  await expect(activeDialog(page)).not.toContainText("Jadwal diperbarui");
  await closePanel(page);
  await signOut(page);

  await enter(page, "BAAK");
  await expect(classButton(await agenda(page, "Penjadwalan"))).toHaveAccessibleName(newTime);
  await signOut(page);
  page.once("dialog", dialog => dialog.accept());
  await page.getByRole("button", { name: "Atur ulang demo" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Data demo dikembalikan ke kondisi awal" })).toBeVisible();
  await enter(page, "Mahasiswa");
  await expect(classButton(await agenda(page))).toHaveAccessibleName(oldTime);
});

test("V08/V11 stale submission retains preview; rejection requires reason and releases lock", async ({ page }, info) => {
  await page.goto("/demo");
  const preview = await draft(page);
  await scenario(preview, "Revisi usang");
  const send = preview.getByRole("button", { name: "Kirim permintaan" });
  await send.click();
  await expect(preview.getByRole("alert")).toContainText(/versi|revisi|berubah|usang/i);
  await expect(send).toBeDisabled();
  await expectComparison(preview);
  await candidate(page, info, "stale-preview");
  await preview.getByRole("button", { name: "Evaluasi ulang" }).click();
  await submit(page, preview);
  await closePanel(page);
  await signOut(page);

  await enter(page, "Kaprodi");
  const ticket = await openTicket(page, "Review");
  await ticket.getByRole("button", { name: "Tolak", exact: true }).click();
  const reasonField = ticket.getByLabel("Alasan penolakan (wajib)");
  const reject = ticket.getByRole("button", { name: "Konfirmasi tolak" });
  await expect(reject).toBeDisabled();
  await reasonField.fill("  ");
  await expect(reject).toBeDisabled();
  const reason = "Pertahankan waktu terpublikasi untuk sesi klinik kelas.";
  await reasonField.fill(reason);
  await reject.click();
  await expect(ticket.getByText(/Ditolak Kaprodi/)).toBeVisible();
  await closePanel(page);
  const rejected = await openTicket(page, "Review", true);
  await expect(rejected.getByText(`Catatan: ${reason}`)).toBeVisible();
  await expect(rejected.getByText(/SOFT_LOCK/)).toHaveCount(0);
  await candidate(page, info, "rejected-lock-released");
  await closePanel(page);
  await signOut(page);

  await enter(page, "Mahasiswa");
  await expect(classButton(await agenda(page))).toHaveAccessibleName(oldTime);
  await page.getByRole("button", { name: /Notifikasi/i }).click();
  await expect(activeDialog(page)).not.toContainText("Jadwal diperbarui");
});

test("V11 uncertain submit cannot be replayed; reconciliation finds one ticket", async ({ page }, info) => {
  await page.goto("/demo");
  const preview = await draft(page);
  await scenario(preview, "Respons tidak pasti");
  const send = preview.getByRole("button", { name: "Kirim permintaan" });
  await send.click();
  await expect(preview.getByRole("alert")).toContainText("Hasil belum pasti");
  await expect(send).toBeDisabled();
  await expectComparison(preview);
  await candidate(page, info, "uncertain-no-replay");
  await preview.getByRole("button", { name: "Tutup panel" }).click();
  await page.getByRole("button", { name: "Buang dan lanjutkan" }).click();
  await expect(activeDialog(page)).toBeHidden();
  await page.reload();
  const reconcile = page.getByRole("main").getByRole("button", { name: "Periksa hasil operasi" });
  await expect(reconcile).toBeVisible();
  await reconcile.click();
  await expect(reconcile).toBeHidden();
  await openTicket(page, "Permintaan");
  await closePanel(page);
  await expect(page.getByRole("main").getByRole("button", { name: /Struktur Data/ })).toHaveCount(1);
});

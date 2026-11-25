// @test:FR-SCHED-02
import { afterAll, beforeEach, describe, expect, it } from "bun:test";
import { mkdir, rm } from "node:fs/promises";
import { join } from "node:path";
import * as XLSX from "xlsx";
import { db } from "../../src/db/index.ts";
import { krsEntries } from "../../src/db/schema/krs.ts";
import { courses, lecturers, rooms, students } from "../../src/db/schema/master.ts";
import { importBatchAtomic } from "../../src/services/import.service.ts";

const TMP_DIR = join("/tmp/opencode", `orbit-import-test-${crypto.randomUUID()}`);

const TABLES = [krsEntries, courses, lecturers, rooms, students];

async function truncateAll() {
  await db.execute("SET FOREIGN_KEY_CHECKS = 0");
  for (const table of TABLES) {
    await db.delete(table);
  }
  await db.execute("SET FOREIGN_KEY_CHECKS = 1");
}

function buildWorkbook(sheets: Record<string, unknown[][]>): string {
  const workbook = XLSX.utils.book_new();
  for (const [name, rows] of Object.entries(sheets)) {
    XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet(rows), name);
  }
  const filePath = join(TMP_DIR, `${crypto.randomUUID()}.xlsx`);
  XLSX.writeFile(workbook, filePath);
  return filePath;
}

const validSheets: Record<string, unknown[][]> = {
  Ruangan: [
    ["kode_ruang", "nama_ruang", "kapasitas", "tipe_ruang", "kategori"],
    ["R101", "Ruang Teori 1", 60, "TEORI", "PRODI"],
    ["LAB1", "Lab Komputer", 40, "LAB", "PRODI"],
  ],
  Dosen: [
    ["nip", "nama_dosen", "email"],
    ["1990001", "Dosen Satu", "dosen.satu@univ.ac.id"],
  ],
  Matakuliah_Kelas: [
    ["kode_mk", "nama_mk", "sks", "tipe_mk", "semester_mk", "nama_kelas", "nip_dosen"],
    ["IF101", "Pemrograman Web", 3, "TEORI", 4, "RA", "1990001"],
  ],
  KRS_Mahasiswa: [
    ["nim", "nama_mhs", "semester_mhs", "kode_mk", "nama_kelas", "mengulang"],
    ["22060001", "Mahasiswa Satu", 4, "IF101", "RA", false],
    ["22060002", "Mahasiswa Dua", 4, "IF101", "RA", false],
  ],
};

describe("importBatchAtomic (FR-SCHED-02)", () => {
  beforeEach(async () => {
    await mkdir(TMP_DIR, { recursive: true });
    await truncateAll();
  });

  afterAll(async () => {
    await truncateAll();
    await rm(TMP_DIR, { recursive: true, force: true });
  });

  it("imports valid batch atomically: all rows inserted in one transaction", async () => {
    const filePath = buildWorkbook(validSheets);
    const result = await importBatchAtomic(filePath);

    expect(result.ok).toBe(true);
    if (!result.ok) {
      throw new Error(JSON.stringify(result.errors));
    }
    expect(result.inserted).toBe(8); // 2 ruangan + 1 dosen + 1 mk + 2 mhs + 2 krs

    expect((await db.select().from(rooms)).length).toBe(2);
    expect((await db.select().from(lecturers)).length).toBe(1);
    expect((await db.select().from(courses)).length).toBe(1);
    expect((await db.select().from(students)).length).toBe(2);
    expect((await db.select().from(krsEntries)).length).toBe(2);
  });

  it("rejects bad FK (nip_dosen): ROLLBACK 100%, 0 rows saved", async () => {
    const badSheets = JSON.parse(JSON.stringify(validSheets));
    badSheets.Matakuliah_Kelas[1][6] = "999999"; // nip_dosen tidak ada di sheet Dosen

    const filePath = buildWorkbook(badSheets);
    const result = await importBatchAtomic(filePath);

    expect(result.ok).toBe(false);
    if (result.ok) {
      throw new Error("expected failure");
    }
    expect(result.errors.length).toBeGreaterThan(0);
    expect(result.errors[0]).toMatchObject({
      sheet: "Matakuliah_Kelas",
      row: 2,
      column: "nip_dosen",
    });

    // 0 rows tersimpa
    expect((await db.select().from(rooms)).length).toBe(0);
    expect((await db.select().from(lecturers)).length).toBe(0);
    expect((await db.select().from(courses)).length).toBe(0);
    expect((await db.select().from(students)).length).toBe(0);
    expect((await db.select().from(krsEntries)).length).toBe(0);
  });
});

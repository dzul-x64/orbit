// @impl:FR-SCHED-02
import { readFile } from "node:fs/promises";
import { FormatRegistry } from "@sinclair/typebox";
import { Value } from "@sinclair/typebox/value";
import * as XLSX from "xlsx";
import {
  type Dosen,
  type KrsMahasiswa,
  type MatakuliahKelas,
  type Ruangan,
  SheetSchemas,
} from "../domain/parser/sheet-schema.ts";

const SHEET_SCHEMAS = SheetSchemas;

import { db } from "../db/index.ts";
import { krsEntries } from "../db/schema/krs.ts";
import { courses, lecturers, rooms, students } from "../db/schema/master.ts";

// TypeBox doesn't bundle a format checker; register email once.
if (!FormatRegistry.Has("email")) {
  FormatRegistry.Set(
    "email",
    (value: unknown) => typeof value === "string" && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value),
  );
}

export type ImportError = {
  sheet: string;
  row: number;
  column: string;
  message: string;
};

export type ImportResult = { ok: true; inserted: number } | { ok: false; errors: ImportError[] };

const REQUIRED_SHEETS = ["Ruangan", "Dosen", "Matakuliah_Kelas", "KRS_Mahasiswa"] as const;

type SheetName = (typeof REQUIRED_SHEETS)[number];

// Headers that don't directly match schema keys (after normalization).
const HEADER_ALIASES: Record<SheetName, Record<string, string>> = {
  Ruangan: {
    nama: "nama_ruang",
    tipe: "tipe_ruang",
  },
  Dosen: {
    "nip/nidn": "nip",
    nip_nidn: "nip",
    "nama lengkap": "nama_dosen",
    nama_lengkap: "nama_dosen",
    nama: "nama_dosen",
  },
  Matakuliah_Kelas: {
    tipe: "tipe_mk",
    semester: "semester_mk",
    "nip dosen pengampu": "nip_dosen",
    nip_dosen_pengampu: "nip_dosen",
  },
  KRS_Mahasiswa: {
    "nama mahasiswa": "nama_mhs",
    nama_mahasiswa: "nama_mhs",
    semester: "semester_mhs",
    "status mengulang": "mengulang",
    status_mengulang: "mengulang",
  },
};

function normalizeHeader(value: unknown): string {
  return String(value ?? "")
    .trim()
    .toLowerCase()
    .replace(/[\s/]+/g, "_")
    .replace(/[^a-z0-9_]/g, "");
}

function coerceRow(sheet: SheetName, obj: Record<string, unknown>): void {
  if (sheet !== "KRS_Mahasiswa") {
    return;
  }
  const value = obj.mengulang;
  if (typeof value !== "string") {
    return;
  }
  const normalized = value.trim().toUpperCase();
  if (normalized === "TRUE" || normalized === "1") {
    obj.mengulang = true;
    return;
  }
  if (normalized === "FALSE" || normalized === "0") {
    obj.mengulang = false;
  }
}

type ValidatedRow = { obj: Record<string, unknown>; row: number };

type SheetData = {
  rows: ValidatedRow[];
  keyToHeader: Record<string, string>;
};

function sheetKey(kode_mk: unknown, nama_kelas: unknown): string {
  return `${String(kode_mk)}|${String(nama_kelas)}`;
}

export async function importBatchAtomic(filePath: string): Promise<ImportResult> {
  let workbook: XLSX.WorkBook;
  try {
    workbook = XLSX.read(await readFile(filePath), { type: "buffer", cellDates: true });
  } catch (error) {
    return {
      ok: false,
      errors: [
        {
          sheet: "-",
          row: 0,
          column: "-",
          message: `Failed to read spreadsheet file: ${
            error instanceof Error ? error.message : String(error)
          }`,
        },
      ],
    };
  }

  const missingSheets = REQUIRED_SHEETS.filter((name) => !(name in workbook.Sheets));
  if (missingSheets.length > 0) {
    return {
      ok: false,
      errors: missingSheets.map((name) => ({
        sheet: name,
        row: 0,
        column: "-",
        message: `Sheet "${name}" not found in file.`,
      })),
    };
  }

  const sheetsData = new Map<SheetName, SheetData>();

  for (const sheet of REQUIRED_SHEETS) {
    const worksheet = workbook.Sheets[sheet]!;
    const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(worksheet);
    const aliases = HEADER_ALIASES[sheet];
    const keyToHeader: Record<string, string> = {};
    const validated: ValidatedRow[] = [];
    let dataRow = 0;

    for (const rawRow of rawRows) {
      const values = Object.values(rawRow);
      if (values.every((v) => v === undefined || v === null || v === "")) {
        continue;
      }
      dataRow++;

      const obj: Record<string, unknown> = {};
      for (const [rawHeader, value] of Object.entries(rawRow)) {
        const schemaKey = aliases[normalizeHeader(rawHeader)] ?? normalizeHeader(rawHeader);
        keyToHeader[schemaKey] = String(rawHeader);
        obj[schemaKey] = value;
      }
      coerceRow(sheet, obj);
      validated.push({ obj, row: dataRow + 1 }); // header = row 1
    }

    sheetsData.set(sheet, { rows: validated, keyToHeader });
  }

  const allErrors: ImportError[] = [];

  for (const [sheet, { rows, keyToHeader }] of sheetsData) {
    const schema = SHEET_SCHEMAS[sheet];
    for (const { obj, row } of rows) {
      const typeboxErrors = Value.Errors(schema, obj);
      for (const error of typeboxErrors) {
        const path = error.path;
        const column = path.length > 0 ? (keyToHeader[String(path[0])] ?? String(path[0])) : "-";
        allErrors.push({ sheet, row, column, message: error.message });
      }
    }
  }

  const seenRoom = new Set<string>();
  const seenNip = new Set<string>();
  const seenEmail = new Set<string>();
  const seenCourse = new Set<string>();
  const seenNim = new Set<string>();
  const seenKrs = new Set<string>();

  for (const { obj, row } of sheetsData.get("Ruangan")!.rows) {
    const kode = String(obj.kode_ruang ?? "");
    if (seenRoom.has(kode)) {
      allErrors.push({
        sheet: "Ruangan",
        row,
        column: "kode_ruang",
        message: `duplicate kode_ruang: ${kode}`,
      });
    }
    seenRoom.add(kode);
  }

  for (const { obj, row } of sheetsData.get("Dosen")!.rows) {
    const nip = String(obj.nip ?? "");
    const email = String(obj.email ?? "");
    if (seenNip.has(nip)) {
      allErrors.push({ sheet: "Dosen", row, column: "nip", message: `duplicate nip: ${nip}` });
    }
    seenNip.add(nip);
    if (seenEmail.has(email)) {
      allErrors.push({
        sheet: "Dosen",
        row,
        column: "email",
        message: `duplicate email: ${email}`,
      });
    }
    seenEmail.add(email);
  }

  for (const { obj, row } of sheetsData.get("Matakuliah_Kelas")!.rows) {
    const key = sheetKey(obj.kode_mk, obj.nama_kelas);
    if (seenCourse.has(key)) {
      allErrors.push({
        sheet: "Matakuliah_Kelas",
        row,
        column: "kode_mk",
        message: `duplicate kode_mk + nama_kelas: ${key}`,
      });
    }
    seenCourse.add(key);
  }

  for (const { obj, row } of sheetsData.get("KRS_Mahasiswa")!.rows) {
    const nim = String(obj.nim ?? "");
    if (seenNim.has(nim)) {
      allErrors.push({
        sheet: "KRS_Mahasiswa",
        row,
        column: "nim",
        message: `duplicate nim: ${nim}`,
      });
    }
    seenNim.add(nim);
    const krsKey = `${nim}|${sheetKey(obj.kode_mk, obj.nama_kelas)}`;
    if (seenKrs.has(krsKey)) {
      allErrors.push({
        sheet: "KRS_Mahasiswa",
        row,
        column: "nim",
        message: `Duplicate KRS for nim ${nim} class ${sheetKey(obj.kode_mk, obj.nama_kelas)}`,
      });
    }
    seenKrs.add(krsKey);
  }

  const nipSet = new Set(sheetsData.get("Dosen")!.rows.map(({ obj }) => String(obj.nip)));
  for (const { obj, row } of sheetsData.get("Matakuliah_Kelas")!.rows) {
    if (!nipSet.has(String(obj.nip_dosen ?? ""))) {
      allErrors.push({
        sheet: "Matakuliah_Kelas",
        row,
        column: "nip_dosen",
        message: `nip_dosen not registered in Dosen sheet: ${obj.nip_dosen}`,
      });
    }
  }

  const courseSet = new Set<string>();
  const courseType = new Map<string, string>();
  for (const { obj } of sheetsData.get("Matakuliah_Kelas")!.rows) {
    const key = sheetKey(obj.kode_mk, obj.nama_kelas);
    courseSet.add(key);
    courseType.set(key, String(obj.tipe_mk));
  }
  for (const { obj, row } of sheetsData.get("KRS_Mahasiswa")!.rows) {
    if (!courseSet.has(sheetKey(obj.kode_mk, obj.nama_kelas))) {
      allErrors.push({
        sheet: "KRS_Mahasiswa",
        row,
        column: "kode_mk",
        message: `kode_mk + nama_kelas not found in Matakuliah_Kelas sheet`,
      });
    }
  }

  const maxCapacityByType = new Map<string, number>();
  for (const { obj } of sheetsData.get("Ruangan")!.rows) {
    const tipe = String(obj.tipe_ruang);
    const kapasitas = Number(obj.kapasitas);
    const current = maxCapacityByType.get(tipe) ?? 0;
    if (kapasitas > current) {
      maxCapacityByType.set(tipe, kapasitas);
    }
  }

  const krsByCourse = new Map<string, ValidatedRow[]>();
  for (const { obj, row } of sheetsData.get("KRS_Mahasiswa")!.rows) {
    const key = sheetKey(obj.kode_mk, obj.nama_kelas);
    const bucket = krsByCourse.get(key) ?? [];
    bucket.push({ obj, row });
    if (!krsByCourse.has(key)) {
      krsByCourse.set(key, bucket);
    }
  }
  for (const [key, bucket] of krsByCourse) {
    const tipe = courseType.get(key);
    const maxCap = tipe === undefined ? 0 : (maxCapacityByType.get(tipe) ?? 0);
    if (bucket.length > maxCap) {
      allErrors.push({
        sheet: "KRS_Mahasiswa",
        row: bucket[0]!.row,
        column: "kode_mk",
        message: `Class ${key} exceeds largest room capacity of type ${tipe ?? "-"}: ${bucket.length} students > capacity ${maxCap}`,
      });
    }
  }

  if (allErrors.length > 0) {
    return { ok: false, errors: allErrors };
  }

  let inserted = 0;
  try {
    inserted = await db.transaction(async (tx) => {
      const roomRows = sheetsData.get("Ruangan")!.rows.map(({ obj }) => obj as Ruangan);
      const lecturerRows = sheetsData.get("Dosen")!.rows.map(({ obj }) => obj as Dosen);
      const courseRows = sheetsData
        .get("Matakuliah_Kelas")!
        .rows.map(({ obj }) => obj as MatakuliahKelas);
      const studentRows = sheetsData
        .get("KRS_Mahasiswa")!
        .rows.map(({ obj }) => obj as KrsMahasiswa);
      const krsRows = sheetsData.get("KRS_Mahasiswa")!.rows.map(({ obj }) => ({
        nim: String(obj.nim),
        kode_mk: String(obj.kode_mk),
        nama_kelas: String(obj.nama_kelas),
        mengulang: Number(obj.mengulang),
      }));

      if (roomRows.length > 0) {
        await tx.insert(rooms).values(roomRows);
      }
      if (lecturerRows.length > 0) {
        await tx.insert(lecturers).values(lecturerRows);
      }
      if (courseRows.length > 0) {
        await tx.insert(courses).values(courseRows);
      }
      if (studentRows.length > 0) {
        await tx.insert(students).values(studentRows);
      }
      if (krsRows.length > 0) {
        await tx.insert(krsEntries).values(krsRows);
      }

      return (
        roomRows.length +
        lecturerRows.length +
        courseRows.length +
        studentRows.length +
        krsRows.length
      );
    });
  } catch (error) {
    return {
      ok: false,
      errors: [
        {
          sheet: "-",
          row: 0,
          column: "-",
          message: error instanceof Error ? error.message : String(error),
        },
      ],
    };
  }

  return { ok: true, inserted };
}

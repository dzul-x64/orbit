import { describe, expect, it } from "bun:test";
import { FormatRegistry } from "@sinclair/typebox";
import { Value } from "@sinclair/typebox/value";
import {
  DosenSchema,
  KrsMahasiswaSchema,
  MatakuliahKelasSchema,
  RuanganSchema,
} from "../../src/domain/parser/sheet-schema";

// Register email format once (TypeBox does not bundle format checkers).
if (!FormatRegistry.Has("email")) {
  FormatRegistry.Set(
    "email",
    (value: unknown) => typeof value === "string" && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value),
  );
}

const validRuangan = {
  kode_ruang: "A101",
  nama_ruang: "Ruang Kuliah 1",
  kapasitas: 40,
  tipe_ruang: "TEORI",
  kategori: "PRODI",
} as const;

describe("RuanganSchema", () => {
  it("accepts valid ruangan", () => {
    expect(Value.Check(RuanganSchema, validRuangan)).toBe(true);
  });

  it("rejects kapasitas below minimum", () => {
    expect(Value.Check(RuanganSchema, { ...validRuangan, kapasitas: 5 })).toBe(false);
  });

  it("rejects invalid tipe_ruang", () => {
    expect(
      Value.Check(RuanganSchema, {
        ...validRuangan,
        tipe_ruang: "WORKSHOP",
      }),
    ).toBe(false);
  });
});

const validDosen = {
  nip: "1975031201",
  nama_dosen: "Dr. Budi Santoso",
  email: "budi@univ.ac.id",
} as const;

describe("DosenSchema", () => {
  it("accepts valid dosen", () => {
    expect(Value.Check(DosenSchema, validDosen)).toBe(true);
  });

  it("rejects nip too short", () => {
    expect(Value.Check(DosenSchema, { ...validDosen, nip: "1234" })).toBe(false);
  });

  it("rejects missing email", () => {
    expect(
      Value.Check(DosenSchema, { nip: validDosen.nip, nama_dosen: validDosen.nama_dosen }),
    ).toBe(false);
  });
});

const validMatakuliahKelas = {
  kode_mk: "IF101",
  nama_mk: "Pemrograman Web",
  sks: 3,
  tipe_mk: "TEORI",
  semester_mk: 4,
  nama_kelas: "A",
  nip_dosen: "1975031201",
} as const;

describe("MatakuliahKelasSchema", () => {
  it("accepts valid matakuliah_kelas", () => {
    expect(Value.Check(MatakuliahKelasSchema, validMatakuliahKelas)).toBe(true);
  });

  it("rejects sks out of range", () => {
    expect(Value.Check(MatakuliahKelasSchema, { ...validMatakuliahKelas, sks: 7 })).toBe(false);
  });
});

const validKrsMahasiswa = {
  nim: "2206012345",
  nama_mhs: "Siti Aminah",
  semester_mhs: 5,
  kode_mk: "IF101",
  nama_kelas: "A",
  mengulang: false,
} as const;

describe("KrsMahasiswaSchema", () => {
  it("accepts valid krs_mahasiswa", () => {
    expect(Value.Check(KrsMahasiswaSchema, validKrsMahasiswa)).toBe(true);
  });

  it("rejects nim with non-digit characters", () => {
    expect(Value.Check(KrsMahasiswaSchema, { ...validKrsMahasiswa, nim: "2206ABC45" })).toBe(false);
  });

  it("rejects semester out of range", () => {
    expect(
      Value.Check(KrsMahasiswaSchema, {
        ...validKrsMahasiswa,
        semester_mhs: 15,
      }),
    ).toBe(false);
  });
});

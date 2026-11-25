import { type Static, Type } from "@sinclair/typebox";

// PRD §7 — Spreadsheet import schemas (4 sheets).
//
// Note: uniqueness (kode_ruang, nip, nim, kode_mk+nama_kelas) is enforced at
// the import/DB layer and is not representable in a single-row TypeBox schema.

const TipeRuang = Type.Union([Type.Literal("TEORI"), Type.Literal("LAB")]);
const KategoriRuang = Type.Union([Type.Literal("PRODI"), Type.Literal("GKU")]);
const TipeMk = Type.Union([Type.Literal("TEORI"), Type.Literal("LAB")]);

export const RuanganSchema = Type.Object({
  kode_ruang: Type.String({ minLength: 3, maxLength: 20 }),
  nama_ruang: Type.String({ maxLength: 100 }),
  kapasitas: Type.Integer({ minimum: 10, maximum: 500 }),
  tipe_ruang: TipeRuang,
  kategori: KategoriRuang,
});

export const DosenSchema = Type.Object({
  nip: Type.String({ minLength: 5, maxLength: 30 }),
  nama_dosen: Type.String({ maxLength: 120 }),
  email: Type.String({ format: "email" }),
});

export const MatakuliahKelasSchema = Type.Object({
  kode_mk: Type.String({ minLength: 4, maxLength: 15 }),
  nama_mk: Type.String({ maxLength: 120 }),
  sks: Type.Integer({ minimum: 1, maximum: 6 }),
  tipe_mk: TipeMk,
  semester_mk: Type.Integer({ minimum: 1, maximum: 8 }),
  nama_kelas: Type.String(),
  nip_dosen: Type.String({ minLength: 5, maxLength: 30 }),
});

export const KrsMahasiswaSchema = Type.Object({
  nim: Type.String({ pattern: "^\\d{8,15}$", minLength: 8, maxLength: 15 }),
  nama_mhs: Type.String({ maxLength: 120 }),
  semester_mhs: Type.Integer({ minimum: 1, maximum: 14 }),
  kode_mk: Type.String({ minLength: 4, maxLength: 15 }),
  nama_kelas: Type.String(),
  mengulang: Type.Boolean(),
});

export type Ruangan = Static<typeof RuanganSchema>;
export type Dosen = Static<typeof DosenSchema>;
export type MatakuliahKelas = Static<typeof MatakuliahKelasSchema>;
export type KrsMahasiswa = Static<typeof KrsMahasiswaSchema>;

export const SheetSchemas = {
  Ruangan: RuanganSchema,
  Dosen: DosenSchema,
  Matakuliah_Kelas: MatakuliahKelasSchema,
  KRS_Mahasiswa: KrsMahasiswaSchema,
} as const;

// @impl:FR-SCHED-01
import { int, mysqlTable, primaryKey, varchar } from "drizzle-orm/mysql-core";

export const rooms = mysqlTable(
  "rooms",
  {
    kode_ruang: varchar("kode_ruang", { length: 20 }),
    nama_ruang: varchar("nama_ruang", { length: 100 }),
    kapasitas: int("kapasitas"),
    tipe_ruang: varchar("tipe_ruang", { length: 10 }), // TEORI | LAB
    kategori: varchar("kategori", { length: 10 }), // PRODI | GKU
  },
  (t) => ({
    pk: primaryKey(t.kode_ruang),
  }),
);

export const lecturers = mysqlTable(
  "lecturers",
  {
    nip: varchar("nip", { length: 30 }),
    nama_dosen: varchar("nama_dosen", { length: 120 }),
    email: varchar("email", { length: 255 }).unique(),
  },
  (t) => ({
    pk: primaryKey(t.nip),
  }),
);

export const courses = mysqlTable(
  "courses",
  {
    kode_mk: varchar("kode_mk", { length: 15 }),
    nama_mk: varchar("nama_mk", { length: 120 }),
    sks: int("sks"),
    tipe_mk: varchar("tipe_mk", { length: 10 }),
    semester_mk: int("semester_mk"),
    nama_kelas: varchar("nama_kelas", { length: 20 }),
    nip_dosen: varchar("nip_dosen", { length: 30 }).references(() => lecturers.nip, {
      onDelete: "restrict",
    }),
  },
  (t) => ({
    pk: primaryKey(t.kode_mk, t.nama_kelas),
  }),
);

export const students = mysqlTable(
  "students",
  {
    nim: varchar("nim", { length: 15 }),
    nama_mhs: varchar("nama_mhs", { length: 120 }),
    semester_mhs: int("semester_mhs"),
  },
  (t) => ({
    pk: primaryKey(t.nim),
  }),
);

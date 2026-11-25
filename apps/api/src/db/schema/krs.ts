import { foreignKey, int, mysqlTable, timestamp, varchar } from "drizzle-orm/mysql-core";
import { courses, students } from "./master.ts";

// 6. KRS Mahasiswa (many-to-many: NIM mahasiswa ↔ kelas mata kuliah)
// Tabel ini tidak ada di T1.4; ditambahkan di T1.9 agar impor KRS_Mahasiswa
// dapat dipertahankan untuk solver (occupancy per NIM).
export const krsEntries = mysqlTable(
  "krs_entries",
  {
    id: varchar("id", { length: 36 })
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    nim: varchar("nim", { length: 15 })
      .notNull()
      .references(() => students.nim, { onDelete: "restrict" }),
    kode_mk: varchar("kode_mk", { length: 15 }).notNull(),
    nama_kelas: varchar("nama_kelas", { length: 20 }).notNull(),
    mengulang: int("mengulang").notNull().default(0), // 1 = true, 0 = false
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => ({
    courseFk: foreignKey({
      columns: [t.kode_mk, t.nama_kelas],
      foreignColumns: [courses.kode_mk, courses.nama_kelas],
    }).onDelete("restrict"),
  }),
);

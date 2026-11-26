import { foreignKey, int, mysqlTable, timestamp, varchar } from "drizzle-orm/mysql-core";
import { courses, students } from "./master.ts";

// 6. Student KRS (many-to-many: student NIM ↔ course class)
// This table is not in T1.4; added in T1.9 so KRS_Mahasiswa import can be
// retained for the solver (occupancy per NIM).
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

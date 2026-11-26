import { int, mysqlTable, timestamp, varchar } from "drizzle-orm/mysql-core";

// 1. Master class schedule
export const masterSchedules = mysqlTable("master_schedules", {
  id: varchar("id", { length: 36 })
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  academicYear: varchar("academic_year", { length: 9 }).notNull(), // e.g. "2026/2027"
  semester: varchar("semester", { length: 6 }).notNull(), // "GANJIL" | "GENAP"
  status: varchar("status", { length: 20 }).notNull().default("DRAFT"), // DRAFT, REVIEW_KAPRODI, PUBLISHED
  randomSeed: int("random_seed").notNull(),
  version: int("version").notNull().default(1), // Optimistic Lock
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// 2. Class session slot allocation
export const scheduleSlots = mysqlTable("schedule_slots", {
  id: varchar("id", { length: 36 })
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  scheduleId: varchar("schedule_id", { length: 36 })
    .notNull()
    .references(() => masterSchedules.id, { onDelete: "restrict" }),
  sessionId: varchar("session_id", { length: 36 }).notNull(),
  roomId: varchar("room_id", { length: 36 }).notNull(),
  dayOfWeek: int("day_of_week").notNull(), // 0 = Monday, ..., 4 = Friday
  startMinute: int("start_minute").notNull(), // Menit dari 07.00
  durationMinutes: int("duration_minutes").notNull(),
  version: int("version").notNull().default(1),
});

// @impl:FR-SCHED-01
import { int, mysqlTable, text, timestamp, unique, varchar } from "drizzle-orm/mysql-core";
import { users } from "./auth.ts";
import { lecturers } from "./master.ts";

export const lecturerPreferences = mysqlTable(
  "lecturer_preferences",
  {
    id: varchar("id", { length: 36 })
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    nip: varchar("nip", { length: 30 })
      .notNull()
      .references(() => lecturers.nip, { onDelete: "restrict" }),
    unavailableMask: text("unavailable_mask").notNull().default("0"),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (t) => ({
    uniqNip: unique("lecturer_preferences_nip_unique").on(t.nip),
  }),
);

export const userPreferences = mysqlTable("user_preferences", {
  userId: varchar("user_id", { length: 36 })
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  calendarMode: varchar("calendar_mode", { length: 20 }),
  density: varchar("density", { length: 20 }).notNull().default("comfortable"),
  motion: int("motion").notNull().default(1),
  ambience: int("ambience").notNull().default(1),
  version: int("version").notNull().default(0),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

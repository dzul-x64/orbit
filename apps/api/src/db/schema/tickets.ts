import { int, mysqlTable, timestamp, varchar } from "drizzle-orm/mysql-core";
import { scheduleSlots } from "./schedules";

// 3. Tiket Dynamic Reschedule
export const rescheduleTickets = mysqlTable("reschedule_tickets", {
  id: varchar("id", { length: 36 })
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  slotId: varchar("slot_id", { length: 36 })
    .notNull()
    .references(() => scheduleSlots.id, { onDelete: "restrict" }),
  lecturerId: varchar("lecturer_id", { length: 36 }).notNull(),
  type: varchar("type", { length: 15 }).notNull(), // "INCIDENTAL" | "PERMANENT"
  targetRoomId: varchar("target_room_id", { length: 36 }).notNull(),
  targetDate: timestamp("target_date").notNull(),
  targetStartMinute: int("target_start_minute").notNull(),
  status: varchar("status", { length: 25 }).notNull().default("WAITING_KAPRODI_APPROVAL"),
  version: int("version").notNull().default(1),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// 4. Schedule swap ticket
export const swapTickets = mysqlTable("swap_tickets", {
  id: varchar("id", { length: 36 })
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  slotAId: varchar("slot_a_id", { length: 36 })
    .notNull()
    .references(() => scheduleSlots.id, { onDelete: "restrict" }),
  slotBId: varchar("slot_b_id", { length: 36 })
    .notNull()
    .references(() => scheduleSlots.id, { onDelete: "restrict" }),
  lecturerAId: varchar("lecturer_a_id", { length: 36 }).notNull(),
  lecturerBId: varchar("lecturer_b_id", { length: 36 }).notNull(),
  type: varchar("type", { length: 15 }).notNull(),
  targetDate: timestamp("target_date").notNull(),
  status: varchar("status", { length: 25 }).notNull().default("WAITING_PEER_CONSENT"),
  version: int("version").notNull().default(1),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

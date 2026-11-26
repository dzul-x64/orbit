import { int, mysqlTable, timestamp, uniqueIndex, varchar } from "drizzle-orm/mysql-core";

// Soft-lock overlay persisted in MariaDB (replaces in-memory SOFT_LOCK Map).
// A slot is considered locked while a row exists with expiresAt > now.
export const softLocks = mysqlTable(
  "soft_locks",
  {
    id: varchar("id", { length: 36 })
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    roomId: varchar("room_id", { length: 36 }).notNull(),
    dayOfWeek: int("day_of_week").notNull(), // 0 = Monday, ..., 4 = Friday
    startTick: int("start_tick").notNull(),
    ticketId: varchar("ticket_id", { length: 36 }), // nullable: lock created before ticket
    expiresAt: timestamp("expires_at").notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => ({
    roomDayStartUnique: uniqueIndex("soft_locks_room_day_start_unique").on(
      table.roomId,
      table.dayOfWeek,
      table.startTick,
    ),
  }),
);

import { int, json, mysqlTable, timestamp, varchar } from "drizzle-orm/mysql-core";

// Persistent SSE event log. Each published event gets an auto-increment id,
// allowing each stream to resume after the last id it observed. This makes
// broadcast work across multiple API instances sharing the same MariaDB.
export const sseEvents = mysqlTable("sse_events", {
  id: int("id").primaryKey().autoincrement(),
  event: varchar("event", { length: 64 }).notNull(),
  payload: json("payload").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

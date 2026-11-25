import { int, mysqlTable, text, timestamp, varchar } from "drizzle-orm/mysql-core";

// 4. Tabel Idempotensi (Anti Double-Submission)
export const idempotencyKeys = mysqlTable("idempotency_keys", {
  key: varchar("key", { length: 64 }).primaryKey(),
  requestHash: varchar("request_hash", { length: 64 }).notNull(),
  responseStatus: int("response_status").notNull(),
  responseBody: text("response_body").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

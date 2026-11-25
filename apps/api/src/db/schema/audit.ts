import { mysqlTable, text, timestamp, varchar } from "drizzle-orm/mysql-core";

// Audit log for emergency overrides and other ticket mutations.
export const auditLogs = mysqlTable("audit_logs", {
  id: varchar("id", { length: 36 })
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  ticketId: varchar("ticket_id", { length: 36 }).notNull(),
  ticketType: varchar("ticket_type", { length: 15 }).notNull(),
  action: varchar("action", { length: 50 }).notNull(),
  reason: text("reason").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

import { index, json, mysqlTable, timestamp, unique, varchar } from "drizzle-orm/mysql-core";
import { users } from "./auth.ts";

export const notifications = mysqlTable(
  "notifications",
  {
    id: varchar("id", { length: 36 })
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    recipientUserId: varchar("recipient_user_id", { length: 36 })
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    kind: varchar("kind", { length: 40 }).notNull(),
    resourceType: varchar("resource_type", { length: 40 }).notNull(),
    resourceId: varchar("resource_id", { length: 36 }).notNull(),
    eventId: varchar("event_id", { length: 64 }).notNull(),
    payload: json("payload").notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    readAt: timestamp("read_at"),
  },
  (t) => ({
    recipientEventUnique: unique("notifications_recipient_event_unique").on(
      t.recipientUserId,
      t.eventId,
    ),
    recipientCreatedIdx: index("notifications_recipient_created_idx").on(
      t.recipientUserId,
      t.createdAt,
    ),
  }),
);

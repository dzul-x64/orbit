import { int, mysqlTable, timestamp, varchar } from "drizzle-orm/mysql-core";

// 4. Users (credentials for auth MVP)
export const users = mysqlTable("users", {
  id: varchar("id", { length: 36 })
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  email: varchar("email", { length: 255 }).notNull().unique(),
  passwordHash: varchar("password_hash", { length: 255 }).notNull(),
  role: varchar("role", { length: 20 }).notNull().default("lecturer"),
  authVersion: int("auth_version").notNull().default(0),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// 5. Refresh Token (revocation & rotasi)
export const refreshTokens = mysqlTable("refresh_tokens", {
  id: varchar("id", { length: 36 })
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  userId: varchar("user_id", { length: 36 }).notNull(),
  tokenHash: varchar("token_hash", { length: 255 }).notNull(),
  expiresAt: timestamp("expires_at").notNull(),
  revokedAt: timestamp("revoked_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

import { drizzle } from "drizzle-orm/mysql2";
import { createPool } from "mysql2/promise";

const connectionUrl = process.env.DATABASE_URL ?? "mysql://orbit:orbit_dev@127.0.0.1:3306/orbit";

const url = new URL(connectionUrl);

export const pool = createPool({
  host: url.hostname,
  port: url.port ? Number(url.port) : 3306,
  user: url.username,
  password: url.password,
  database: url.pathname.replace(/^\//, ""),
  connectionLimit: 10,
  charset: "utf8mb4",
});

export const db = drizzle(pool);

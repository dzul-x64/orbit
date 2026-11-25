import { db, pool } from "./index.ts";

await db.execute("SELECT 1 AS connected");
console.log("connected");
await pool.end();

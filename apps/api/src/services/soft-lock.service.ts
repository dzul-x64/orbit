import { and, eq, sql } from "drizzle-orm";
import { db } from "../db/index.ts";
import { softLocks } from "../db/schema/locks.ts";

const DEFAULT_TTL_MS = 15 * 60 * 1000;

/**
 * Claim (or refresh) a soft lock on a room slot. Upsert on
 * (roomId, dayOfWeek, startTick) so re-locking the same slot is idempotent.
 * Expired rows (expiresAt <= now) are ignored by isLocked and are never
 * proactively cleaned up.
 */
export async function lockSlot(
  roomId: string,
  dayOfWeek: number,
  startTick: number,
  ticketId: string,
  ttlMs: number = DEFAULT_TTL_MS,
): Promise<void> {
  const expiresAt = new Date(Date.now() + ttlMs);
  await db
    .insert(softLocks)
    .values({ roomId, dayOfWeek, startTick, ticketId, expiresAt })
    .onDuplicateKeyUpdate({ set: { ticketId, expiresAt } });
}

export async function unlockSlot(
  roomId: string,
  dayOfWeek: number,
  startTick: number,
): Promise<void> {
  await db
    .delete(softLocks)
    .where(
      and(
        eq(softLocks.roomId, roomId),
        eq(softLocks.dayOfWeek, dayOfWeek),
        eq(softLocks.startTick, startTick),
      ),
    );
}

export async function isLocked(
  roomId: string,
  dayOfWeek: number,
  startTick: number,
): Promise<boolean> {
  const now = new Date();
  const rows = await db
    .select({ id: softLocks.id })
    .from(softLocks)
    .where(
      and(
        eq(softLocks.roomId, roomId),
        eq(softLocks.dayOfWeek, dayOfWeek),
        eq(softLocks.startTick, startTick),
        // Auto-expired rows (expiresAt <= now) are ignored.
        sql`${softLocks.expiresAt} > ${now}`,
      ),
    );
  return rows.length > 0;
}

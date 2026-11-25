// @impl:FR-SCHED-09
import { eq, inArray } from "drizzle-orm";
import { db } from "../db/index.ts";
import { rescheduleTickets, swapTickets } from "../db/schema/tickets.ts";
import { publish } from "../routes/events-bus.ts";
import { unlockSlot } from "./soft-lock.service.ts";

export type TicketStatus =
  | "WAITING_PEER_CONSENT"
  | "WAITING_KAPRODI_APPROVAL"
  | "AUTO_EXPIRED"
  | "APPROVED"
  | "REJECTED_BY_PEER"
  | "REJECTED_BY_KAPRODI";

const PENDING_STATUSES: TicketStatus[] = ["WAITING_PEER_CONSENT", "WAITING_KAPRODI_APPROVAL"];

// WIB = UTC+7. 00:00 WIB on day D == 17:00 UTC on day D-1.
export function expiryCutoff(targetDate: Date): Date {
  const c = new Date(targetDate);
  c.setUTCHours(17, 0, 0, 0);
  c.setUTCDate(c.getUTCDate() - 1);
  return c;
}

async function notifyExpired(ticketId: string, kind: "reschedule" | "swap"): Promise<void> {
  // TODO: push SSE notification to lecturer/Kaprodi.
  console.log(`[sla-worker] auto-expired ${kind} ticket ${ticketId} -> AUTO_EXPIRED`);
  await publish("ticket:expired", { ticketId, kind });
}

let interval: ReturnType<typeof setInterval> | null = null;

async function expireReschedule(row: {
  id: string;
  targetRoomId: string;
  targetDate: Date;
  targetStartMinute: number;
}): Promise<boolean> {
  const cutoff = expiryCutoff(row.targetDate);
  if (Date.now() < cutoff.getTime()) {
    return false;
  }

  await db
    .update(rescheduleTickets)
    .set({ status: "AUTO_EXPIRED" })
    .where(eq(rescheduleTickets.id, row.id));

  // Best-effort soft lock release (MVP: status flip is the hard requirement).
  try {
    await unlockSlot(
      row.targetRoomId,
      row.targetDate.getUTCDay(),
      Math.trunc(row.targetStartMinute / 5),
    );
  } catch {
    // ignore: best-effort
  }

  await notifyExpired(row.id, "reschedule");
  return true;
}

async function expireSwap(row: { id: string; targetDate: Date }): Promise<boolean> {
  const cutoff = expiryCutoff(row.targetDate);
  if (Date.now() < cutoff.getTime()) {
    return false;
  }

  await db.update(swapTickets).set({ status: "AUTO_EXPIRED" }).where(eq(swapTickets.id, row.id));

  await notifyExpired(row.id, "swap");
  return true;
}

export async function tickSlaWorker(): Promise<number> {
  let expired = 0;

  const rescheduleRows = await db
    .select()
    .from(rescheduleTickets)
    .where(inArray(rescheduleTickets.status, PENDING_STATUSES));

  for (const row of rescheduleRows) {
    // eslint-disable-next-line no-await-in-loop
    if (
      await expireReschedule(
        row as { id: string; targetRoomId: string; targetDate: Date; targetStartMinute: number },
      )
    ) {
      expired++;
    }
  }

  const swapRows = await db
    .select()
    .from(swapTickets)
    .where(inArray(swapTickets.status, PENDING_STATUSES));

  for (const row of swapRows) {
    // eslint-disable-next-line no-await-in-loop
    if (await expireSwap(row as { id: string; targetDate: Date })) {
      expired++;
    }
  }

  return expired;
}

/**
 * Start the SLA worker: runs tickSlaWorker() immediately, then every 60s.
 * Idempotent: calling while already running is a no-op.
 */
export function runSlaWorker(): void {
  if (interval) {
    return;
  }
  tickSlaWorker().catch((err) => console.error("[sla-worker] tick failed:", err));
  interval = setInterval(() => {
    void tickSlaWorker().catch((err) => console.error("[sla-worker] tick failed:", err));
  }, 60_000);
}

/**
 * Stop the SLA worker. Safe to call when not running.
 */
export function stopSlaWorker(): void {
  if (interval) {
    clearInterval(interval);
    interval = null;
  }
}

// @impl:FR-SCHED-11 @impl:NOTIF-01
import { and, desc, eq, inArray, isNull } from "drizzle-orm";
import { db } from "../db/index.ts";
import { auditLogs } from "../db/schema/audit.ts";
import { notifications } from "../db/schema/notifications.ts";
import { rescheduleTickets, swapTickets } from "../db/schema/tickets.ts";

export const ACTION_KINDS = ["reschedule_request", "swap_request", "master_review"] as const;

export type NotificationFilter = "all" | "unread" | "action";

type NotificationRow = {
  id: string;
  kind: string;
  resourceType: string;
  resourceId: string;
  eventId: string;
  payload: unknown;
  createdAt: Date;
  readAt: Date | null;
};

type AuditRow = {
  id: string;
  ticketId: string;
  ticketType: string;
  action: string;
  reason: string;
  createdAt: Date;
};

export async function listNotifications(
  userId: string,
  filter?: NotificationFilter,
): Promise<NotificationRow[]> {
  const conditions = [eq(notifications.recipientUserId, userId)];
  if (filter === "unread") {
    conditions.push(isNull(notifications.readAt));
  }
  if (filter === "action") {
    conditions.push(inArray(notifications.kind, ACTION_KINDS));
  }

  const rows = await db
    .select()
    .from(notifications)
    .where(and(...conditions))
    .orderBy(desc(notifications.createdAt), desc(notifications.eventId));

  return rows.map((row) => ({
    id: row.id,
    kind: row.kind,
    resourceType: row.resourceType,
    resourceId: row.resourceId,
    eventId: row.eventId,
    payload: row.payload as unknown,
    createdAt: row.createdAt,
    readAt: row.readAt,
  }));
}

export async function markNotificationRead(
  userId: string,
  notificationId: string,
): Promise<boolean> {
  const existing = await db
    .select({ id: notifications.id })
    .from(notifications)
    .where(and(eq(notifications.id, notificationId), eq(notifications.recipientUserId, userId)));
  if (existing.length === 0) {
    return false;
  }

  await db
    .update(notifications)
    .set({ readAt: new Date() })
    .where(eq(notifications.id, notificationId));
  return true;
}

function mapAuditRow(row: {
  id: string;
  ticketId: string;
  ticketType: string;
  action: string;
  reason: string;
  createdAt: Date;
}): AuditRow {
  return {
    id: row.id,
    ticketId: row.ticketId,
    ticketType: row.ticketType,
    action: row.action,
    reason: row.reason,
    createdAt: row.createdAt,
  };
}

export async function listHistory(userId: string, role: string): Promise<AuditRow[]> {
  if (role === "BAAK") {
    return listAudit(role);
  }

  const rescheduleRows = await db
    .select({ id: rescheduleTickets.id })
    .from(rescheduleTickets)
    .where(eq(rescheduleTickets.lecturerId, userId));
  const swapRowsA = await db
    .select({ id: swapTickets.id })
    .from(swapTickets)
    .where(eq(swapTickets.lecturerAId, userId));
  const swapRowsB = await db
    .select({ id: swapTickets.id })
    .from(swapTickets)
    .where(eq(swapTickets.lecturerBId, userId));

  const allowedIds = [
    ...new Set([
      ...rescheduleRows.map((r) => r.id),
      ...swapRowsA.map((r) => r.id),
      ...swapRowsB.map((r) => r.id),
    ]),
  ];

  if (allowedIds.length === 0) {
    return [];
  }

  const rows = await db
    .select()
    .from(auditLogs)
    .where(inArray(auditLogs.ticketId, allowedIds))
    .orderBy(desc(auditLogs.createdAt));

  return rows.map(mapAuditRow);
}

export async function listAudit(role: string): Promise<AuditRow[]> {
  if (role !== "BAAK") {
    return [];
  }

  const rows = await db.select().from(auditLogs).orderBy(desc(auditLogs.createdAt));
  return rows.map(mapAuditRow);
}

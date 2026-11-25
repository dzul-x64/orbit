// @impl:FR-SCHED-05
import { and, eq } from "drizzle-orm";
import { Elysia, t } from "elysia";
import { db } from "../db/index.ts";
import { rescheduleTickets, swapTickets } from "../db/schema/tickets.ts";
import { authMacro } from "./auth.macro.ts";
import { publish } from "./events-bus.ts";

type TicketKind = "RESCHEDULE" | "SWAP";
type TicketTable = typeof rescheduleTickets | typeof swapTickets;

// Optimistic-lock update: only touches the row when id and current version match.
// Returns affected row count (0 => version mismatch or ticket missing).
async function updateTicketStatus(
  table: TicketTable,
  ticketId: string,
  version: number,
  status: string,
): Promise<number> {
  const [header] = await db
    .update(table)
    .set({ status, version: version + 1 })
    .where(and(eq(table.id, ticketId), eq(table.version, version)));
  return header.affectedRows ?? 0;
}

function resolveTable(kind: TicketKind): TicketTable {
  return kind === "RESCHEDULE" ? rescheduleTickets : swapTickets;
}

export function createApprovalRoutes() {
  const app = new Elysia({ prefix: "/api/approval" });

  authMacro(app, { roles: ["KAPRODI"] }).post(
    "/approve",
    async ({ body, set }) => {
      if (body.type !== "RESCHEDULE" && body.type !== "SWAP") {
        set.status = 400;
        return { ok: false, error: "Invalid type: expected RESCHEDULE or SWAP" };
      }

      const table = resolveTable(body.type as TicketKind);
      const affected = await updateTicketStatus(table, body.ticketId, body.version, "APPROVED");
      if (affected === 0) {
        set.status = 409;
        return { ok: false, error: "Version mismatch or ticket not found" };
      }

      set.status = 200;
      await publish("schedule:changed", {
        ticketId: body.ticketId,
        type: body.type,
        status: "APPROVED",
      });
      return {
        ok: true,
        ticketId: body.ticketId,
        type: body.type,
        status: "APPROVED",
        version: body.version + 1,
      };
    },
    {
      body: t.Object({
        type: t.String(),
        ticketId: t.String(),
        version: t.Number(),
      }),
    },
  );

  authMacro(app, { roles: ["KAPRODI"] }).post(
    "/reject",
    async ({ body, set }) => {
      if (body.type !== "RESCHEDULE" && body.type !== "SWAP") {
        set.status = 400;
        return { ok: false, error: "Invalid type: expected RESCHEDULE or SWAP" };
      }

      const table = resolveTable(body.type as TicketKind);
      const affected = await updateTicketStatus(
        table,
        body.ticketId,
        body.version,
        "REJECTED_BY_KAPRODI",
      );
      if (affected === 0) {
        set.status = 409;
        return { ok: false, error: "Version mismatch or ticket not found" };
      }

      set.status = 200;
      await publish("schedule:changed", {
        ticketId: body.ticketId,
        type: body.type,
        status: "REJECTED_BY_KAPRODI",
      });
      return {
        ok: true,
        ticketId: body.ticketId,
        type: body.type,
        status: "REJECTED_BY_KAPRODI",
        version: body.version + 1,
        reason: body.reason,
      };
    },
    {
      body: t.Object({
        type: t.String(),
        ticketId: t.String(),
        version: t.Number(),
        reason: t.String(),
      }),
    },
  );

  return app;
}

export const approvalRoutes = createApprovalRoutes();

// SSE broadcast on status change: TODO (MVP status update only).

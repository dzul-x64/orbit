import { Elysia, t } from "elysia";
import { db } from "../db/index.ts";
import { rescheduleTickets } from "../db/schema/tickets.ts";
import { recommendSlots } from "../services/reschedule.service.ts";
import { lockSlot } from "../services/soft-lock.service.ts";
import { authMacro } from "./auth.macro.ts";
import { publish } from "./events-bus.ts";

export function createRescheduleRoutes({
  recommendSlots: runRecommend = recommendSlots,
  lockSlot: runLock = lockSlot,
}: {
  recommendSlots?: typeof recommendSlots;
  lockSlot?: typeof lockSlot;
} = {}) {
  const app = new Elysia({ prefix: "/api/reschedule" });

  authMacro(app, { roles: ["DOSEN"] }).post(
    "/request",
    async ({ body, request, set }) => {
      // H-1 validation: targetDate must be at least 1 day ahead (UTC).
      const targetDate = new Date(body.targetDate);
      const now = new Date();
      const minDate = new Date(
        Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1),
      );
      if (targetDate < minDate) {
        set.status = 400;
        return { ok: false, error: "H-1 violation: target date must be at least 1 day ahead" };
      }

      // Re-validate target slot is available.
      const slots = await runRecommend(body.classId, body.week, body.durationTicks);
      const match = slots.find(
        (s) =>
          s.day === body.targetSlot.day &&
          s.startTick === body.targetSlot.startTick &&
          s.roomId === body.targetSlot.roomId,
      );
      if (!match) {
        set.status = 400;
        return { ok: false, error: "Target slot not available" };
      }

      await runLock(match.roomId, match.day, match.startTick, "");

      const lecturerId = request.headers.get("x-user-id") ?? "";
      const targetStartMinute = match.startTick * 5;

      const [inserted] = await db
        .insert(rescheduleTickets)
        .values({
          slotId: body.slotId,
          lecturerId,
          type: body.type,
          targetRoomId: match.roomId,
          targetDate,
          targetStartMinute,
          status: "WAITING_KAPRODI_APPROVAL",
        })
        .$returningId();

      if (!inserted) {
        set.status = 500;
        return { ok: false, error: "Failed to create ticket" };
      }

      await publish("reschedule:requested", { ticketId: inserted.id });

      set.status = 200;
      return {
        ok: true,
        ticketId: inserted.id,
        status: "WAITING_KAPRODI_APPROVAL",
      };
    },
    {
      body: t.Object({
        classId: t.String(),
        type: t.Union([t.Literal("INCIDENTAL"), t.Literal("PERMANENT")]),
        week: t.Number(),
        durationTicks: t.Number(),
        slotId: t.String(),
        targetDate: t.String(),
        targetSlot: t.Object({
          day: t.Number(),
          startTick: t.Number(),
          roomId: t.String(),
        }),
      }),
    },
  );

  return app;
}

export const rescheduleRoutes = createRescheduleRoutes();

import { Elysia, t } from "elysia";
import { kaprodiApprove, peerConsent, requestSwap } from "../services/swap.service.ts";
import { authMacro } from "./auth.macro.ts";
import { publish } from "./events-bus.ts";

export function createSwapRoutes() {
  const app = new Elysia({ prefix: "/api/swap" });

  authMacro(app, { roles: ["DOSEN"] }).post(
    "/request",
    async ({ body, set }) => {
      const result = await requestSwap({
        slotAId: body.slotAId,
        slotBId: body.slotBId,
        lecturerAId: body.lecturerAId,
        lecturerBId: body.lecturerBId,
        type: body.type,
        durationTicksA: body.durationTicksA,
        durationTicksB: body.durationTicksB,
        targetDate: new Date(body.targetDate),
      });
      set.status = result.ok ? 200 : 400;
      if (result.ok) {
        await publish("swap:updated", { ticketId: result.ticketId, status: result.status });
      }
      return result;
    },
    {
      body: t.Object({
        slotAId: t.String(),
        slotBId: t.String(),
        lecturerAId: t.String(),
        lecturerBId: t.String(),
        type: t.Union([t.Literal("INCIDENTAL"), t.Literal("PERMANENT")]),
        durationTicksA: t.Number(),
        durationTicksB: t.Number(),
        targetDate: t.String(),
      }),
    },
  );

  // Peer consent endpoint (Lecturer B)
  authMacro(app, { roles: ["DOSEN"] }).post(
    "/peer-consent",
    async ({ body, set }) => {
      const result = await peerConsent(body.ticketId, body.consent);
      set.status = result.ok ? 200 : 400;
      if (result.ok) {
        await publish("swap:updated", { ticketId: body.ticketId, status: result.status });
      }
      return result;
    },
    {
      body: t.Object({
        ticketId: t.String(),
        consent: t.Boolean(),
      }),
    },
  );

  // Head of Study Program approval
  authMacro(app, { roles: ["KAPRODI"] }).post(
    "/kaprodi-approve",
    async ({ body, set }) => {
      const result = await kaprodiApprove(body.ticketId, body.approve);
      set.status = result.ok ? 200 : 400;
      if (result.ok) {
        await publish("swap:updated", { ticketId: body.ticketId, status: result.status });
      }
      return result;
    },
    {
      body: t.Object({
        ticketId: t.String(),
        approve: t.Boolean(),
      }),
    },
  );

  return app;
}

export const swapRoutes = createSwapRoutes();

// @impl:FR-SCHED-11 @impl:NOTIF-01
import { Elysia, t } from "elysia";
import {
  listAudit,
  listHistory,
  listNotifications,
  markNotificationRead,
} from "../services/notification.service.ts";
import { authMacro, verifyAccessToken } from "./auth.macro.ts";

function identity(request: Request): { sub: string; role: string } {
  const auth = request.headers.get("authorization") ?? "";
  const payload = auth.startsWith("Bearer ") ? verifyAccessToken(auth.slice(7)) : null;
  return { sub: payload?.sub ?? "", role: payload?.role ?? "" };
}

export function createNotificationRoutes() {
  const app = new Elysia({ prefix: "/api" });

  authMacro(app, { roles: ["MAHASISWA", "DOSEN", "KAPRODI", "BAAK"] })
    .get(
      "/me/notifications",
      ({ request, query }) => {
        return listNotifications(identity(request).sub, query.filter ?? "all");
      },
      {
        query: t.Object({
          filter: t.Optional(t.Union([t.Literal("all"), t.Literal("unread"), t.Literal("action")])),
        }),
      },
    )
    .post("/me/notifications/:id/read", async ({ request, params, set }) => {
      const ok = await markNotificationRead(identity(request).sub, params.id);
      if (!ok) {
        set.status = 404;
        return { ok: false, error: "Notification not found" };
      }
      return { ok: true };
    })
    .get("/me/history", ({ request }) => {
      const { sub, role } = identity(request);
      return listHistory(sub, role);
    })
    .get("/admin/audit", ({ request, set }) => {
      if (identity(request).role !== "BAAK") {
        set.status = 403;
        return { ok: false, error: "Forbidden: BAAK role required" };
      }
      return listAudit("BAAK");
    });

  return app;
}

export const notificationRoutes = createNotificationRoutes();

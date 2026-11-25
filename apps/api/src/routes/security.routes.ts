// @impl:FR-SCHED-13 @impl:SEC-01
import { Elysia, t } from "elysia";
import { changePassword, resetPasswordByAdmin } from "../services/security.service.ts";
import { authMacro, verifyAccessToken } from "./auth.macro.ts";

function identity(request: Request): { sub: string; role: string } {
  const auth = request.headers.get("authorization") ?? "";
  const payload = auth.startsWith("Bearer ") ? verifyAccessToken(auth.slice(7)) : null;
  return { sub: payload?.sub ?? "", role: payload?.role ?? "" };
}

export function createSecurityRoutes() {
  const app = new Elysia({ prefix: "/api" });

  authMacro(app, { roles: ["MAHASISWA", "DOSEN", "KAPRODI", "BAAK"] }).post(
    "/me/change-password",
    async ({ request, body, set }) => {
      try {
        return {
          ok: await changePassword(identity(request).sub, body.currentPassword, body.newPassword),
        };
      } catch (e) {
        set.status = e instanceof Error && e.message === "Invalid current password" ? 401 : 400;
        return { ok: false, error: e instanceof Error ? e.message : "Change password failed" };
      }
    },
    {
      body: t.Object({
        currentPassword: t.String({ minLength: 1 }),
        newPassword: t.String({ minLength: 8 }),
      }),
    },
  );

  authMacro(app, { roles: ["BAAK"] }).post(
    "/admin/users/:id/reset-password",
    async ({ request, params, body, set }) => {
      try {
        return await resetPasswordByAdmin({
          actorId: identity(request).sub,
          verifierId: body.verifierId,
          reason: body.reason,
          newPassword: body.newPassword,
          targetUserId: params.id,
        });
      } catch (e) {
        const msg = e instanceof Error ? e.message : "Reset failed";
        set.status = msg === "Unauthorized reset" ? 403 : 400;
        return { ok: false, error: msg };
      }
    },
    {
      body: t.Object({
        verifierId: t.String({ minLength: 1 }),
        verificationProof: t.String({ minLength: 1 }),
        reason: t.String({ minLength: 15 }),
        newPassword: t.String({ minLength: 8 }),
      }),
    },
  );

  return app;
}
export const securityRoutes = createSecurityRoutes();

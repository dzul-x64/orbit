// @impl:FR-SCHED-12 @impl:PREF-01
import { Elysia, t } from "elysia";
import { getUserPreferences, patchUserPreferences } from "../services/user-preferences.service.ts";
import { authMacro, verifyAccessToken } from "./auth.macro.ts";

function identity(request: Request): string {
  const auth = request.headers.get("authorization") ?? "";
  const payload = auth.startsWith("Bearer ") ? verifyAccessToken(auth.slice(7)) : null;
  return payload?.sub ?? "";
}

export function createMePreferencesRoutes() {
  const app = new Elysia({ prefix: "/api/me" });
  authMacro(app, { roles: ["MAHASISWA", "DOSEN", "KAPRODI", "BAAK"] })
    .get("/preferences", ({ request }) => getUserPreferences(identity(request)))
    .patch(
      "/preferences",
      ({ request, body, set }) => {
        try {
          return patchUserPreferences(identity(request), body);
        } catch {
          set.status = 400;
          return { ok: false, error: "Invalid preference value" };
        }
      },
      {
        body: t.Object({
          calendarMode: t.Optional(
            t.Union([t.Literal("daily"), t.Literal("weekly"), t.Literal("agenda"), t.Null()]),
          ),
          density: t.Optional(t.Union([t.Literal("compact"), t.Literal("comfortable")])),
          motion: t.Optional(t.Boolean()),
          ambience: t.Optional(t.Boolean()),
        }),
      },
    );
  return app;
}
export const mePreferencesRoutes = createMePreferencesRoutes();

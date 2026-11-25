// @impl:FR-SCHED-01
import { desc, eq } from "drizzle-orm";
import { Elysia, t } from "elysia";
import { db } from "../db/index.ts";
import { lecturerPreferences } from "../db/schema/preferences.ts";
import { masterSchedules } from "../db/schema/schedules.ts";
import { authMacro } from "./auth.macro.ts";

// Status after scheduling has started: preferences locked for the duration.
const LOCKED_STATUSES = new Set(["GENERATING", "REVIEW_KAPRODI", "PUBLISHED", "DRAFT_READY"]);

export function createPreferencesRoutes() {
  const app = new Elysia({ prefix: "/api/preferences" });

  authMacro(app, { roles: ["DOSEN", "BAAK"] })
    .put(
      "/:nip",
      async ({ params, body, set }) => {
        const [latest] = await db
          .select({ status: masterSchedules.status })
          .from(masterSchedules)
          .orderBy(desc(masterSchedules.createdAt), desc(masterSchedules.id))
          .limit(1);

        if (latest && LOCKED_STATUSES.has(latest.status)) {
          set.status = 403;
          return { ok: false, error: "Forbidden: preferences locked while scheduling is running" };
        }

        await db
          .insert(lecturerPreferences)
          .values({
            nip: params.nip,
            unavailableMask: body.unavailableMask,
          })
          .onDuplicateKeyUpdate({
            set: {
              unavailableMask: body.unavailableMask,
              updatedAt: new Date(),
            },
          });

        return { ok: true };
      },
      {
        body: t.Object({
          unavailableMask: t.String({ pattern: "^\\d+$" }),
        }),
      },
    )
    .get("/:nip", async ({ params }) => {
      const [row] = await db
        .select({ unavailableMask: lecturerPreferences.unavailableMask })
        .from(lecturerPreferences)
        .where(eq(lecturerPreferences.nip, params.nip));

      return { unavailableMask: row?.unavailableMask ?? "0" };
    });

  return app;
}

export const preferencesRoutes = createPreferencesRoutes();

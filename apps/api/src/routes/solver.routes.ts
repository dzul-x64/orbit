import { Elysia, t } from "elysia";
import { generateSchedule } from "../services/solver.service.ts";
import { authMacro } from "./auth.macro.ts";

export function createSolverRoutes({
  generateSchedule: runGenerate = generateSchedule,
}: {
  generateSchedule?: typeof generateSchedule;
} = {}) {
  const app = new Elysia({ prefix: "/api/solver" });

  authMacro(app, { roles: ["BAAK"] }).post(
    "/generate",
    async ({ body, set }) => {
      try {
        const result = await runGenerate(body.scheduleId, body.seed);
        return {
          ok: true,
          assigned: result.assigned,
          unassigned: result.unassigned,
          isOptimal: result.isOptimal,
        };
      } catch (err) {
        set.status = 400;
        return {
          ok: false,
          error: err instanceof Error ? err.message : String(err),
        };
      }
    },
    { body: t.Object({ scheduleId: t.String(), seed: t.Number() }) },
  );

  return app;
}

export const solverRoutes = createSolverRoutes();

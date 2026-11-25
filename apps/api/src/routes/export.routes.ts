import { Elysia } from "elysia";
import { exportSchedulePdf, exportScheduleXlsx } from "../services/export.service.ts";
import { authMacro } from "./auth.macro.ts";

export function createExportRoutes() {
  const app = new Elysia({ prefix: "/api/export" });

  authMacro(app, { roles: ["BAAK", "KAPRODI"] }).get(
    "/pdf/:scheduleId",
    async ({ params, set }) => {
      const buf = await exportSchedulePdf(params.scheduleId);
      set.headers["content-type"] = "application/pdf";
      set.headers["content-disposition"] =
        `attachment; filename="schedule-${params.scheduleId}.pdf"`;
      return new Response(buf);
    },
  );

  authMacro(app, { roles: ["BAAK", "KAPRODI"] }).get(
    "/xlsx/:scheduleId",
    async ({ params, set }) => {
      const buf = await exportScheduleXlsx(params.scheduleId);
      set.headers["content-type"] =
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
      set.headers["content-disposition"] =
        `attachment; filename="schedule-${params.scheduleId}.xlsx"`;
      return new Response(buf);
    },
  );

  return app;
}

export const exportRoutes = createExportRoutes();

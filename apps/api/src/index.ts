import { Elysia } from "elysia";
import { approvalRoutes } from "./routes/approval.routes.ts";
import { authRoutes } from "./routes/auth.routes.ts";
import { eventsRoutes } from "./routes/events.routes.ts";
import { exportRoutes } from "./routes/export.routes.ts";
import { importRoutes } from "./routes/import.routes.ts";
import { mePreferencesRoutes } from "./routes/me-preferences.routes.ts";
import { notificationRoutes } from "./routes/notifications.routes.ts";
import { overrideRoutes } from "./routes/override.routes.ts";
import { preferencesRoutes } from "./routes/preferences.routes.ts";
import { rescheduleRoutes } from "./routes/reschedule.routes.ts";
import { securityRoutes } from "./routes/security.routes.ts";
import { solverRoutes } from "./routes/solver.routes.ts";
import { swapRoutes } from "./routes/swap.routes.ts";

const app = new Elysia()
  .use(authRoutes)
  .use(importRoutes)
  .use(solverRoutes)
  .use(rescheduleRoutes)
  .use(swapRoutes)
  .use(approvalRoutes)
  .use(overrideRoutes)
  .use(preferencesRoutes)
  .use(eventsRoutes)
  .use(exportRoutes)
  .use(notificationRoutes)
  .use(mePreferencesRoutes)
  .use(securityRoutes)
  .get("/health", () => ({
    status: "ok",
    service: "orbit-api",
    version: "0.1.0",
  }));

app.listen(3000);

console.log("🚀 ORBIT API listening on http://localhost:3000");

export type AppType = typeof app;

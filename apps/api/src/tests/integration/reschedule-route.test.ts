import { describe, expect, it } from "bun:test";
import { createRescheduleRoutes } from "../../routes/reschedule.routes.ts";
import { bearerHeaders } from "../helpers/auth.ts";

describe("POST /api/reschedule/request", () => {
  it("non-DOSEN role -> 403", async () => {
    const app = createRescheduleRoutes();
    const res = await app.handle(
      new Request("http://localhost/api/reschedule/request", {
        method: "POST",
        headers: { ...bearerHeaders("MAHASISWA"), "content-type": "application/json" },
        body: JSON.stringify({
          classId: "IF1|RA",
          type: "INCIDENTAL",
          week: 1,
          durationTicks: 30,
          slotId: "s1",
          targetDate: "2026-12-01",
          targetSlot: { day: 0, startTick: 0, roomId: "R1" },
        }),
      }),
    );
    expect(res.status).toBe(403);
  });
});

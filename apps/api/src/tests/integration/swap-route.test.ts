// @test:FR-SCHED-08
import { describe, expect, it } from "bun:test";
import { createSwapRoutes } from "../../routes/swap.routes.ts";
import { bearerHeaders } from "../helpers/auth.ts";

describe("POST /api/swap/request", () => {
  it("non-DOSEN role -> 403", async () => {
    const app = createSwapRoutes();
    const res = await app.handle(
      new Request("http://localhost/api/swap/request", {
        method: "POST",
        headers: { ...bearerHeaders("MAHASISWA"), "content-type": "application/json" },
        body: JSON.stringify({
          slotAId: "a",
          slotBId: "b",
          lecturerAId: "la",
          lecturerBId: "lb",
          type: "INCIDENTAL",
          durationTicksA: 20,
          durationTicksB: 20,
          targetDate: "2026-12-01",
        }),
      }),
    );
    expect(res.status).toBe(403);
  });
});

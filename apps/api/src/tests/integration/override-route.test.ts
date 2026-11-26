// @test:FR-SCHED-10
import { describe, expect, it } from "bun:test";
import { createOverrideRoutes } from "../../routes/override.routes.ts";
import { bearerHeaders } from "../helpers/auth.ts";

describe("POST /api/override/force-approve", () => {
  it("non-BAAK role -> 403", async () => {
    const app = createOverrideRoutes();
    const res = await app.handle(
      new Request("http://localhost/api/override/force-approve", {
        method: "POST",
        headers: { ...bearerHeaders("DOSEN"), "content-type": "application/json" },
        body: JSON.stringify({
          ticketId: "t1",
          type: "RESCHEDULE",
          reason: "a sufficiently long emergency reason",
          version: 1,
        }),
      }),
    );
    expect(res.status).toBe(403);
  });
});

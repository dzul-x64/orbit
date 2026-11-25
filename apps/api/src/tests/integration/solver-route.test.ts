import { describe, expect, it } from "bun:test";
import { createSolverRoutes } from "../../routes/solver.routes.ts";
import { bearerHeaders } from "../helpers/auth.ts";

describe("POST /api/solver/generate", () => {
  it("BAAK role -> calls generateSchedule and returns result", async () => {
    const mockGenerate = async (): Promise<{
      assigned: {
        sessionId: string;
        roomId: string;
        day: number;
        startTick: number;
        durationTicks: number;
      }[];
      unassigned: never[];
      isOptimal: boolean;
    }> => ({
      assigned: [{ sessionId: "s1", roomId: "r1", day: 1, startTick: 0, durationTicks: 2 }],
      unassigned: [],
      isOptimal: true,
    });
    const app = createSolverRoutes({ generateSchedule: mockGenerate });

    const res = await app.handle(
      new Request("http://localhost/api/solver/generate", {
        method: "POST",
        headers: { ...bearerHeaders("BAAK"), "content-type": "application/json" },
        body: JSON.stringify({ scheduleId: "sched-1", seed: 42 }),
      }),
    );

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      ok: true,
      assigned: [{ sessionId: "s1", roomId: "r1", day: 1, startTick: 0, durationTicks: 2 }],
      unassigned: [],
      isOptimal: true,
    });
  });

  it("non-BAAK role -> 403", async () => {
    const app = createSolverRoutes();

    const res = await app.handle(
      new Request("http://localhost/api/solver/generate", {
        method: "POST",
        headers: { ...bearerHeaders("MAHASISWA"), "content-type": "application/json" },
        body: JSON.stringify({ scheduleId: "sched-1", seed: 42 }),
      }),
    );

    expect(res.status).toBe(403);
  });
});

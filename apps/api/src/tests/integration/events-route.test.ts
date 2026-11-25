// @test:FR-SCHED-06
import { describe, expect, it } from "bun:test";
import { createEventsRoutes } from "../../routes/events.routes.ts";

describe("POST /api/events/sse-token", () => {
  it("returns short-lived token", async () => {
    const app = createEventsRoutes();
    const now = Date.now();
    const res = await app.handle(
      new Request("http://localhost/api/events/sse-token", { method: "POST" }),
    );
    expect(res.status).toBe(200);
    const json = (await res.json()) as { token: string; expiresAt: number };
    expect(typeof json.token).toBe("string");
    expect(json.expiresAt).toBeGreaterThan(now);
    expect(json.expiresAt - now).toBeLessThanOrEqual(61_000);
  });
});

describe("GET /api/events/stream", () => {
  it("missing token -> 400", async () => {
    const app = createEventsRoutes();
    const res = await app.handle(new Request("http://localhost/api/events/stream"));
    expect(res.status).toBe(400);
  });

  it("invalid/expired token -> 401", async () => {
    const app = createEventsRoutes();
    const res = await app.handle(
      new Request("http://localhost/api/events/stream?token=does-not-exist"),
    );
    expect(res.status).toBe(401);
  });

  it("valid token -> SSE stream with connected event", async () => {
    const app = createEventsRoutes();
    const tokenRes = await app.handle(
      new Request("http://localhost/api/events/sse-token", { method: "POST" }),
    );
    const { token } = (await tokenRes.json()) as { token: string };

    const res = await app.handle(new Request(`http://localhost/api/events/stream?token=${token}`));
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("text/event-stream");
    expect(res.headers.get("cache-control")).toBe("no-cache");
    expect(res.headers.get("connection")).toBe("keep-alive");

    const reader = res.body!.getReader();
    const { value } = await reader.read();
    await reader.cancel();
    const text = new TextDecoder().decode(value!);
    expect(text).toContain("event: connected");
  });
});

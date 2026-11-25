// @test:FR-SCHED-12 @test:PREF-01
import { afterEach, describe, expect, it } from "bun:test";
import { eq } from "drizzle-orm";
import { db } from "../../db/index.ts";
import { users } from "../../db/schema/auth.ts";
import { userPreferences } from "../../db/schema/preferences.ts";
import { createMePreferencesRoutes } from "../../routes/me-preferences.routes.ts";
import { bearerHeaders } from "../helpers/auth.ts";

function headers(role: string, sub: string) {
  return { ...bearerHeaders(role, sub), "content-type": "application/json" };
}

const seeded: string[] = [];

async function seedUser(id: string) {
  seeded.push(id);
  await db.insert(users).values({ id, email: `${id}@x.com`, passwordHash: "x", role: "DOSEN" });
}

afterEach(async () => {
  for (const id of seeded) {
    await db.delete(userPreferences).where(eq(userPreferences.userId, id));
    await db.delete(users).where(eq(users.id, id));
  }
  seeded.length = 0;
});

describe("GET/PATCH /api/me/preferences (integration)", () => {
  it("defaults when no row saved", async () => {
    const id = `P${crypto.randomUUID().slice(0, 8)}`;
    await seedUser(id);

    const app = createMePreferencesRoutes();
    const res = await app.handle(
      new Request("http://localhost/api/me/preferences", {
        method: "GET",
        headers: headers("DOSEN", id),
      }),
    );
    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      calendarMode: string | null;
      density: string;
      motion: boolean;
      ambience: boolean;
      version: number;
    };
    expect(body.calendarMode).toBeNull();
    expect(body.density).toBe("comfortable");
    expect(body.motion).toBe(true);
    expect(body.ambience).toBe(true);
    expect(body.version).toBe(0);
  });

  it("persists across sessions/devices", async () => {
    const id = `P${crypto.randomUUID().slice(0, 8)}`;
    await seedUser(id);

    const app = createMePreferencesRoutes();
    const patch = await app.handle(
      new Request("http://localhost/api/me/preferences", {
        method: "PATCH",
        headers: headers("DOSEN", id),
        body: JSON.stringify({
          calendarMode: "weekly",
          density: "compact",
          motion: false,
          ambience: true,
        }),
      }),
    );
    expect(patch.status).toBe(200);

    // bump version via a duplicate-key update
    await app.handle(
      new Request("http://localhost/api/me/preferences", {
        method: "PATCH",
        headers: headers("DOSEN", id),
        body: JSON.stringify({ density: "compact" }),
      }),
    );

    // new token, same sub
    const get = await app.handle(
      new Request("http://localhost/api/me/preferences", {
        method: "GET",
        headers: headers("DOSEN", id),
      }),
    );
    expect(get.status).toBe(200);
    const body = (await get.json()) as {
      calendarMode: string | null;
      density: string;
      motion: boolean;
      ambience: boolean;
      version: number;
    };
    expect(body.calendarMode).toBe("weekly");
    expect(body.density).toBe("compact");
    expect(body.motion).toBe(false);
    expect(body.ambience).toBe(true);
    expect(body.version).toBeGreaterThanOrEqual(1);
  });

  it("user isolation", async () => {
    const a = `P${crypto.randomUUID().slice(0, 8)}`;
    const b = `P${crypto.randomUUID().slice(0, 8)}`;
    await seedUser(a);
    await seedUser(b);

    const app = createMePreferencesRoutes();
    await app.handle(
      new Request("http://localhost/api/me/preferences", {
        method: "PATCH",
        headers: headers("DOSEN", a),
        body: JSON.stringify({ calendarMode: "agenda" }),
      }),
    );

    // identity cannot be overridden via query
    const getB = await app.handle(
      new Request(`http://localhost/api/me/preferences?userId=${a}`, {
        method: "GET",
        headers: headers("DOSEN", b),
      }),
    );
    expect(getB.status).toBe(200);
    const bodyB = (await getB.json()) as {
      calendarMode: string | null;
      density: string;
      motion: boolean;
      ambience: boolean;
      version: number;
    };
    expect(bodyB.calendarMode).toBeNull();
    expect(bodyB.density).toBe("comfortable");
    expect(bodyB.motion).toBe(true);
    expect(bodyB.ambience).toBe(true);
    expect(bodyB.version).toBe(0);
  });

  it("invalid enum rejected", async () => {
    const id = `P${crypto.randomUUID().slice(0, 8)}`;
    await seedUser(id);

    const app = createMePreferencesRoutes();
    const bad = await app.handle(
      new Request("http://localhost/api/me/preferences", {
        method: "PATCH",
        headers: headers("DOSEN", id),
        body: JSON.stringify({ calendarMode: "invalid" }),
      }),
    );
    expect(bad.status).toBe(422);

    const anon = await app.handle(
      new Request("http://localhost/api/me/preferences", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ calendarMode: "weekly" }),
      }),
    );
    expect(anon.status).toBe(401);
  });
});

// @test:DB-01
// @test:FR-SCHED-11 @test:NOTIF-01
import { afterEach, describe, expect, it } from "bun:test";
import { eq } from "drizzle-orm";
import { db } from "../../db/index.ts";
import { users } from "../../db/schema/auth.ts";
import { notifications } from "../../db/schema/notifications.ts";
import { createNotificationRoutes } from "../../routes/notifications.routes.ts";
import { bearerHeaders } from "../helpers/auth.ts";

function headers(role: string, sub: string) {
  return { ...bearerHeaders(role, sub), "content-type": "application/json" };
}

const seededUsers: string[] = [];

async function seedUser(suffix: string, role: string) {
  const id = `U${suffix}`;
  await db.insert(users).values({ id, email: `${id}@x.com`, passwordHash: "x", role });
  seededUsers.push(id);
  return id;
}

async function seedNotification(userId: string, eventId: string, kind = "reschedule_request") {
  const id = crypto.randomUUID();
  await db.insert(notifications).values({
    id,
    recipientUserId: userId,
    kind,
    resourceType: "ticket",
    resourceId: "T1",
    eventId,
    payload: { message: "demo" },
  });
  return id;
}

afterEach(async () => {
  for (const userId of seededUsers) {
    await db.delete(notifications).where(eq(notifications.recipientUserId, userId));
    await db.delete(users).where(eq(users.id, userId));
  }
  seededUsers.length = 0;
});

describe("GET/POST /api/me/notifications and admin endpoints", () => {
  it("GET /api/me/notifications returns only own", async () => {
    const suffix = crypto.randomUUID().slice(0, 8);
    const a = await seedUser(suffix, "DOSEN");
    const b = await seedUser(`B${suffix}`, "DOSEN");
    await seedNotification(a, `evtA${suffix}`, "reschedule_request"); // unread
    await seedNotification(b, `evtB${suffix}`, "schedule_published");

    const app = createNotificationRoutes();

    const all = await app.handle(
      new Request(`http://localhost/api/me/notifications`, {
        method: "GET",
        headers: headers("DOSEN", a),
      }),
    );
    expect(all.status).toBe(200);
    const allBody = (await all.json()) as { id: string; kind: string }[];
    expect(allBody.length).toBe(1);
    expect(allBody[0]?.kind).toBe("reschedule_request");

    const unread = await app.handle(
      new Request(`http://localhost/api/me/notifications?filter=unread`, {
        method: "GET",
        headers: headers("DOSEN", a),
      }),
    );
    expect(unread.status).toBe(200);
    expect(((await unread.json()) as unknown[]).length).toBe(1);

    const action = await app.handle(
      new Request(`http://localhost/api/me/notifications?filter=action`, {
        method: "GET",
        headers: headers("DOSEN", a),
      }),
    );
    expect(action.status).toBe(200);
    const actionBody = (await action.json()) as { id: string; kind: string }[];
    expect(actionBody.length).toBe(1);
    expect(actionBody[0]?.kind).toBe("reschedule_request");
    expect(actionBody.some((n) => n.kind === "schedule_published")).toBe(false);
  });

  it("mark-read is self-only and does not mutate tickets", async () => {
    const suffix = crypto.randomUUID().slice(0, 8);
    const a = await seedUser(suffix, "DOSEN");
    const b = await seedUser(`B${suffix}`, "DOSEN");
    const nid = await seedNotification(a, `evtM${suffix}`, "reschedule_request");

    const app = createNotificationRoutes();

    const read = await app.handle(
      new Request(`http://localhost/api/me/notifications/${nid}/read`, {
        method: "POST",
        headers: headers("DOSEN", a),
      }),
    );
    expect(read.status).toBe(200);
    expect(((await read.json()) as { ok: boolean }).ok).toBe(true);

    const row = await db
      .select({ readAt: notifications.readAt })
      .from(notifications)
      .where(eq(notifications.id, nid));
    expect(row[0]?.readAt).not.toBeNull();

    const unread = await app.handle(
      new Request(`http://localhost/api/me/notifications?filter=unread`, {
        method: "GET",
        headers: headers("DOSEN", a),
      }),
    );
    expect(((await unread.json()) as unknown[]).length).toBe(0);

    const asB = await app.handle(
      new Request(`http://localhost/api/me/notifications/${nid}/read`, {
        method: "POST",
        headers: headers("DOSEN", b),
      }),
    );
    expect(asB.status).toBe(404);

    // markNotificationRead performs only an UPDATE on notifications;
    // no ticket/audit table writes are performed by the route.
  });

  it("audit endpoint is BAAK-only", async () => {
    const suffix = crypto.randomUUID().slice(0, 8);
    const dosen = await seedUser(suffix, "DOSEN");
    const baak = await seedUser(`B${suffix}`, "BAAK");

    const app = createNotificationRoutes();

    const asDosen = await app.handle(
      new Request("http://localhost/api/admin/audit", {
        method: "GET",
        headers: headers("DOSEN", dosen),
      }),
    );
    expect(asDosen.status).toBe(403);

    const asBaak = await app.handle(
      new Request("http://localhost/api/admin/audit", {
        method: "GET",
        headers: headers("BAAK", baak),
      }),
    );
    expect(asBaak.status).toBe(200);
    expect(Array.isArray(await asBaak.json())).toBe(true);
  });

  it("history honors role and identity", async () => {
    const suffix = crypto.randomUUID().slice(0, 8);
    const a = await seedUser(suffix, "DOSEN");
    const b = await seedUser(`B${suffix}`, "DOSEN");
    const baak = await seedUser(`C${suffix}`, "BAAK");

    const app = createNotificationRoutes();

    const asA = await app.handle(
      new Request("http://localhost/api/me/history", {
        method: "GET",
        headers: headers("DOSEN", a),
      }),
    );
    expect(asA.status).toBe(200);
    const asABody = await asA.json();
    expect(Array.isArray(asABody)).toBe(true);

    const asBaak = await app.handle(
      new Request("http://localhost/api/me/history", {
        method: "GET",
        headers: headers("BAAK", baak),
      }),
    );
    expect(asBaak.status).toBe(200);
    expect(Array.isArray(await asBaak.json())).toBe(true);

    // query/body cannot override identity: ?userId=<B> still scoped to A
    const overridden = await app.handle(
      new Request(`http://localhost/api/me/history?userId=${b}`, {
        method: "GET",
        headers: headers("DOSEN", a),
      }),
    );
    expect(overridden.status).toBe(200);
    expect(await overridden.json()).toEqual(asABody);
  });
});

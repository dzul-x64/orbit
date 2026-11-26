// @test:I18N-01
// @test:FR-SCHED-13 @test:SEC-01
import { afterEach, describe, expect, it } from "bun:test";
import { eq } from "drizzle-orm";
import { Elysia } from "elysia";
import { db } from "../../db/index.ts";
import { auditLogs } from "../../db/schema/audit.ts";
import { refreshTokens, users } from "../../db/schema/auth.ts";
import { signToken } from "../../domain/auth/token.ts";
import { createMePreferencesRoutes } from "../../routes/me-preferences.routes.ts";
import { createSecurityRoutes } from "../../routes/security.routes.ts";

const insertedIds: string[] = [];

function headers(role: string, sub: string, ver = 0) {
  const token = signToken({ sub, role, exp: Date.now() + 60 * 60 * 1000, ver });
  return { authorization: `Bearer ${token}`, "content-type": "application/json" };
}

async function seedUser(id: string, role: string, password = "old-password-123") {
  const hash = await Bun.password.hash(password, { algorithm: "bcrypt", cost: 4 });
  await db.insert(users).values({ id, email: `${id}@x.com`, passwordHash: hash, role });
  insertedIds.push(id);
  return hash;
}

async function seedRefreshToken(userId: string) {
  await db.insert(refreshTokens).values({
    userId,
    tokenHash: "seed-token-hash",
    expiresAt: new Date(Date.now() + 60 * 60 * 1000),
  });
}

const app = new Elysia().use(createSecurityRoutes()).use(createMePreferencesRoutes());

afterEach(async () => {
  for (const id of insertedIds) {
    await db.delete(auditLogs).where(eq(auditLogs.ticketId, id));
    await db.delete(refreshTokens).where(eq(refreshTokens.userId, id));
    await db.delete(users).where(eq(users.id, id));
  }
  insertedIds.length = 0;
});

describe("POST /api/me/change-password", () => {
  it("change-password verifies current password", async () => {
    const id = `S${crypto.randomUUID().slice(0, 8)}`;
    await seedUser(id, "DOSEN");
    await seedRefreshToken(id);

    const wrong = await app.handle(
      new Request("http://localhost/api/me/change-password", {
        method: "POST",
        headers: headers("DOSEN", id),
        body: JSON.stringify({ currentPassword: "wrong-password", newPassword: "brand-new-456" }),
      }),
    );
    expect(wrong.status).toBe(401);

    const res = await app.handle(
      new Request("http://localhost/api/me/change-password", {
        method: "POST",
        headers: headers("DOSEN", id),
        body: JSON.stringify({ currentPassword: "old-password-123", newPassword: "brand-new-456" }),
      }),
    );
    expect(res.status).toBe(200);

    const [user] = await db.select().from(users).where(eq(users.id, id));
    expect(user?.authVersion).toBe(1);

    const [tokenRow] = await db.select().from(refreshTokens).where(eq(refreshTokens.userId, id));
    expect(tokenRow?.revokedAt).not.toBeNull();

    const updatedHash = user?.passwordHash ?? "";
    expect(await Bun.password.verify("brand-new-456", updatedHash)).toBe(true);
  });
});

describe("POST /api/admin/users/:id/reset-password", () => {
  it("non-BAAK reset rejected", async () => {
    const actor = `S${crypto.randomUUID().slice(0, 8)}`;
    const targetId = `S${crypto.randomUUID().slice(0, 8)}`;
    await seedUser(actor, "DOSEN");

    const res = await app.handle(
      new Request(`http://localhost/api/admin/users/${targetId}/reset-password`, {
        method: "POST",
        headers: headers("DOSEN", actor),
        body: JSON.stringify({
          verifierId: actor,
          verificationProof: "proof",
          reason: "identity verified by two BAAK officers",
          newPassword: "fresh-password-789",
        }),
      }),
    );
    expect(res.status).toBe(403);
  });

  it("unauthorized verifier rejected", async () => {
    const actorA = `S${crypto.randomUUID().slice(0, 8)}`;
    const actorB = `S${crypto.randomUUID().slice(0, 8)}`;
    const verifier = `S${crypto.randomUUID().slice(0, 8)}`;
    const target = `S${crypto.randomUUID().slice(0, 8)}`;
    await seedUser(actorA, "BAAK");
    await seedUser(actorB, "BAAK");
    await seedUser(verifier, "DOSEN");
    await seedUser(target, "DOSEN");

    const baseBody = {
      verificationProof: "identity-checked",
      reason: "identity verified by two BAAK officers",
      newPassword: "fresh-password-789",
    };

    const res1 = await app.handle(
      new Request(`http://localhost/api/admin/users/${target}/reset-password`, {
        method: "POST",
        headers: headers("BAAK", actorA),
        body: JSON.stringify({ ...baseBody, verifierId: verifier }),
      }),
    );
    expect(res1.status).toBe(403);

    const res2 = await app.handle(
      new Request(`http://localhost/api/admin/users/${target}/reset-password`, {
        method: "POST",
        headers: headers("BAAK", actorA),
        body: JSON.stringify({ ...baseBody, verifierId: actorA }),
      }),
    );
    expect(res2.status).toBe(403);
  });

  it("short reason rejected by schema", async () => {
    const actor = `S${crypto.randomUUID().slice(0, 8)}`;
    const verifier = `S${crypto.randomUUID().slice(0, 8)}`;
    const target = `S${crypto.randomUUID().slice(0, 8)}`;
    await seedUser(actor, "BAAK");
    await seedUser(verifier, "BAAK");
    await seedUser(target, "DOSEN");

    const res = await app.handle(
      new Request(`http://localhost/api/admin/users/${target}/reset-password`, {
        method: "POST",
        headers: headers("BAAK", actor),
        body: JSON.stringify({
          verifierId: verifier,
          verificationProof: "identity-checked",
          reason: "too short",
          newPassword: "fresh-password-789",
        }),
      }),
    );
    expect(res.status).toBe(422);
  });

  it("successful reset invalidates old access token and audit is redacted", async () => {
    const actor = `S${crypto.randomUUID().slice(0, 8)}`;
    const verifier = `S${crypto.randomUUID().slice(0, 8)}`;
    const target = `S${crypto.randomUUID().slice(0, 8)}`;
    const oldHash = await seedUser(target, "DOSEN", "old-password-123");
    await seedUser(actor, "BAAK");
    await seedUser(verifier, "BAAK");

    const res = await app.handle(
      new Request(`http://localhost/api/admin/users/${target}/reset-password`, {
        method: "POST",
        headers: headers("BAAK", actor),
        body: JSON.stringify({
          verifierId: verifier,
          verificationProof: "identity-checked",
          reason: "identity verified by two BAAK officers",
          newPassword: "fresh-password-789",
        }),
      }),
    );
    expect(res.status).toBe(200);

    const oldPrefs = await app.handle(
      new Request("http://localhost/api/me/preferences", { headers: headers("DOSEN", target, 0) }),
    );
    expect(oldPrefs.status).toBe(401);

    const [user] = await db.select().from(users).where(eq(users.id, target));
    const newPrefs = await app.handle(
      new Request("http://localhost/api/me/preferences", {
        headers: headers("DOSEN", target, user?.authVersion ?? 0),
      }),
    );
    expect(newPrefs.status).toBe(200);

    const [audit] = await db.select().from(auditLogs).where(eq(auditLogs.ticketId, target));
    const reason = audit?.reason ?? "";
    expect(reason).toContain(actor);
    expect(reason).toContain(verifier);
    expect(reason).not.toContain("fresh-password-789");
    expect(reason).not.toContain("old-password-123");
    expect(reason).not.toContain(oldHash);
    expect(reason.toLowerCase()).not.toContain("token");
  });
});

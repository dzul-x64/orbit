// @impl:FR-SCHED-13 @impl:SEC-01

import { and, eq, isNull } from "drizzle-orm";
import { db } from "../db/index.ts";
import { auditLogs } from "../db/schema/audit.ts";
import { refreshTokens, users } from "../db/schema/auth.ts";

export interface ResetInput {
  actorId: string;
  verifierId: string;
  reason: string;
  newPassword: string;
  targetUserId: string;
}

export interface ResetResult {
  userId: string;
  authVersion: number;
  auditId: string;
}

export async function changePassword(
  userId: string,
  currentPassword: string,
  newPassword: string,
): Promise<boolean> {
  const [user] = await db.select().from(users).where(eq(users.id, userId));
  if (!user) {
    throw new Error("User not found");
  }

  const valid = await Bun.password.verify(currentPassword, user.passwordHash);
  if (!valid) {
    throw new Error("Invalid current password");
  }

  const passwordHash = await Bun.password.hash(newPassword);

  await db
    .update(users)
    .set({ passwordHash, authVersion: user.authVersion + 1 })
    .where(eq(users.id, userId));

  await db
    .update(refreshTokens)
    .set({ revokedAt: new Date() })
    .where(and(eq(refreshTokens.userId, userId), isNull(refreshTokens.revokedAt)));

  return true;
}

export async function resetPasswordByAdmin(input: ResetInput): Promise<ResetResult> {
  const { actorId, verifierId, reason, newPassword, targetUserId } = input;

  const [actor, verifier, target] = await Promise.all([
    db
      .select()
      .from(users)
      .where(eq(users.id, actorId))
      .then((rows) => rows[0]),
    db
      .select()
      .from(users)
      .where(eq(users.id, verifierId))
      .then((rows) => rows[0]),
    db
      .select()
      .from(users)
      .where(eq(users.id, targetUserId))
      .then((rows) => rows[0]),
  ]);

  if (
    !actor ||
    !verifier ||
    actor.role !== "BAAK" ||
    verifier.role !== "BAAK" ||
    actorId === verifierId
  ) {
    throw new Error("Unauthorized reset");
  }

  if (reason.trim().length < 15 || newPassword.length < 8 || !target) {
    throw new Error("Invalid reset request");
  }

  const passwordHash = await Bun.password.hash(newPassword);
  const newVersion = (target.authVersion ?? 0) + 1;

  await db
    .update(users)
    .set({ passwordHash, authVersion: newVersion })
    .where(eq(users.id, targetUserId));

  await db
    .update(refreshTokens)
    .set({ revokedAt: new Date() })
    .where(and(eq(refreshTokens.userId, targetUserId), isNull(refreshTokens.revokedAt)));

  const auditId = crypto.randomUUID();
  await db.insert(auditLogs).values({
    id: auditId,
    ticketId: targetUserId,
    ticketType: "ACCOUNT",
    action: "ADMIN_PASSWORD_RESET",
    reason: `actor=${actorId}; verifier=${verifierId}; reason=${reason.trim()}`,
  });

  return { userId: targetUserId, authVersion: newVersion, auditId };
}

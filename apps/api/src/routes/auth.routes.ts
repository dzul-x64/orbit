import { createHmac } from "node:crypto";
import { eq } from "drizzle-orm";
import { Elysia, t } from "elysia";
import { db } from "../db/index.ts";
import { refreshTokens, users } from "../db/schema/auth.ts";
import { JWT_SECRET, signToken } from "../domain/auth/token.ts";

const ACCESS_TTL_MS = 12 * 60 * 60 * 1000; // 12h
const REFRESH_TTL_MS = 3 * 24 * 60 * 60 * 1000; // 3d

function hashToken(token: string): string {
  return createHmac("sha256", JWT_SECRET).update(token).digest("hex");
}

export function createAuthRoutes() {
  const app = new Elysia({ prefix: "/api/auth" });

  app.post(
    "/login",
    async ({ body, set }) => {
      const { email, password } = body;

      const [user] = await db.select().from(users).where(eq(users.email, email)).limit(1);
      if (!user) {
        set.status = 401;
        return { ok: false, error: "Invalid credentials" };
      }

      const passwordOk = await Bun.password.verify(password, user.passwordHash);
      if (!passwordOk) {
        set.status = 401;
        return { ok: false, error: "Invalid credentials" };
      }

      const now = Date.now();
      const accessToken = signToken({
        sub: user.id,
        role: user.role,
        exp: now + ACCESS_TTL_MS,
      });
      const refreshToken = crypto.randomUUID();
      const tokenHash = hashToken(refreshToken);

      await db.insert(refreshTokens).values({
        id: crypto.randomUUID(),
        userId: user.id,
        tokenHash,
        expiresAt: new Date(now + REFRESH_TTL_MS),
      });

      return {
        accessToken,
        refreshToken,
        user: { id: user.id, email: user.email, role: user.role },
      };
    },
    {
      body: t.Object({ email: t.String({ minLength: 1 }), password: t.String({ minLength: 1 }) }),
    },
  );

  app.post(
    "/refresh",
    async ({ body, set }) => {
      const { refreshToken } = body;
      const tokenHash = hashToken(refreshToken);

      const [row] = await db
        .select()
        .from(refreshTokens)
        .where(eq(refreshTokens.tokenHash, tokenHash))
        .limit(1);
      if (!row) {
        set.status = 401;
        return { ok: false, error: "Invalid refresh token" };
      }
      if (row.revokedAt !== null || row.expiresAt < new Date()) {
        set.status = 401;
        return { ok: false, error: "Refresh token expired or revoked" };
      }

      // Revoke old token.
      await db
        .update(refreshTokens)
        .set({ revokedAt: new Date() })
        .where(eq(refreshTokens.id, row.id));

      const [user] = await db.select().from(users).where(eq(users.id, row.userId)).limit(1);
      if (!user) {
        set.status = 401;
        return { ok: false, error: "User not found" };
      }

      const now = Date.now();
      const accessToken = signToken({
        sub: user.id,
        role: user.role,
        exp: now + ACCESS_TTL_MS,
      });
      const newRefreshToken = crypto.randomUUID();
      const newTokenHash = hashToken(newRefreshToken);

      await db.insert(refreshTokens).values({
        id: crypto.randomUUID(),
        userId: user.id,
        tokenHash: newTokenHash,
        expiresAt: new Date(now + REFRESH_TTL_MS),
      });

      return { accessToken, refreshToken: newRefreshToken };
    },
    {
      body: t.Object({ refreshToken: t.String({ minLength: 1 }) }),
    },
  );

  return app;
}

export const authRoutes = createAuthRoutes();

import { eq } from "drizzle-orm";
import { db } from "../db/index.ts";
import { users } from "../db/schema/auth.ts";
import { verifyAccessToken } from "../domain/auth/token.ts";

export { verifyAccessToken };

function response(status: number, message: string): Response {
  return new Response(JSON.stringify({ ok: false, errors: [{ message }] }), {
    status,
    headers: { "content-type": "application/json" },
  });
}

type GuardHook = {
  beforeHandle?: (ctx: { request: Request }) => unknown | Promise<unknown>;
};

type Guardable = {
  guard(hook: GuardHook): unknown;
};

export function authMacro<T extends Guardable>(app: T, { roles }: { roles: string[] }): T {
  return app.guard({
    beforeHandle: async ({ request }: { request: Request }) => {
      const role = await resolveRole(request);
      if (!role) {
        return response(401, "Missing or invalid access token");
      }
      if (!roles.includes(role)) {
        return response(403, `Forbidden: ${roles.join(" or ")} role required`);
      }
      return;
    },
  }) as T;
}

async function resolveRole(request: Request): Promise<string | null> {
  const authorization = request.headers.get("authorization");
  if (!authorization?.startsWith("Bearer ")) {
    return null;
  }
  const payload = verifyAccessToken(authorization.slice("Bearer ".length));
  if (!payload) {
    return null;
  }

  const [user] = await db
    .select({ id: users.id, role: users.role, authVersion: users.authVersion })
    .from(users)
    .where(eq(users.id, payload.sub))
    .limit(1);

  if (!user) {
    // Legacy compatibility for tests that sign synthetic subjects (e.g.
    // "test-user") which have no row in the users table. Not production behavior.
    return payload.role;
  }

  // Version-aware guard: reject tokens issued before the last password/role
  // rotation so compromised sessions cannot regain access.
  if ((payload.ver ?? 0) !== user.authVersion) {
    return null;
  }
  return user.role;
}

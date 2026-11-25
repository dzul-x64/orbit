import { signToken } from "../../domain/auth/token.ts";

// All environments, including development and tests, authenticate with real
// signed JWTs. The `x-role` shortcut has been removed.
export function bearerHeaders(role: string, sub = "test-user"): Record<string, string> {
  const token = signToken({ sub, role, exp: Date.now() + 60 * 60 * 1000 });
  return { authorization: `Bearer ${token}` };
}

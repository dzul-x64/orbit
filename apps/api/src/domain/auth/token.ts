import { createHmac, timingSafeEqual } from "node:crypto";

// Secret used to sign/verify HMAC access tokens. Must be set via env in
// production; starting without it is fail-fast instead of issuing tokens
// under a predictable fallback. In dev a fallback is kept for local testing.
export const JWT_SECRET = (() => {
  const secret = process.env.JWT_SECRET;
  if (process.env.NODE_ENV === "production" && !secret) {
    throw new Error("JWT_SECRET is required in production");
  }
  return secret ?? "orbit-dev-secret-change-me";
})();

function base64Url(buffer: Buffer): string {
  return buffer.toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function base64UrlDecode(input: string): Buffer {
  let base64 = input.replace(/-/g, "+").replace(/_/g, "/");
  while (base64.length % 4) {
    base64 += "=";
  }
  return Buffer.from(base64, "base64");
}

export type AccessTokenPayload = { sub: string; role: string; exp: number; ver?: number };

export function signToken(payload: {
  sub: string;
  role: string;
  exp: number;
  ver?: number;
}): string {
  const header = base64Url(Buffer.from(JSON.stringify({ alg: "HS256", typ: "JWT" })));
  const body: AccessTokenPayload = { sub: payload.sub, role: payload.role, exp: payload.exp };
  if (payload.ver !== undefined) {
    body.ver = payload.ver;
  }
  const bodyB64 = base64Url(Buffer.from(JSON.stringify(body)));
  const signingInput = `${header}.${bodyB64}`;
  const sig = createHmac("sha256", JWT_SECRET).update(signingInput).digest();
  return `${signingInput}.${base64Url(sig)}`;
}

export function verifyAccessToken(token: string): AccessTokenPayload | null {
  try {
    const [headerB64, bodyB64, sigB64] = token.split(".");
    if (!headerB64 || !bodyB64 || !sigB64) {
      return null;
    }

    const signingInput = `${headerB64}.${bodyB64}`;
    const expected = createHmac("sha256", JWT_SECRET).update(signingInput).digest();
    const given = base64UrlDecode(sigB64);
    if (
      given.length !== expected.length ||
      !timingSafeEqual(new Uint8Array(expected), new Uint8Array(given))
    ) {
      return null;
    }

    const payload = JSON.parse(
      Buffer.from(bodyB64, "base64url").toString("utf8"),
    ) as AccessTokenPayload;
    if (
      typeof payload.sub !== "string" ||
      typeof payload.role !== "string" ||
      typeof payload.exp !== "number"
    ) {
      return null;
    }
    if (payload.ver !== undefined && !Number.isFinite(payload.ver)) {
      return null;
    }
    if (Date.now() >= payload.exp) {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}

import { createHmac, timingSafeEqual } from "node:crypto";
import { env } from "../../config/env.js";

const HEADER = Buffer.from(
  JSON.stringify({ alg: "HS256", typ: "JWT" }),
).toString("base64url");

function sign(data: string): string {
  return createHmac("sha256", env.jwtSecret).update(data).digest("base64url");
}
export function signAccessToken(userId: string, ttlSeconds = 15 * 60): string {
  const now = Math.floor(Date.now() / 1000);
  const payload = Buffer.from(
    JSON.stringify({ sub: userId, iat: now, exp: now + ttlSeconds }),
  ).toString("base64url");

  return `${HEADER}.${payload}.${sign(`${HEADER}.${payload}`)}`;
}

export function verifyAccessToken(token: string): { sub: string } | null {
  const [header, payload, signature] = token.split(".");
  if (header !== HEADER || !payload || !signature) return null;

  const expected = Buffer.from(sign(`${header}.${payload}`));
  const actual = Buffer.from(signature);
  if (expected.length !== actual.length || !timingSafeEqual(expected, actual))
    return null;
  try {
    const claims = JSON.parse(
      Buffer.from(payload, "base64url").toString("utf8"),
    );
    if (typeof claims.sub !== "string" || typeof claims.exp !== "number")
      return null;
    if (claims.exp < Math.floor(Date.now() / 1000)) return null;
    return { sub: claims.sub };
  } catch {
    return null;
  }
}

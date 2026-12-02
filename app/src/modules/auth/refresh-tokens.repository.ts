import { createHash, randomBytes } from "node:crypto";
import { pool } from "../../db/pool.js";
import { uuidv7 } from "../../lib/ids.js";

const TTL_DAYS = 30;
const hashToken = (token: string) =>
  createHash("sha256").update(token).digest("hex");

export async function createRefreshToken(userId: string): Promise<string> {
  const token = randomBytes(32).toString("base64url");

  await pool.query(
    `INSERT INTO refresh_tokens (id, user_id, token_hash, expire_at) VALUES ($1, $2, $3, now() + make_interval(days => $4))`,
    [uuidv7(), userId, hashToken(token), TTL_DAYS],
  );
  return token;
}
type ConsumeResult =
  | { status: "ok"; userId: string }
  | { status: "reused"; userId: string }
  | { status: "invalid" };

export async function consumeRefreshToken(
  token: string,
): Promise<ConsumeResult> {
  const hash = hashToken(token);
  const used = await pool.query<{ user_id: string }>(
    `UPDATE refresh_tokens SET revoked_at = now()
     WHERE token_hash = $1 AND revoked_at IS NULL AND expires_at > now()
     RETURNING user_id`,
    [hash],
  );
  const row = used.rows[0];
  if (row) return { status: "ok", userId: row.user_id };

  const old = await pool.query<{ user_id: string }>(
    "SELECT user_id FROM refresh_tokens WHERE token_hash = $1 AND revoked_at IS NOT NULL",
    [hash],
  );
  const oldRow = old.rows[0];
  return oldRow
    ? { status: "reused", userId: oldRow.user_id }
    : { status: "invalid" };
}

export async function revokeAllForUser(userId: string) {
  await pool.query(
    "UPDATE refresh_tokens SET revoked_at = now() WHERE user_id = $1 AND revoked_at IS NULL",
    [userId],
  );
}

export async function revokeToken(token: string) {
  await pool.query(
    "UPDATE refresh_tokens SET revoked_at = now() WHERE token_hash = $1 AND revoked_at IS NULL",
    [hashToken(token)],
  );
}

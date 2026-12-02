import { HttpError } from "../../lib/http-error.js";
import { uuidv7 } from "../../lib/ids.js";
import { hashPassword, verifyPassword } from "./password.js";
import { signAccessToken } from "./jwt.js";
import * as users from "../users/users.repository.js";
import * as refreshTokens from "./refresh-tokens.repository.js";

const dummyHash = hashPassword("placeholder-for-timing");

async function issueTokens(userId: string) {
  return {
    accessToken: signAccessToken(userId),
    refreshToken: await refreshTokens.createRefreshToken(userId),
  };
}
export async function signup(
  email: string,
  password: string,
  displayName: string,
) {
  const id = uuidv7();
  const passwordHash = await hashPassword(password);
  try {
    await users.insertUser({ id, email, passwordHash, displayName });
  } catch (err) {
    if ((err as { code?: string }).code === "23505") {
      throw new HttpError(409, "Email already registered", "EMAIL_TAKEN");
    }
    throw err;
  }
  return { userId: id, ...(await issueTokens(id)) };
}

export async function login(email: string, password: string) {
  const user = await users.findUserByEmail(email);
  const ok = await verifyPassword(
    password,
    user?.password_hash ?? (await dummyHash),
  );
  if (!user || !ok) {
    throw new HttpError(
      401,
      "Invalid email or password",
      "INVALID_CREDENTIALS",
    );
  }
  return { userId: user.id, ...(await issueTokens(user.id)) };
}

export async function refresh(token: string | undefined) {
  if (!token) throw new HttpError(401, "No refresh token", "NO_REFRESH_TOKEN");

  const result = await refreshTokens.consumeRefreshToken(token);
  if (result.status === "reused") {
    await refreshTokens.revokeAllForUser(result.userId);
    throw new HttpError(
      401,
      "Session revoked, please log in again",
      "TOKEN_REUSED",
    );
  }
  if (result.status === "invalid") {
    throw new HttpError(401, "Invalid refresh token", "INVALID_REFRESH_TOKEN");
  }
  return issueTokens(result.userId);
}

export async function logout(token: string | undefined) {
  if (token) await refreshTokens.revokeToken(token);
}

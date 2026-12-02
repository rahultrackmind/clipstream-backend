//This is the JWT trade-off in action: no database query, just a signature check. That makes it fast and lets any server instance verify any token,

import type { RequestHandler } from "express";
import { HttpError } from "../lib/http-error.js";
import { verifyAccessToken } from "../modules/auth/jwt.js";

export const requireAuth: RequestHandler = (req, _res, next) => {
  const token: string | undefined = req.cookies?.access_token;
  const claims = token ? verifyAccessToken(token) : null;
  if (!claims)
    return next(new HttpError(401, "Not authenticated", "UNAUTHENTICATED"));
  req.userId = claims.sub;
  next();
};

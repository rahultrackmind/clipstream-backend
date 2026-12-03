import { Router } from "express";
import { requireAuth } from "../../middleware/require-auth.js";
import { HttpError } from "../../lib/http-error.js";
import { env } from "../../config/env.js";
import { saveUploadToTemp } from "./uploads.service.js";

export const uploadsRouter = Router();

uploadsRouter.post("/raw", requireAuth, async (req, res) => {
  const declared = Number(req.headers["content-length"] ?? 0);
  if (declared > env.maxUploadBytes) {
    throw new HttpError(413, "File too large", "FILE_TOO_LARGE");
  }
  const result = await saveUploadToTemp(req, env.maxUploadBytes);
  res
    .status(201)
    .json({ id: result.id, bytes: result.bytes, sha256: result.sha256 });
});

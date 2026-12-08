import { Router } from "express";
import { z } from "zod";
import { env } from "../../config/env";
import { HttpError } from "../../lib/http-error";
import { parse } from "../../lib/validate";
import { findReadyVideo } from "../videos/videos.repository";

const mediaUrl = (key: string | null) =>
  key ? `${env.publicMediaBaseUrl}/${key}` : null;
export const watchRouter = Router();

watchRouter.get("/:id", async (req, res) => {
  const { id } = parse(z.object({ id: z.uuid() }), req.params);
  const v = await findReadyVideo(id);
  if (!v || !v.hls_master_key)
    throw new HttpError(404, "Video not found", "NOT_FOUND");

  res.set("Cache-Control", "public, max-age=60");
  res.json({
    id: v.id,
    title: v.title,
    description: v.description,
    durationSeconds: v.duration_seconds,
    publishedAt: v.published_at,
    thumbnailUrl: mediaUrl(v.thumbnail_key),
    hlsUrl: mediaUrl(v.hls_master_key),
  });
});

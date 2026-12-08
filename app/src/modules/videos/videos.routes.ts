import { Router } from "express";
import { z } from "zod";
import { parse } from "../../lib/validate.js";
import { requireAuth } from "../../middleware/require-auth.js";
import * as service from "./videos.service.js";
import { findOwnedVideo } from "./videos.repository.js";
import { HttpError } from "../../lib/http-error.js";
import { subscribeToVideo } from "../../realtime/progress-hub.js";

const createSchema = z.object({
  title: z.string().trim().min(1).max(200),
  sizeBytes: z.number().int().positive(),
  contentType: z.string(),
});
const partsSchema = z.object({
  partNumbers: z.array(z.number().int().positive()).min(1).max(100),
});
const idParam = z.object({ id: z.uuid() });

export const videosRouter = Router();
videosRouter.use(requireAuth);
videosRouter.post("/", async (req, res) => {
  const body = parse(createSchema, req.body);
  res.status(201).json(await service.createUpload(req.userId!, body));
});

videosRouter.post("/:id/upload/part-urls", async (req, res) => {
  const { id } = parse(idParam, req.params);
  const { partNumbers } = parse(partsSchema, req.body);
  res.json(await service.presignParts(req.userId!, id, partNumbers));
});

videosRouter.get("/:id/upload", async (req, res) => {
  const { id } = parse(idParam, req.params);
  res.json(await service.uploadStatus(req.userId!, id));
});

videosRouter.post("/:id/upload/complete", async (req, res) => {
  const { id } = parse(idParam, req.params);
  res.json(await service.completeUpload(req.userId!, id));
});

videosRouter.delete("/:id/upload", async (req, res) => {
  const { id } = parse(idParam, req.params);
  await service.abortUpload(req.userId!, id);
  res.status(204).end();
});
videosRouter.get("/:id/events", async (req, res) => {
  const { id } = parse(idParam, req.params);
  const video = await findOwnedVideo(id, req.userId!);
  if (!video) throw new HttpError(404, "Video not found", "NOT_FOUND");

  res.writeHead(200, {
    "Content-Type": "text/event-stream",
    "Cache-Control": "no-cache",
    "X-Accel-Buffering": "no",
  });
  const send = (event: string, data: unknown) =>
    res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
  send("status", { status: video.status });

  const unsubscribe = subscribeToVideo(id, (msg) => {
    const { kind, ...data } = msg;
    send(String(kind), data);
  });
  const heartbeat = setInterval(() => res.write(": ping\n\n"), 15_000);

  req.on("close", () => {
    clearInterval(heartbeat);
    unsubscribe();
  });
});

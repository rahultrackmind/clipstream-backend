import express from "express";
import cookieParser from "cookie-parser";
import { authRouter } from "./src/modules/auth/auth.routes.js";
import { notFound } from "./src/middleware/not-found.js";
import { errorHandler } from "./src/middleware/error-handler.js";
import { pool } from "./src/db/pool.js";
import { requestLogger } from "./src/middleware/request-logger.js";
import { uploadsRouter } from "./src/modules/uploads/uploads.routes.js";
import { videosRouter } from "./src/modules/videos/videos.routes.js";

export function createApp() {
  const app = express();

  app.use(requestLogger);
  app.use(express.json({ limit: "1mb" }));
  app.use(cookieParser());

  app.get("/health", (_req, res) => {
    res.json({ ok: true, uptime: process.uptime() });
  });

  app.get("/health/db", async (_req, res) => {
    await pool.query("SELECT 1");
    res.json({ ok: true, database: "reachable" });
  });
  app.use("/auth", authRouter);
  app.use("/videos", videosRouter);
  app.use(notFound);
  app.use(errorHandler);
  return app;
}

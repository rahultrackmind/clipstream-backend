import express from "express";
import { requestLogger } from "./src/middleware/request-logger";
import { pool } from "./src/db/pool";
import { notFound } from "./src/middleware/not-found";
import { errorHandler } from "./src/middleware/error-handler";
import cookieParser from "cookie-parser";
import { authRouter } from "./src/modules/auth/auth.routes";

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

  app.use(notFound);
  app.use(errorHandler);
  return app;
}

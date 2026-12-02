import { Router } from "express";
import { z } from "zod";
import { parse } from "../../lib/validate.js";
import { requireAuth } from "../../middleware/require-auth.js";
import { findUserById } from "../users/users.repository.js";
import * as auth from "./auth.service.js";
import { clearAuthCookies, setAuthCookies } from "./cookies.js";

const signupSchema = z.object({
  email: z.email(),
  password: z.string().min(8).max(128),
  displayName: z.string().trim().min(1).max(50),
});

const loginSchema = z.object({
  email: z.email(),
  password: z.string().min(1).max(128),
});

export const authRouter = Router();

authRouter.post("/signup", async (req, res) => {
  const body = parse(signupSchema, req.body);
  const { userId, accessToken, refreshToken } = await auth.signup(
    body.email,
    body.password,
    body.displayName,
  );
  setAuthCookies(res, accessToken, refreshToken);
  res.status(201).json({ id: userId });
});

authRouter.post("/login", async (req, res) => {
  const body = parse(loginSchema, req.body);
  const { userId, accessToken, refreshToken } = await auth.login(
    body.email,
    body.password,
  );
  setAuthCookies(res, accessToken, refreshToken);
  res.json({ id: userId });
});

authRouter.post("/refresh", async (req, res) => {
  const { accessToken, refreshToken } = await auth.refresh(
    req.cookies?.refresh_token,
  );
  setAuthCookies(res, accessToken, refreshToken);
  res.json({ ok: true });
});

authRouter.post("/logout", async (req, res) => {
  await auth.logout(req.cookies?.refresh_token);
  clearAuthCookies(res);
  res.status(204).end();
});

authRouter.get("/me", requireAuth, async (req, res) => {
  res.json(await findUserById(req.userId!));
});

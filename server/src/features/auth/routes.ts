import { Router } from "express";
import { z } from "zod";
import { HttpError } from "../../shared/errors";
import {
  clearedSessionCookie,
  createSession,
  createUser,
  deleteSession,
  findUserByEmail,
  getSessionUser,
  sessionCookie,
  verifyPassword,
} from "./store";
import { asyncRoute } from "../../shared/asyncRoute";

const registerSchema = z.object({
  fullName: z.string().trim().min(1).max(100),
  email: z.string().trim().email().max(254).transform((value) => value.toLowerCase()),
  password: z.string().min(8).max(200),
});

const loginSchema = z.object({
  email: z.string().trim().email().max(254).transform((value) => value.toLowerCase()),
  password: z.string().min(1).max(200),
});

function parsed<T>(schema: z.ZodType<T>, body: unknown): T {
  const result = schema.safeParse(body);
  if (!result.success) throw new HttpError(400, result.error.issues[0]?.message ?? "Invalid account data.");
  return result.data;
}

const router = Router();

router.get("/me", asyncRoute(async (req, res) => {
  res.json({ user: await getSessionUser(req.headers.cookie) });
}));

router.post("/register", asyncRoute(async (req, res) => {
  const input = parsed(registerSchema, req.body);
  if (await findUserByEmail(input.email)) {
    throw new HttpError(409, "An account with that email already exists.");
  }
  const user = await createUser(input.fullName, input.email, input.password);
  const session = await createSession(user.id);
  res.setHeader("Set-Cookie", sessionCookie(session.token, session.expiresAt));
  res.status(201).json({ user });
}));

router.post("/login", asyncRoute(async (req, res) => {
  const input = parsed(loginSchema, req.body);
  const account = await findUserByEmail(input.email);
  if (!account || !verifyPassword(input.password, account.password_hash)) {
    throw new HttpError(401, "Email or password is incorrect.");
  }
  const session = await createSession(account.id);
  res.setHeader("Set-Cookie", sessionCookie(session.token, session.expiresAt));
  res.json({
    user: {
      id: account.id,
      fullName: account.full_name,
      email: account.email,
      isAdmin: account.role === "admin",
    },
  });
}));

router.post("/logout", asyncRoute(async (req, res) => {
  await deleteSession(req.headers.cookie);
  res.setHeader("Set-Cookie", clearedSessionCookie());
  res.json({ user: null });
}));

export default router;

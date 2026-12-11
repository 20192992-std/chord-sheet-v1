import crypto from "node:crypto";
import type { AuthUser } from "../../../../shared/types";
import { db } from "../../infrastructure/database/db";
import { HttpError } from "../../shared/errors";

const SESSION_DAYS = 30;
const COOKIE_NAME = "chord_sheet_session";

interface UserRow {
  id: number;
  full_name: string;
  email: string;
  password_hash: string;
  role: "admin" | "user";
}

function publicUser(row: Pick<UserRow, "id" | "full_name" | "email" | "role">): AuthUser {
  return { id: row.id, fullName: row.full_name, email: row.email, isAdmin: row.role === "admin" };
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `scrypt$${salt}$${derived}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [scheme, salt, hash] = stored.split("$");
  if (scheme !== "scrypt" || !salt || !hash) return false;
  const candidate = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(hash, "hex");
  return expected.length === candidate.length && crypto.timingSafeEqual(candidate, expected);
}

export async function createUser(
  fullName: string,
  email: string,
  password: string,
): Promise<AuthUser> {
  const result = await db.query<UserRow>(
    `INSERT INTO users (full_name, email, password_hash, created_at)
     VALUES ($1, $2, $3, $4)
     RETURNING id, full_name, email, password_hash, role`,
    [fullName, email, hashPassword(password), new Date().toISOString()],
  );
  return publicUser(result.rows[0]);
}

export async function findUserByEmail(email: string): Promise<UserRow | undefined> {
  const result = await db.query<UserRow>(
    "SELECT id, full_name, email, password_hash, role FROM users WHERE email = $1",
    [email],
  );
  return result.rows[0];
}

export async function getUserById(id: number): Promise<AuthUser | null> {
  const result = await db.query<UserRow>(
    "SELECT id, full_name, email, password_hash, role FROM users WHERE id = $1",
    [id],
  );
  const row = result.rows[0];
  return row ? publicUser(row) : null;
}

function tokenHash(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

export async function createSession(
  userId: number,
): Promise<{ token: string; expiresAt: Date }> {
  const token = crypto.randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000);
  await db.query(
    `INSERT INTO sessions (token_hash, user_id, expires_at, created_at)
     VALUES ($1, $2, $3, $4)`,
    [tokenHash(token), userId, expiresAt.toISOString(), new Date().toISOString()],
  );
  return { token, expiresAt };
}

export async function getSessionUser(
  cookieHeader: string | undefined,
): Promise<AuthUser | null> {
  const token = readCookie(cookieHeader, COOKIE_NAME);
  if (!token) return null;

  const result = await db.query<UserRow>(
    `SELECT u.id, u.full_name, u.email, u.role, u.password_hash
     FROM sessions s JOIN users u ON u.id = s.user_id
     WHERE s.token_hash = $1 AND s.expires_at > $2`,
    [tokenHash(token), new Date().toISOString()],
  );
  const row = result.rows[0];
  return row ? publicUser(row) : null;
}

export async function deleteSession(cookieHeader: string | undefined): Promise<void> {
  const token = readCookie(cookieHeader, COOKIE_NAME);
  if (!token) return;
  await db.query("DELETE FROM sessions WHERE token_hash = $1", [tokenHash(token)]);
}

export function readCookie(cookieHeader: string | undefined, name: string): string | null {
  if (!cookieHeader) return null;
  for (const part of cookieHeader.split(";")) {
    const [key, ...rest] = part.trim().split("=");
    if (key === name) return decodeURIComponent(rest.join("="));
  }
  return null;
}

export function sessionCookie(token: string, expiresAt: Date): string {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return `${COOKIE_NAME}=${encodeURIComponent(token)}; HttpOnly; Path=/; SameSite=Lax; Expires=${expiresAt.toUTCString()}${secure}`;
}

export function clearedSessionCookie(): string {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return `${COOKIE_NAME}=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0${secure}`;
}

export async function requireUser(req: {
  headers: { cookie?: string };
}): Promise<AuthUser> {
  const user = await getSessionUser(req.headers.cookie);
  if (!user) throw new HttpError(401, "Sign in to continue.");
  return user;
}

import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { db, hash, timestamp, transaction, uid } from "./db";
import { AppError, requireValue } from "./errors";
import type { Profile } from "../lib/types";

const credentials = z.object({
  email: z
    .string()
    .email()
    .max(254)
    .transform((s) => s.trim().toLowerCase()),
  password: z.string().min(10).max(200),
  name: z.string().trim().min(1).max(100).optional(),
});
const attempts = new Map<string, { count: number; until: number }>();
export function authStatus() {
  return {
    setup: !db().prepare("SELECT id FROM users LIMIT 1").get(),
    allowSignup: process.env.RAKIT_ALLOW_SIGNUP === "true",
  };
}
function passwordHash(password: string) {
  const salt = randomBytes(16).toString("hex");
  return `${salt}:${scryptSync(password, salt, 64).toString("hex")}`;
}
function checkPassword(password: string, stored: string) {
  const [salt, key] = stored.split(":");
  return timingSafeEqual(
    scryptSync(password, salt, 64),
    Buffer.from(key, "hex"),
  );
}
export function signIn(raw: unknown, register: boolean) {
  const input = credentials.parse(raw);
  if (attempts.size > 5000)
    for (const [key, value] of attempts) {
      if (value.until < Date.now() || attempts.size > 5000)
        attempts.delete(key);
    }
  const limit = attempts.get(input.email);
  if (limit && limit.until > Date.now() && limit.count >= 8)
    throw new AppError(
      429,
      "Terlalu banyak percobaan. Coba lagi dalam 15 menit.",
    );
  let profile: Profile;
  if (register) {
    requireValue(input.name, "Nama wajib diisi.");
    profile = transaction(() => {
      requireValue(
        authStatus().setup || process.env.RAKIT_ALLOW_SIGNUP === "true",
        "Registrasi baru dinonaktifkan oleh pemilik server.",
        403,
      );
      requireValue(
        !db().prepare("SELECT id FROM users WHERE email=?").get(input.email),
        "Email sudah terdaftar.",
        409,
      );
      const user = { id: uid(), email: input.email, name: input.name! };
      db()
        .prepare("INSERT INTO users(id,email,name,password) VALUES(?,?,?,?)")
        .run(user.id, user.email, user.name, passwordHash(input.password));
      return user;
    });
  } else {
    const user = db()
      .prepare("SELECT * FROM users WHERE email=?")
      .get(input.email) as
      | { id: string; email: string; name: string; password: string }
      | undefined;
    if (!user || !checkPassword(input.password, user.password)) {
      attempts.set(input.email, {
        count: limit && limit.until > Date.now() ? limit.count + 1 : 1,
        until: Date.now() + 900_000,
      });
      throw new AppError(401, "Email atau password salah.");
    }
    profile = { id: user.id, email: user.email, name: user.name };
  }
  attempts.delete(input.email);
  const token = randomBytes(32).toString("base64url");
  db().prepare("DELETE FROM sessions WHERE expires<?").run(Date.now());
  db()
    .prepare("INSERT INTO sessions VALUES(?,?,?)")
    .run(hash(token), profile.id, Date.now() + 7 * 86400_000);
  return { profile, token };
}
export function authenticate(request: Request): Profile {
  const authorization = request.headers.get("authorization");
  let row;
  if (authorization?.startsWith("Bearer ")) {
    row = db()
      .prepare(
        "SELECT u.id,u.name,u.email FROM users u JOIN tokens t ON t.user_id=u.id WHERE t.hash=?",
      )
      .get(hash(authorization.slice(7)));
  } else {
    const token = /(?:^|;\s*)rakit_session=([^;]+)/.exec(
      request.headers.get("cookie") || "",
    )?.[1];
    if (token)
      row = db()
        .prepare(
          "SELECT u.id,u.name,u.email FROM users u JOIN sessions s ON s.user_id=u.id WHERE s.hash=? AND s.expires>?",
        )
        .get(hash(token), Date.now());
  }
  requireValue(row, "Silakan masuk ke workspace.", 401);
  return row as Profile;
}
export function sessionCookie(token: string, clear = false) {
  const secure = process.env.RAKIT_ORIGIN?.startsWith("https://")
    ? "; Secure"
    : "";
  return `rakit_session=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${clear ? 0 : 604800}${secure}`;
}
export function logout(request: Request) {
  const token = /(?:^|;\s*)rakit_session=([^;]+)/.exec(
    request.headers.get("cookie") || "",
  )?.[1];
  if (token) db().prepare("DELETE FROM sessions WHERE hash=?").run(hash(token));
}
export function createToken(userId: string, name: string) {
  const token = `rakit_${randomBytes(32).toString("base64url")}`;
  db()
    .prepare("INSERT INTO tokens VALUES(?,?,?,?)")
    .run(hash(token), userId, name, timestamp());
  return token;
}

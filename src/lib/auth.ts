import "server-only";

import { cookies } from "next/headers";
import { errors, jwtVerify, SignJWT } from "jose";

const SESSION_COOKIE = "forma_session";
const DEFAULT_SESSION_DURATION_SECONDS = 60 * 60 * 24;
const REMEMBERED_SESSION_DURATION_SECONDS = 60 * 60 * 24 * 30;

export type SessionUser = {
  id: string;
  username: string;
  role?: "admin" | "user";
};

function getAuthSecret() {
  const secret = process.env.AUTH_SECRET;
  if (!secret || Buffer.byteLength(secret) < 32) {
    throw new Error("AUTH_SECRET must contain at least 32 bytes");
  }
  return new TextEncoder().encode(secret);
}

export async function createSession(
  user: SessionUser,
  remember = false,
) {
  const duration = remember
    ? REMEMBERED_SESSION_DURATION_SECONDS
    : DEFAULT_SESSION_DURATION_SECONDS;
  const role = user.role ?? (user.username === "admin" ? "admin" : "user");
  const token = await new SignJWT({ username: user.username, role })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(user.id)
    .setIssuedAt()
    .setExpirationTime(`${duration}s`)
    .sign(getAuthSecret());

  const cookieStore = await cookies();
  const options = {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
  } as const;
  if (remember) {
    cookieStore.set(SESSION_COOKIE, token, { ...options, maxAge: duration });
  } else {
    cookieStore.set(SESSION_COOKIE, token, options);
  }
}

export async function getSessionUser(): Promise<SessionUser | null> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;

  const secret = getAuthSecret();
  try {
    const { payload } = await jwtVerify(token, secret);
    if (typeof payload.sub !== "string" || typeof payload.username !== "string") {
      return null;
    }

    return { id: payload.sub, username: payload.username, role: payload.role === "admin" ? "admin" : "user" };
  } catch (error) {
    if (error instanceof errors.JOSEError) return null;
    throw error;
  }
}

export function isAdminUser(user: SessionUser | null | undefined) {
  return user?.role === "admin" && user.username === "admin";
}

export async function clearSession() {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
    maxAge: 0,
  });
}

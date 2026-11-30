import "server-only";
import bcrypt from "bcryptjs";
import { SignJWT, jwtVerify } from "jose";
import { ObjectId } from "mongodb";
import { cookies } from "next/headers";
import { getDb } from "./mongodb";
import type { UserPublic } from "@/types/song";

export const SESSION_COOKIE_NAME = "cb_session";
const SESSION_DURATION_SECONDS = 60 * 60 * 24 * 7; // 7 days

type SessionClaims = {
  sub: string;
  email: string;
  name: string;
  ver: number;
};

function getJwtSecret(): Uint8Array {
  const secret = process.env.AUTH_SECRET?.trim();
  if (!secret || secret.length < 16) {
    if (process.env.NODE_ENV === "production") {
      throw new Error(
        "AUTH_SECRET environment variable must be set to at least 16 characters in production."
      );
    }
    return new TextEncoder().encode("dev-only-insecure-secret-change-me-32chars");
  }
  return new TextEncoder().encode(secret);
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 12);
}

export async function verifyPassword(
  password: string,
  passwordHash: string
): Promise<boolean> {
  return bcrypt.compare(password, passwordHash);
}

export async function signSessionToken(claims: SessionClaims): Promise<string> {
  const secret = getJwtSecret();
  return new SignJWT({
    email: claims.email,
    name: claims.name,
    ver: claims.ver,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(claims.sub)
    .setIssuedAt()
    .setExpirationTime(`${SESSION_DURATION_SECONDS}s`)
    .sign(secret);
}

export async function verifySessionToken(
  token: string
): Promise<SessionClaims | null> {
  try {
    const secret = getJwtSecret();
    const { payload } = await jwtVerify(token, secret, {
      algorithms: ["HS256"],
    });

    if (
      typeof payload.sub !== "string" ||
      typeof payload.email !== "string" ||
      typeof payload.name !== "string"
    ) {
      return null;
    }

    return {
      sub: payload.sub,
      email: payload.email,
      name: payload.name,
      ver: typeof payload.ver === "number" ? payload.ver : 1,
    };
  } catch {
    return null;
  }
}

export async function setSessionCookie(token: string): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_DURATION_SECONDS,
  });
}

export async function clearSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE_NAME);
}

export async function getCurrentUser(): Promise<UserPublic | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) {
    return null;
  }

  const claims = await verifySessionToken(token);
  if (!claims || !ObjectId.isValid(claims.sub)) {
    return null;
  }

  try {
    const db = await getDb();
    const user = await db.collection("users").findOne(
      { _id: new ObjectId(claims.sub) },
      { projection: { name: 1, email: 1, tokenVersion: 1 } }
    );

    if (!user) {
      return null;
    }

    const tokenVersion =
      typeof user.tokenVersion === "number" ? user.tokenVersion : 1;
    if (tokenVersion !== claims.ver) {
      return null;
    }

    return {
      id: user._id.toString(),
      name: String(user.name),
      email: String(user.email),
    };
  } catch {
    return null;
  }
}


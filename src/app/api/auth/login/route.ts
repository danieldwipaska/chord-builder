import { NextRequest, NextResponse } from "next/server";
import { getDb, classifyDatabaseError } from "@/lib/mongodb";
import {
  verifyPassword,
  signSessionToken,
  setSessionCookie,
} from "@/lib/auth";
import { loginSchema } from "@/lib/validation";
import {
  checkRateLimit,
  getClientIp,
  buildRateLimitHeaders,
} from "@/lib/rate-limit";
import { verifySameOrigin, hasJsonContentType } from "@/lib/security";

const MAX_FAILED_ATTEMPTS = 5;
const LOCK_DURATION_MS = 15 * 60 * 1000;

export async function POST(request: NextRequest) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }
  if (!hasJsonContentType(request)) {
    return NextResponse.json(
      { error: "Content-Type must be application/json." },
      { status: 415 }
    );
  }

  const ip = getClientIp(request);
  const ipLimit = await checkRateLimit({
    scope: "auth_login_ip",
    identifier: ip,
    limit: 12,
    windowMs: 15 * 60 * 1000, // 12 attempts per 15 min per IP
  });

  if (!ipLimit.allowed) {
    return NextResponse.json(
      { error: "Too many login requests. Please wait before trying again." },
      { status: 429, headers: buildRateLimitHeaders(ipLimit) }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Malformed JSON body." }, { status: 400 });
  }

  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0]?.message || "Invalid credentials.";
    return NextResponse.json({ error: firstIssue }, { status: 400 });
  }

  const { email, password } = parsed.data;

  const emailLimit = await checkRateLimit({
    scope: "auth_login_email",
    identifier: email,
    limit: 8,
    windowMs: 15 * 60 * 1000,
  });

  if (!emailLimit.allowed) {
    return NextResponse.json(
      { error: "Too many attempts for this account. Please try again later." },
      { status: 429, headers: buildRateLimitHeaders(emailLimit) }
    );
  }

  try {
    const db = await getDb();
    const user = await db.collection("users").findOne({ email });

    if (!user) {
      // Constant-ish work via dummy bcrypt compare to reduce timing side-channel
      await verifyPassword(
        password,
        "$2b$12$CwTycUXWue0Thq9StjUM0uJ8uW7r5Y6xV.Z9dI1lW3B1G8wC7jY5u"
      );
      return NextResponse.json(
        { error: "Invalid email or password." },
        { status: 401, headers: buildRateLimitHeaders(ipLimit) }
      );
    }

    const now = new Date();
    if (user.lockedUntil instanceof Date && user.lockedUntil > now) {
      const minutesLeft = Math.max(
        1,
        Math.ceil((user.lockedUntil.getTime() - now.getTime()) / 60000)
      );
      return NextResponse.json(
        {
          error: `Account temporarily locked due to repeated failed attempts. Try again in ${minutesLeft} minute${minutesLeft === 1 ? "" : "s"}.`,
        },
        { status: 429, headers: buildRateLimitHeaders(ipLimit) }
      );
    }

    const valid = await verifyPassword(password, String(user.passwordHash));
    if (!valid) {
      const nextAttempts =
        (typeof user.failedLoginAttempts === "number"
          ? user.failedLoginAttempts
          : 0) + 1;
      const shouldLock = nextAttempts >= MAX_FAILED_ATTEMPTS;

      await db.collection("users").updateOne(
        { _id: user._id },
        {
          $set: {
            failedLoginAttempts: shouldLock ? 0 : nextAttempts,
            lockedUntil: shouldLock
              ? new Date(Date.now() + LOCK_DURATION_MS)
              : null,
            updatedAt: now,
          },
        }
      );

      return NextResponse.json(
        { error: "Invalid email or password." },
        { status: 401, headers: buildRateLimitHeaders(ipLimit) }
      );
    }

    await db.collection("users").updateOne(
      { _id: user._id },
      {
        $set: {
          failedLoginAttempts: 0,
          lockedUntil: null,
          updatedAt: now,
        },
      }
    );

    const userId = user._id.toString();
    const name = String(user.name);
    const tokenVersion =
      typeof user.tokenVersion === "number" ? user.tokenVersion : 1;

    const token = await signSessionToken({
      sub: userId,
      email: String(user.email),
      name,
      ver: tokenVersion,
    });
    await setSessionCookie(token);

    return NextResponse.json(
      {
        user: { id: userId, name, email: String(user.email) },
      },
      { status: 200, headers: buildRateLimitHeaders(ipLimit) }
    );
  } catch (err) {
    const dbErr = classifyDatabaseError(
      "auth/login",
      err,
      "Unable to sign in right now."
    );
    return NextResponse.json({ error: dbErr.message }, { status: dbErr.status });
  }
}


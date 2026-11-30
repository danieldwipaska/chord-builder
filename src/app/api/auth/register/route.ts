import { NextRequest, NextResponse } from "next/server";
import { getDb, classifyDatabaseError } from "@/lib/mongodb";
import { hashPassword, signSessionToken, setSessionCookie } from "@/lib/auth";
import { registerSchema } from "@/lib/validation";
import {
  checkRateLimit,
  getClientIp,
  buildRateLimitHeaders,
} from "@/lib/rate-limit";
import { verifySameOrigin, hasJsonContentType } from "@/lib/security";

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
    scope: "auth_register_ip",
    identifier: ip,
    limit: 5,
    windowMs: 60 * 60 * 1000, // 5 per hour per IP
  });

  if (!ipLimit.allowed) {
    return NextResponse.json(
      { error: "Too many registration attempts. Please try again later." },
      { status: 429, headers: buildRateLimitHeaders(ipLimit) }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Malformed JSON body." }, { status: 400 });
  }

  const parsed = registerSchema.safeParse(body);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0]?.message || "Invalid input.";
    return NextResponse.json({ error: firstIssue }, { status: 400 });
  }

  const { name, email, password } = parsed.data;

  try {
    const db = await getDb();
    const existing = await db
      .collection("users")
      .findOne({ email }, { projection: { _id: 1 } });

    if (existing) {
      return NextResponse.json(
        { error: "An account with this email already exists." },
        { status: 409 }
      );
    }

    const passwordHash = await hashPassword(password);
    const now = new Date();

    const result = await db.collection("users").insertOne({
      name,
      email,
      passwordHash,
      tokenVersion: 1,
      failedLoginAttempts: 0,
      lockedUntil: null,
      createdAt: now,
      updatedAt: now,
    });

    const userId = result.insertedId.toString();
    const token = await signSessionToken({
      sub: userId,
      email,
      name,
      ver: 1,
    });
    await setSessionCookie(token);

    return NextResponse.json(
      {
        user: { id: userId, name, email },
      },
      { status: 201, headers: buildRateLimitHeaders(ipLimit) }
    );
  } catch (err) {
    if (
      typeof err === "object" &&
      err !== null &&
      "code" in err &&
      err.code === 11000
    ) {
      return NextResponse.json(
        { error: "An account with this email already exists." },
        { status: 409 }
      );
    }
    const dbErr = classifyDatabaseError(
      "auth/register",
      err,
      "Unable to create account right now."
    );
    return NextResponse.json({ error: dbErr.message }, { status: dbErr.status });
  }
}


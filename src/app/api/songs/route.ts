import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { randomUUID } from "node:crypto";
import { getCurrentUser } from "@/lib/auth";
import { getDb, classifyDatabaseError } from "@/lib/mongodb";
import { songPayloadSchema, MUSICAL_KEYS } from "@/lib/validation";
import { mapSongDocument } from "@/lib/song-mapper";
import {
  checkRateLimit,
  getClientIp,
  buildRateLimitHeaders,
} from "@/lib/rate-limit";
import { verifySameOrigin, hasJsonContentType } from "@/lib/security";

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export async function GET(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const ip = getClientIp(request);
  const limitRes = await checkRateLimit({
    scope: "songs_read",
    identifier: `${user.id}:${ip}`,
    limit: 120,
    windowMs: 60 * 1000,
  });
  if (!limitRes.allowed) {
    return NextResponse.json(
      { error: "Rate limit exceeded." },
      { status: 429, headers: buildRateLimitHeaders(limitRes) }
    );
  }

  try {
    const db = await getDb();
    const { searchParams } = request.nextUrl;
    const queryText = (searchParams.get("q") || "").trim().slice(0, 80);
    const keyFilter = (searchParams.get("key") || "").trim();

    const filter: Record<string, unknown> = { userId: user.id };
    if (queryText) {
      const regex = new RegExp(escapeRegex(queryText), "i");
      filter.$or = [{ title: regex }, { artist: regex }];
    }
    if (
      keyFilter &&
      (MUSICAL_KEYS as readonly string[]).includes(keyFilter)
    ) {
      filter.musicalKey = keyFilter;
    }

    const docs = await db
      .collection("songs")
      .find(filter)
      .sort({ updatedAt: -1 })
      .limit(200)
      .toArray();

    return NextResponse.json(
      { songs: docs.map(mapSongDocument) },
      {
        headers: {
          ...buildRateLimitHeaders(limitRes),
          "Cache-Control": "no-store",
        },
      }
    );
  } catch (err) {
    const dbErr = classifyDatabaseError(
      "songs/list",
      err,
      "Failed to load sheets."
    );
    return NextResponse.json({ error: dbErr.message }, { status: dbErr.status });
  }
}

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

  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const ip = getClientIp(request);
  const limitRes = await checkRateLimit({
    scope: "songs_create",
    identifier: `${user.id}:${ip}`,
    limit: 30,
    windowMs: 60 * 1000,
  });
  if (!limitRes.allowed) {
    return NextResponse.json(
      { error: "Too many requests. Please slow down." },
      { status: 429, headers: buildRateLimitHeaders(limitRes) }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Malformed JSON body." }, { status: 400 });
  }

  const parsed = songPayloadSchema.safeParse(body);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0]?.message || "Invalid song payload.";
    return NextResponse.json({ error: firstIssue }, { status: 400 });
  }

  try {
    const db = await getDb();
    const now = new Date();
    const shareId = randomUUID().replace(/-/g, "").slice(0, 12);

    const doc = {
      userId: user.id,
      title: parsed.data.title,
      artist: parsed.data.artist,
      musicalKey: parsed.data.musicalKey,
      capo: parsed.data.capo,
      tempo: parsed.data.tempo,
      timeSignature: parsed.data.timeSignature,
      notes: parsed.data.notes,
      lines: parsed.data.lines,
      isPublic: parsed.data.isPublic,
      shareId,
      createdAt: now,
      updatedAt: now,
    };

    const result = await db.collection("songs").insertOne(doc);
    const created = mapSongDocument({ ...doc, _id: result.insertedId });
    revalidatePath("/songs");
    if (created.isPublic) {
      revalidatePath("/");
      revalidatePath("/explore");
    }

    return NextResponse.json(
      { song: created },
      { status: 201, headers: buildRateLimitHeaders(limitRes) }
    );
  } catch (err) {
    const dbErr = classifyDatabaseError(
      "songs/create",
      err,
      "Failed to save sheet."
    );
    return NextResponse.json({ error: dbErr.message }, { status: dbErr.status });
  }
}


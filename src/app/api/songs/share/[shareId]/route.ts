import { NextRequest, NextResponse } from "next/server";
import { getDb, classifyDatabaseError } from "@/lib/mongodb";
import { mapSongDocument } from "@/lib/song-mapper";
import {
  checkRateLimit,
  getClientIp,
  buildRateLimitHeaders,
} from "@/lib/rate-limit";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ shareId: string }> }
) {
  const { shareId } = await context.params;
  if (!/^[a-zA-Z0-9_-]{6,32}$/.test(shareId)) {
    return NextResponse.json({ error: "Invalid share ID." }, { status: 400 });
  }

  const ip = getClientIp(request);
  const limitRes = await checkRateLimit({
    scope: "songs_public_share",
    identifier: ip,
    limit: 60,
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
    const doc = await db
      .collection("songs")
      .findOne({ shareId, isPublic: true });

    if (!doc) {
      return NextResponse.json(
        { error: "Public sheet not found." },
        { status: 404 }
      );
    }

    const mapped = mapSongDocument(doc);
    return NextResponse.json(
      {
        song: {
          ...mapped,
          userId: "",
        },
      },
      { headers: buildRateLimitHeaders(limitRes) }
    );
  } catch (err) {
    const dbErr = classifyDatabaseError(
      "songs/share",
      err,
      "Failed to load shared sheet."
    );
    return NextResponse.json({ error: dbErr.message }, { status: dbErr.status });
  }
}


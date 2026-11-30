import { NextRequest, NextResponse } from "next/server";
import { classifyDatabaseError } from "@/lib/mongodb";
import { listPublicSongs } from "@/lib/public-songs";
import {
  checkRateLimit,
  getClientIp,
  buildRateLimitHeaders,
} from "@/lib/rate-limit";

export async function GET(request: NextRequest) {
  const ip = getClientIp(request);
  const limitRes = await checkRateLimit({
    scope: "songs_public_index",
    identifier: ip,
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
    const { searchParams } = request.nextUrl;
    const query = searchParams.get("q") || "";
    const musicalKey = searchParams.get("key") || "";

    const songs = await listPublicSongs({ query, musicalKey, limit: 100 });

    return NextResponse.json(
      { songs },
      {
        headers: {
          ...buildRateLimitHeaders(limitRes),
          "Cache-Control": "no-store",
        },
      }
    );
  } catch (err) {
    const dbErr = classifyDatabaseError(
      "songs/public",
      err,
      "Failed to load public sheets."
    );
    return NextResponse.json({ error: dbErr.message }, { status: dbErr.status });
  }
}


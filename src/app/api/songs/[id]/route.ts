import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { ObjectId } from "mongodb";
import { getCurrentUser } from "@/lib/auth";
import { getDb, classifyDatabaseError } from "@/lib/mongodb";
import { songPatchSchema } from "@/lib/validation";
import { mapSongDocument } from "@/lib/song-mapper";
import {
  checkRateLimit,
  getClientIp,
  buildRateLimitHeaders,
} from "@/lib/rate-limit";
import { verifySameOrigin, hasJsonContentType } from "@/lib/security";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const { id } = await context.params;
  if (!ObjectId.isValid(id)) {
    return NextResponse.json({ error: "Invalid sheet ID." }, { status: 400 });
  }

  const ip = getClientIp(request);
  const limitRes = await checkRateLimit({
    scope: "songs_read_one",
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
    const doc = await db
      .collection("songs")
      .findOne({ _id: new ObjectId(id), userId: user.id });

    if (!doc) {
      return NextResponse.json({ error: "Sheet not found." }, { status: 404 });
    }

    return NextResponse.json(
      { song: mapSongDocument(doc) },
      {
        headers: {
          ...buildRateLimitHeaders(limitRes),
          "Cache-Control": "no-store",
        },
      }
    );
  } catch (err) {
    const dbErr = classifyDatabaseError(
      "songs/get",
      err,
      "Failed to load sheet."
    );
    return NextResponse.json({ error: dbErr.message }, { status: dbErr.status });
  }
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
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

  const { id } = await context.params;
  if (!ObjectId.isValid(id)) {
    return NextResponse.json({ error: "Invalid sheet ID." }, { status: 400 });
  }

  const ip = getClientIp(request);
  const limitRes = await checkRateLimit({
    scope: "songs_update",
    identifier: `${user.id}:${ip}`,
    limit: 60,
    windowMs: 60 * 1000,
  });
  if (!limitRes.allowed) {
    return NextResponse.json(
      { error: "Too many updates. Please slow down." },
      { status: 429, headers: buildRateLimitHeaders(limitRes) }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Malformed JSON body." }, { status: 400 });
  }

  const parsed = songPatchSchema.safeParse(body);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0]?.message || "Invalid update payload.";
    return NextResponse.json({ error: firstIssue }, { status: 400 });
  }

  const updates: Record<string, unknown> = {
    updatedAt: new Date(),
  };

  if (parsed.data.title !== undefined) updates.title = parsed.data.title;
  if (parsed.data.artist !== undefined) updates.artist = parsed.data.artist;
  if (parsed.data.musicalKey !== undefined) updates.musicalKey = parsed.data.musicalKey;
  if (parsed.data.capo !== undefined) updates.capo = parsed.data.capo;
  if (parsed.data.tempo !== undefined) updates.tempo = parsed.data.tempo;
  if (parsed.data.timeSignature !== undefined) updates.timeSignature = parsed.data.timeSignature;
  if (parsed.data.notes !== undefined) updates.notes = parsed.data.notes;
  if (parsed.data.isPublic !== undefined) updates.isPublic = parsed.data.isPublic;
  if (parsed.data.lines !== undefined) updates.lines = parsed.data.lines;

  try {
    const db = await getDb();
    const updated = await db
      .collection("songs")
      .findOneAndUpdate(
        { _id: new ObjectId(id), userId: user.id },
        { $set: updates },
        { returnDocument: "after" }
      );

    if (!updated) {
      return NextResponse.json({ error: "Sheet not found." }, { status: 404 });
    }

    revalidatePath("/songs");
    revalidatePath(`/songs/${id}`);
    revalidatePath(`/editor/${id}`);
    revalidatePath("/");
    revalidatePath("/explore");
    if (typeof updated.shareId === "string" && updated.shareId) {
      revalidatePath(`/sheet/${updated.shareId}`);
    }

    return NextResponse.json(
      { song: mapSongDocument(updated) },
      { headers: buildRateLimitHeaders(limitRes) }
    );
  } catch (err) {
    const dbErr = classifyDatabaseError(
      "songs/patch",
      err,
      "Failed to update sheet."
    );
    return NextResponse.json({ error: dbErr.message }, { status: dbErr.status });
  }
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }

  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const { id } = await context.params;
  if (!ObjectId.isValid(id)) {
    return NextResponse.json({ error: "Invalid sheet ID." }, { status: 400 });
  }

  const ip = getClientIp(request);
  const limitRes = await checkRateLimit({
    scope: "songs_delete",
    identifier: `${user.id}:${ip}`,
    limit: 30,
    windowMs: 60 * 1000,
  });
  if (!limitRes.allowed) {
    return NextResponse.json(
      { error: "Too many delete requests." },
      { status: 429, headers: buildRateLimitHeaders(limitRes) }
    );
  }

  try {
    const db = await getDb();
    const result = await db
      .collection("songs")
      .deleteOne({ _id: new ObjectId(id), userId: user.id });

    if (result.deletedCount === 0) {
      return NextResponse.json({ error: "Sheet not found." }, { status: 404 });
    }

    revalidatePath("/songs");
    revalidatePath(`/songs/${id}`);
    revalidatePath("/");
    revalidatePath("/explore");

    return NextResponse.json(
      { deleted: true },
      { headers: buildRateLimitHeaders(limitRes) }
    );
  } catch (err) {
    const dbErr = classifyDatabaseError(
      "songs/delete",
      err,
      "Failed to delete sheet."
    );
    return NextResponse.json({ error: dbErr.message }, { status: dbErr.status });
  }
}


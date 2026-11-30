import "server-only";
import { getDb } from "./mongodb";
import { MUSICAL_KEYS } from "./validation";

export type PublicSongSummary = {
  shareId: string;
  title: string;
  artist: string;
  musicalKey: string;
  capo: number;
  tempo: number | null;
  timeSignature: string;
  lineCount: number;
  updatedAt: string;
};

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export async function listPublicSongs(options?: {
  query?: string;
  musicalKey?: string;
  limit?: number;
}): Promise<PublicSongSummary[]> {
  const db = await getDb();
  const queryText = (options?.query || "").trim().slice(0, 80);
  const keyFilter = (options?.musicalKey || "").trim();
  const limit = Math.min(Math.max(options?.limit ?? 60, 1), 100);

  const filter: Record<string, unknown> = { isPublic: true };
  if (queryText) {
    const regex = new RegExp(escapeRegex(queryText), "i");
    filter.$or = [{ title: regex }, { artist: regex }];
  }
  if (keyFilter && (MUSICAL_KEYS as readonly string[]).includes(keyFilter)) {
    filter.musicalKey = keyFilter;
  }

  const docs = await db
    .collection("songs")
    .find(filter, {
      projection: {
        _id: 0,
        shareId: 1,
        title: 1,
        artist: 1,
        musicalKey: 1,
        capo: 1,
        tempo: 1,
        timeSignature: 1,
        lines: 1,
        updatedAt: 1,
      },
    })
    .sort({ updatedAt: -1 })
    .limit(limit)
    .toArray();

  return docs
    .filter((doc) => typeof doc.shareId === "string" && doc.shareId.length > 0)
    .map((doc) => ({
      shareId: String(doc.shareId),
      title: String(doc.title ?? "Untitled Song"),
      artist: String(doc.artist ?? ""),
      musicalKey: String(doc.musicalKey ?? "C"),
      capo: typeof doc.capo === "number" ? doc.capo : 0,
      tempo: typeof doc.tempo === "number" ? doc.tempo : null,
      timeSignature: String(doc.timeSignature ?? "4/4"),
      lineCount: Array.isArray(doc.lines) ? doc.lines.length : 0,
      updatedAt:
        doc.updatedAt instanceof Date
          ? doc.updatedAt.toISOString()
          : String(doc.updatedAt ?? new Date().toISOString()),
    }));
}


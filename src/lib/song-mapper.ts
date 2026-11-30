import type { WithId, Document } from "mongodb";
import type { SongDTO, SongLine } from "@/types/song";

export function mapSongDocument(doc: WithId<Document>): SongDTO {
  const lines: SongLine[] = Array.isArray(doc.lines)
    ? doc.lines.map((line) => ({
        id: String(line.id ?? ""),
        kind:
          line.kind === "section" || line.kind === "spacer"
            ? line.kind
            : "lyric",
        text: String(line.text ?? ""),
        chords: Array.isArray(line.chords)
          ? line.chords.map((c: { id?: unknown; col?: unknown; symbol?: unknown }) => ({
              id: String(c.id ?? ""),
              col: typeof c.col === "number" ? c.col : 0,
              symbol: String(c.symbol ?? ""),
            }))
          : [],
      }))
    : [];

  return {
    id: doc._id.toString(),
    userId: String(doc.userId ?? ""),
    title: String(doc.title ?? "Untitled Song"),
    artist: String(doc.artist ?? ""),
    musicalKey: String(doc.musicalKey ?? "C"),
    capo: typeof doc.capo === "number" ? doc.capo : 0,
    tempo: typeof doc.tempo === "number" ? doc.tempo : null,
    timeSignature: String(doc.timeSignature ?? "4/4"),
    notes: String(doc.notes ?? ""),
    lines,
    isPublic: Boolean(doc.isPublic),
    shareId: String(doc.shareId ?? ""),
    createdAt:
      doc.createdAt instanceof Date
        ? doc.createdAt.toISOString()
        : String(doc.createdAt ?? new Date().toISOString()),
    updatedAt:
      doc.updatedAt instanceof Date
        ? doc.updatedAt.toISOString()
        : String(doc.updatedAt ?? new Date().toISOString()),
  };
}


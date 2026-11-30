import { connection } from "next/server";
import { listPublicSongs, type PublicSongSummary } from "@/lib/public-songs";
import { PublicSheetsBrowser } from "./public-sheets-browser";

type PublicSheetsSectionProps = {
  showSearch?: boolean;
  limit?: number;
};

export async function PublicSheetsSection({
  showSearch = true,
  limit,
}: PublicSheetsSectionProps) {
  await connection();

  let songs: PublicSongSummary[] = [];
  let loadError: string | null = null;

  try {
    songs = await listPublicSongs({ limit: limit ?? 100 });
  } catch {
    loadError = "Public sheets are temporarily unavailable.";
  }

  if (loadError) {
    return (
      <div className="rounded border border-zinc-200 bg-white p-6 text-xs text-zinc-600">
        {loadError}
      </div>
    );
  }

  const sectionKey = songs.map((s) => `${s.shareId}:${s.updatedAt}`).join("|");

  return (
    <PublicSheetsBrowser
      key={sectionKey || "empty"}
      initialSongs={songs}
      showSearch={showSearch}
      limit={limit}
    />
  );
}


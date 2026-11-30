"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Search } from "lucide-react";
import type { PublicSongSummary } from "@/lib/public-songs";
import { MUSICAL_KEYS } from "@/lib/validation";

type PublicSheetsBrowserProps = {
  initialSongs: PublicSongSummary[];
  showSearch?: boolean;
  limit?: number;
};

export function PublicSheetsBrowser({
  initialSongs,
  showSearch = true,
  limit,
}: PublicSheetsBrowserProps) {
  const [songs, setSongs] = useState<PublicSongSummary[]>(initialSongs);
  const [query, setQuery] = useState("");
  const [keyFilter, setKeyFilter] = useState("");

  useEffect(() => {
    let cancelled = false;
    fetch("/api/songs/public", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && data && Array.isArray(data.songs)) {
          setSongs(data.songs as PublicSongSummary[]);
        }
      })
      .catch(() => {
        // Keep server-rendered initialSongs if background refresh fails
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = songs.filter((s) => {
      if (keyFilter && s.musicalKey !== keyFilter) return false;
      if (!q) return true;
      return (
        s.title.toLowerCase().includes(q) || s.artist.toLowerCase().includes(q)
      );
    });
    return limit ? list.slice(0, limit) : list;
  }, [songs, query, keyFilter, limit]);

  return (
    <div className="space-y-5">
      {showSearch && (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-zinc-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search public sheets by title or artist..."
              className="w-full rounded border border-zinc-300 bg-white py-2 pl-9 pr-3 text-sm text-black focus:border-black focus:outline-none"
            />
          </div>

          <select
            value={keyFilter}
            onChange={(e) => setKeyFilter(e.target.value)}
            className="rounded border border-zinc-300 bg-white px-3 py-2 font-mono text-sm text-black focus:border-black focus:outline-none sm:w-36"
          >
            <option value="">All Keys</option>
            {MUSICAL_KEYS.map((k) => (
              <option key={k} value={k}>
                Key {k}
              </option>
            ))}
          </select>
        </div>
      )}

      {filtered.length === 0 ? (
        <div className="rounded border border-dashed border-zinc-300 bg-white p-8 text-center">
          <p className="text-sm font-medium text-black">
            {songs.length === 0
              ? "No public chord sheets published yet."
              : "No public sheets match your search."}
          </p>
          <p className="mt-1 text-xs text-zinc-600">
            {songs.length === 0
              ? "Set any saved sheet to Public in the editor to share it here."
              : "Try another title, artist, or key."}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((song) => (
            <Link
              key={song.shareId}
              href={`/sheet/${song.shareId}`}
              className="group flex flex-col justify-between rounded border border-zinc-200 bg-white p-4 hover:border-black transition-colors"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <h3 className="text-base font-bold text-black group-hover:underline line-clamp-1">
                    {song.title}
                  </h3>
                  <span className="shrink-0 rounded border border-zinc-300 px-1.5 py-0.5 font-mono text-[11px] font-semibold">
                    {song.musicalKey}
                  </span>
                </div>

                <p className="mt-1 text-xs text-zinc-600 line-clamp-1">
                  {song.artist || "Unknown artist"}
                </p>
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-zinc-100 pt-3">
                <div className="flex flex-wrap items-center gap-2.5 font-mono text-[11px] text-zinc-500">
                  <span>{song.lineCount} lines</span>
                  <span>{song.timeSignature}</span>
                  {song.capo > 0 && <span>Capo {song.capo}</span>}
                </div>
                <span className="font-mono text-[11px] text-zinc-500 group-hover:text-black transition-colors">
                  Open →
                </span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}


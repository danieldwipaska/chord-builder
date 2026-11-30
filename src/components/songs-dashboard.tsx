"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Copy, Globe, Lock, Plus, Search, Trash2 } from "lucide-react";
import type { SongDTO } from "@/types/song";
import { MUSICAL_KEYS } from "@/lib/validation";
import { DEFAULT_SONG_DRAFT } from "@/lib/sample-song";

type SongsDashboardProps = {
  initialSongs: SongDTO[];
  userName: string;
};

export function SongsDashboard({
  initialSongs,
  userName,
}: SongsDashboardProps) {
  const router = useRouter();
  const [songs, setSongs] = useState<SongDTO[]>(initialSongs);
  const [query, setQuery] = useState("");
  const [keyFilter, setKeyFilter] = useState("");
  const [creating, setCreating] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/songs", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && data && Array.isArray(data.songs)) {
          setSongs(data.songs as SongDTO[]);
        }
      })
      .catch(() => {
        // Keep server-rendered initialSongs if background sync fails
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const filteredSongs = useMemo(() => {
    const q = query.trim().toLowerCase();
    return songs.filter((s) => {
      if (keyFilter && s.musicalKey !== keyFilter) return false;
      if (!q) return true;
      return (
        s.title.toLowerCase().includes(q) || s.artist.toLowerCase().includes(q)
      );
    });
  }, [songs, query, keyFilter]);

  async function handleCreateBlank() {
    setCreating(true);
    setError(null);
    try {
      const res = await fetch("/api/songs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: "Untitled Song",
          artist: "",
          musicalKey: "C",
          capo: 0,
          tempo: null,
          timeSignature: "4/4",
          notes: "",
          isPublic: false,
          lines: [
            {
              id: `sec_${Date.now()}`,
              kind: "section",
              text: "Verse 1",
              chords: [],
            },
            {
              id: `line_${Date.now()}`,
              kind: "lyric",
              text: "",
              chords: [],
            },
          ],
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not create sheet.");
        return;
      }
      router.push(`/editor/${data.song.id}`);
    } catch {
      setError("Network error while creating sheet.");
    } finally {
      setCreating(false);
    }
  }

  async function handleCreateTemplate() {
    setCreating(true);
    setError(null);
    try {
      const res = await fetch("/api/songs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(DEFAULT_SONG_DRAFT),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not create template sheet.");
        return;
      }
      router.push(`/editor/${data.song.id}`);
    } catch {
      setError("Network error while creating sheet.");
    } finally {
      setCreating(false);
    }
  }

  async function handleDelete(id: string) {
    setDeletingId(id);
    setError(null);
    try {
      const res = await fetch(`/api/songs/${id}`, { method: "DELETE" });
      if (!res.ok) {
        const data = await res.json();
        setError(data.error || "Failed to delete sheet.");
        return;
      }
      setSongs((prev) => prev.filter((s) => s.id !== id));
    } catch {
      setError("Network error while deleting sheet.");
    } finally {
      setDeletingId(null);
    }
  }

  async function handleCopyShare(song: SongDTO) {
    const shareUrl = `${window.location.origin}/sheet/${song.shareId}`;
    await navigator.clipboard.writeText(shareUrl);
    setCopiedId(song.id);
    setTimeout(() => setCopiedId(null), 1600);
  }

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6">
      <div className="flex flex-col gap-4 border-b border-zinc-200 pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-black">
            My Chord Sheets
          </h1>
          <p className="mt-1 text-sm text-zinc-600">
            Signed in as <span className="font-medium text-black">{userName}</span>.{" "}
            {songs.length} saved sheet{songs.length === 1 ? "" : "s"}.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleCreateTemplate}
            disabled={creating}
            className="rounded border border-zinc-300 bg-white px-3.5 py-2 text-xs font-medium text-black hover:border-black disabled:opacity-50"
          >
            New From Example
          </button>
          <button
            type="button"
            onClick={handleCreateBlank}
            disabled={creating}
            className="inline-flex items-center gap-1.5 rounded border border-black bg-black px-4 py-2 text-xs font-medium text-white hover:bg-zinc-800 disabled:opacity-50"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>{creating ? "Creating..." : "New Sheet"}</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="mt-4 rounded border border-black bg-zinc-100 px-3 py-2 text-xs font-medium text-black">
          {error}
        </div>
      )}

      {/* Search & Filter */}
      <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-zinc-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by title or artist..."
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

      {/* Sheet List */}
      {filteredSongs.length === 0 ? (
        <div className="mt-8 rounded border border-dashed border-zinc-300 bg-zinc-50/40 p-10 text-center">
          <p className="text-sm font-medium text-black">
            {songs.length === 0
              ? "No saved sheets yet."
              : "No sheets match your filter."}
          </p>
          <p className="mt-1 text-xs text-zinc-600">
            {songs.length === 0
              ? "Create a blank sheet or start with the example arrangement."
              : "Clear the search query or key filter."}
          </p>
        </div>
      ) : (
        <div className="mt-6 grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
          {filteredSongs.map((song) => (
            <div
              key={song.id}
              onClick={() => router.push(`/songs/${song.id}`)}
              className="group flex cursor-pointer flex-col justify-between rounded border border-zinc-200 bg-white p-4 hover:border-black transition-colors"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <Link
                    href={`/songs/${song.id}`}
                    onClick={(e) => e.stopPropagation()}
                    className="text-base font-bold text-black group-hover:underline line-clamp-1"
                  >
                    {song.title}
                  </Link>
                  <span className="shrink-0 rounded border border-zinc-300 px-1.5 py-0.5 font-mono text-[11px] font-semibold">
                    {song.musicalKey}
                  </span>
                </div>

                <p className="mt-1 text-xs text-zinc-600 line-clamp-1">
                  {song.artist || "No artist specified"}
                </p>

                <div className="mt-3 flex flex-wrap items-center gap-3 font-mono text-[11px] text-zinc-500">
                  <span>{song.lines.length} lines</span>
                  <span>{song.timeSignature}</span>
                  {song.capo > 0 && <span>Capo {song.capo}</span>}
                  <span className="inline-flex items-center gap-1">
                    {song.isPublic ? (
                      <>
                        <Globe className="h-3 w-3 text-black" />
                        <span className="text-black">Public</span>
                      </>
                    ) : (
                      <>
                        <Lock className="h-3 w-3" />
                        <span>Private</span>
                      </>
                    )}
                  </span>
                </div>
              </div>

              <div
                onClick={(e) => e.stopPropagation()}
                className="mt-4 flex items-center justify-between border-t border-zinc-100 pt-3"
              >
                <span className="font-mono text-[11px] text-zinc-500 group-hover:text-black transition-colors">
                  View sheet →
                </span>

                <div className="flex items-center gap-1.5">
                  {song.isPublic && song.shareId && (
                    <button
                      type="button"
                      onClick={() => handleCopyShare(song)}
                      className="rounded border border-zinc-300 p-1.5 text-zinc-700 hover:border-black hover:text-black"
                      title="Copy public share link"
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </button>
                  )}
                  {copiedId === song.id && (
                    <span className="text-[11px] font-medium text-black">
                      Copied
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => handleDelete(song.id)}
                    disabled={deletingId === song.id}
                    className="rounded border border-zinc-300 p-1.5 text-zinc-700 hover:border-black hover:text-black disabled:opacity-40"
                    title="Delete sheet"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}


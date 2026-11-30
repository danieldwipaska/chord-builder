"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type KeyboardEvent,
  type MouseEvent,
} from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowDown,
  ArrowUp,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Eye,
  FileText,
  Globe,
  Lock,
  Plus,
  Save,
  Trash2,
  X,
} from "lucide-react";
import type { ChordPlacement, SongDTO, SongLine } from "@/types/song";
import {
  CHORD_SYMBOL_REGEX,
  MUSICAL_KEYS,
  TIME_SIGNATURES,
  sanitizeLyricLineText,
  sanitizeSingleLine,
} from "@/lib/validation";
import {
  getChordRenderPositions,
  getDiatonicChords,
  parseStructuredLyrics,
  shiftChordsOnTextChange,
  shouldPreferFlats,
  transposeChord,
  transposeKey,
} from "@/lib/chords";
import { DEFAULT_SONG_DRAFT } from "@/lib/sample-song";
import { ChordSheetView } from "./chord-sheet-view";

const GUEST_STORAGE_KEY = "cb_guest_draft_v1";

type EditorMode = "edit" | "chord-tap" | "preview";

type ActiveChordTarget = {
  lineId: string;
  col: number;
  chordId: string | null;
};

type SongDraft = {
  title: string;
  artist: string;
  musicalKey: string;
  capo: number;
  tempo: number | null;
  timeSignature: string;
  notes: string;
  isPublic: boolean;
  lines: SongLine[];
};

type ChordEditorProps = {
  initialSong?: SongDTO;
  isAuthenticated: boolean;
};

function createId(prefix: string): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
}

function toDraft(song?: SongDTO): SongDraft {
  if (!song) {
    return {
      title: DEFAULT_SONG_DRAFT.title,
      artist: DEFAULT_SONG_DRAFT.artist,
      musicalKey: DEFAULT_SONG_DRAFT.musicalKey,
      capo: DEFAULT_SONG_DRAFT.capo,
      tempo: DEFAULT_SONG_DRAFT.tempo,
      timeSignature: DEFAULT_SONG_DRAFT.timeSignature,
      notes: DEFAULT_SONG_DRAFT.notes,
      isPublic: DEFAULT_SONG_DRAFT.isPublic,
      lines: DEFAULT_SONG_DRAFT.lines.map((line) => ({
        ...line,
        chords: line.chords.map((c) => ({ ...c })),
      })),
    };
  }
  return {
    title: song.title,
    artist: song.artist,
    musicalKey: song.musicalKey,
    capo: song.capo,
    tempo: song.tempo,
    timeSignature: song.timeSignature,
    notes: song.notes,
    isPublic: song.isPublic,
    lines: song.lines.map((line) => ({
      ...line,
      chords: line.chords.map((c) => ({ ...c })),
    })),
  };
}

const subscribeNoop = () => () => {};

function getInitialDraft(initialSong?: SongDTO, readGuestStorage = false): SongDraft {
  if (initialSong) {
    return toDraft(initialSong);
  }
  if (readGuestStorage && typeof window !== "undefined") {
    try {
      const saved = window.localStorage.getItem(GUEST_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as Partial<SongDraft>;
        if (parsed && Array.isArray(parsed.lines) && parsed.lines.length > 0) {
          return {
            ...toDraft(undefined),
            ...parsed,
            lines: parsed.lines,
          };
        }
      }
    } catch {
      // Ignore malformed localStorage
    }
  }
  return toDraft(undefined);
}

export function ChordEditor({
  initialSong,
  isAuthenticated,
}: ChordEditorProps) {
  const isClient = useSyncExternalStore(
    subscribeNoop,
    () => true,
    () => false
  );

  // Remount guest editor once on client hydration so localStorage draft loads
  // cleanly without hydration mismatch or synchronous setState inside useEffect.
  return (
    <ChordEditorInner
      key={initialSong ? initialSong.id : isClient ? "guest-client" : "guest-ssr"}
      initialSong={initialSong}
      isAuthenticated={isAuthenticated}
      readGuestStorage={isClient && !initialSong}
    />
  );
}

function ChordEditorInner({
  initialSong,
  isAuthenticated,
  readGuestStorage,
}: ChordEditorProps & { readGuestStorage: boolean }) {
  const router = useRouter();
  const [songId, setSongId] = useState<string | null>(initialSong?.id ?? null);
  const [shareId, setShareId] = useState<string>(initialSong?.shareId ?? "");
  const [draft, setDraft] = useState<SongDraft>(() =>
    getInitialDraft(initialSong, readGuestStorage)
  );
  const [mode, setMode] = useState<EditorMode>("edit");
  const [showMeta, setShowMeta] = useState<boolean>(true);

  const [activeTarget, setActiveTarget] = useState<ActiveChordTarget | null>(
    null
  );
  const [chordInput, setChordInput] = useState<string>("");
  const [chordError, setChordError] = useState<string | null>(null);
  const [hoverCol, setHoverCol] = useState<{
    lineId: string;
    col: number;
  } | null>(null);

  const [showImportModal, setShowImportModal] = useState(false);
  const [importText, setImportText] = useState("");
  const [importReplace, setImportReplace] = useState(false);

  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [copiedShareLink, setCopiedShareLink] = useState(false);

  const rulerRef = useRef<HTMLSpanElement | null>(null);
  const charWidthRef = useRef<number>(9);
  const lineInputRefs = useRef<Record<string, HTMLInputElement | null>>({});

  // Measure exact 1ch pixel width for subpixel-accurate column snapping
  useEffect(() => {
    const measure = () => {
      if (rulerRef.current) {
        const w = rulerRef.current.getBoundingClientRect().width / 20;
        if (w > 2) {
          charWidthRef.current = w;
        }
      }
    };
    measure();
    if (typeof document !== "undefined" && document.fonts?.ready) {
      void document.fonts.ready.then(measure);
    }
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, []);

  // Auto-persist guest sandbox to localStorage
  useEffect(() => {
    if (songId || !readGuestStorage) return;
    try {
      window.localStorage.setItem(GUEST_STORAGE_KEY, JSON.stringify(draft));
    } catch {
      // Ignore quota errors
    }
  }, [draft, songId, readGuestStorage]);

  const diatonicChords = useMemo(
    () => getDiatonicChords(draft.musicalKey),
    [draft.musicalKey]
  );

  const updateDraft = useCallback((updater: (prev: SongDraft) => SongDraft) => {
    setDraft((prev) => updater(prev));
    setDirty(true);
    setErrorMessage(null);
  }, []);

  const handleSave = useCallback(async () => {
    if (!isAuthenticated) {
      setErrorMessage("Sign in to save your sheet to your account.");
      return;
    }

    const cleanTitle = sanitizeSingleLine(draft.title, 120);
    if (!cleanTitle) {
      setErrorMessage("Please enter a song title before saving.");
      return;
    }

    setSaving(true);
    setErrorMessage(null);
    setStatusMessage(null);

    const payload = {
      ...draft,
      title: cleanTitle,
      artist: sanitizeSingleLine(draft.artist, 120),
      tempo: draft.tempo && draft.tempo >= 20 ? draft.tempo : null,
    };

    try {
      const url = songId ? `/api/songs/${songId}` : "/api/songs";
      const method = songId ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        setErrorMessage(data.error || "Failed to save sheet.");
        return;
      }

      const savedSong = data.song as SongDTO;
      setDirty(false);
      setShareId(savedSong.shareId);
      setStatusMessage("Saved");
      router.refresh();

      if (!songId) {
        setSongId(savedSong.id);
        window.localStorage.removeItem(GUEST_STORAGE_KEY);
        router.replace(`/editor/${savedSong.id}`);
      }
    } catch {
      setErrorMessage("Network error while saving.");
    } finally {
      setSaving(false);
    }
  }, [draft, isAuthenticated, router, songId]);

  // Ctrl+S / Cmd+S shortcut
  useEffect(() => {
    const onKeyDown = (e: globalThis.KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        if (isAuthenticated) {
          void handleSave();
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleSave, isAuthenticated]);

  function getColFromMouseEvent(e: MouseEvent<HTMLElement>): number {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.max(0, e.clientX - rect.left);
    const col = Math.floor(x / charWidthRef.current);
    return Math.max(0, Math.min(240, col));
  }

  function openChordPicker(
    lineId: string,
    col: number,
    existingChord?: ChordPlacement
  ) {
    setChordError(null);
    if (existingChord) {
      setActiveTarget({
        lineId,
        col: existingChord.col,
        chordId: existingChord.id,
      });
      setChordInput(existingChord.symbol);
    } else {
      const line = draft.lines.find((l) => l.id === lineId);
      const nearby = line?.chords.find((c) => c.col === col);
      if (nearby) {
        setActiveTarget({
          lineId,
          col: nearby.col,
          chordId: nearby.id,
        });
        setChordInput(nearby.symbol);
      } else {
        setActiveTarget({ lineId, col, chordId: null });
        setChordInput("");
      }
    }
  }

  function commitChord(symbolRaw: string) {
    if (!activeTarget) return;
    const symbol = symbolRaw.trim();
    if (!symbol) {
      if (activeTarget.chordId) {
        removeActiveChord();
      } else {
        setActiveTarget(null);
      }
      return;
    }

    if (!CHORD_SYMBOL_REGEX.test(symbol)) {
      setChordError(
        "Use standard chord notation starting with A–G (e.g., C, Am7, F#m, D/F#)."
      );
      return;
    }

    updateDraft((prev) => ({
      ...prev,
      lines: prev.lines.map((line) => {
        if (line.id !== activeTarget.lineId) return line;

        if (activeTarget.chordId) {
          return {
            ...line,
            chords: line.chords
              .map((c) =>
                c.id === activeTarget.chordId
                  ? { ...c, symbol, col: activeTarget.col }
                  : c
              )
              .sort((a, b) => a.col - b.col),
          };
        }

        // Replace chord if one already sits on this exact column
        const filtered = line.chords.filter((c) => c.col !== activeTarget.col);
        return {
          ...line,
          chords: [
            ...filtered,
            { id: createId("ch"), col: activeTarget.col, symbol },
          ].sort((a, b) => a.col - b.col),
        };
      }),
    }));

    setActiveTarget(null);
    setChordInput("");
    setChordError(null);
  }

  function removeActiveChord() {
    if (!activeTarget?.chordId) {
      setActiveTarget(null);
      return;
    }
    const targetId = activeTarget.chordId;
    const lineId = activeTarget.lineId;

    updateDraft((prev) => ({
      ...prev,
      lines: prev.lines.map((line) =>
        line.id === lineId
          ? { ...line, chords: line.chords.filter((c) => c.id !== targetId) }
          : line
      ),
    }));
    setActiveTarget(null);
    setChordInput("");
  }

  function nudgeActiveChord(delta: number) {
    if (!activeTarget) return;
    const nextCol = Math.max(0, Math.min(240, activeTarget.col + delta));
    setActiveTarget({ ...activeTarget, col: nextCol });

    if (activeTarget.chordId) {
      const targetId = activeTarget.chordId;
      const lineId = activeTarget.lineId;
      updateDraft((prev) => ({
        ...prev,
        lines: prev.lines.map((line) =>
          line.id === lineId
            ? {
                ...line,
                chords: line.chords
                  .map((c) =>
                    c.id === targetId ? { ...c, col: nextCol } : c
                  )
                  .sort((a, b) => a.col - b.col),
              }
            : line
        ),
      }));
    }
  }

  function handleTransposeAll(semitones: number) {
    const nextKey = transposeKey(draft.musicalKey, semitones);
    const preferFlat = shouldPreferFlats(nextKey);

    updateDraft((prev) => ({
      ...prev,
      musicalKey: nextKey,
      lines: prev.lines.map((line) => ({
        ...line,
        chords: line.chords.map((c) => ({
          ...c,
          symbol: transposeChord(c.symbol, semitones, preferFlat),
        })),
      })),
    }));
  }

  function addLine(kind: SongLine["kind"], afterIndex?: number) {
    const newLine: SongLine = {
      id: createId(kind === "section" ? "sec" : kind === "spacer" ? "spc" : "line"),
      kind,
      text: kind === "section" ? "Verse" : "",
      chords: [],
    };

    updateDraft((prev) => {
      const next = [...prev.lines];
      const idx =
        afterIndex !== undefined ? afterIndex + 1 : prev.lines.length;
      next.splice(idx, 0, newLine);
      return { ...prev, lines: next };
    });

    requestAnimationFrame(() => {
      lineInputRefs.current[newLine.id]?.focus();
    });
  }

  function moveLine(index: number, direction: -1 | 1) {
    const target = index + direction;
    if (target < 0 || target >= draft.lines.length) return;
    updateDraft((prev) => {
      const next = [...prev.lines];
      const [moved] = next.splice(index, 1);
      next.splice(target, 0, moved);
      return { ...prev, lines: next };
    });
  }

  function deleteLine(index: number) {
    if (draft.lines.length <= 1) {
      updateDraft((prev) => ({
        ...prev,
        lines: [{ id: createId("line"), kind: "lyric", text: "", chords: [] }],
      }));
      return;
    }
    updateDraft((prev) => ({
      ...prev,
      lines: prev.lines.filter((_, i) => i !== index),
    }));
  }

  function handleLyricInputKeyDown(
    e: KeyboardEvent<HTMLInputElement>,
    line: SongLine,
    index: number
  ) {
    if (e.key === "Enter") {
      e.preventDefault();
      const input = e.currentTarget;
      const cursor = input.selectionStart ?? line.text.length;
      const beforeText = line.text.slice(0, cursor);
      const afterText = line.text.slice(cursor);

      const chordsBefore = line.chords.filter((c) => c.col < cursor);
      const chordsAfter = line.chords
        .filter((c) => c.col >= cursor)
        .map((c) => ({ ...c, col: c.col - cursor }));

      const newLineId = createId("line");
      updateDraft((prev) => {
        const next = [...prev.lines];
        next[index] = { ...line, text: beforeText, chords: chordsBefore };
        next.splice(index + 1, 0, {
          id: newLineId,
          kind: "lyric",
          text: afterText,
          chords: chordsAfter,
        });
        return { ...prev, lines: next };
      });

      requestAnimationFrame(() => {
        const nextEl = lineInputRefs.current[newLineId];
        if (nextEl) {
          nextEl.focus();
          nextEl.setSelectionRange(0, 0);
        }
      });
      return;
    }

    if (
      e.key === "Backspace" &&
      e.currentTarget.selectionStart === 0 &&
      e.currentTarget.selectionEnd === 0 &&
      index > 0
    ) {
      const prevLine = draft.lines[index - 1];
      if (prevLine.kind === "lyric") {
        e.preventDefault();
        const joinOffset = prevLine.text.length;
        const mergedText = sanitizeLyricLineText(
          prevLine.text + line.text,
          240
        );
        const mergedChords = [
          ...prevLine.chords,
          ...line.chords.map((c) => ({
            ...c,
            col: Math.min(240, c.col + joinOffset),
          })),
        ].sort((a, b) => a.col - b.col);

        updateDraft((prev) => {
          const next = [...prev.lines];
          next[index - 1] = {
            ...prevLine,
            text: mergedText,
            chords: mergedChords,
          };
          next.splice(index, 1);
          return { ...prev, lines: next };
        });

        requestAnimationFrame(() => {
          const prevEl = lineInputRefs.current[prevLine.id];
          if (prevEl) {
            prevEl.focus();
            prevEl.setSelectionRange(joinOffset, joinOffset);
          }
        });
      }
    }
  }

  function handleImportLyrics() {
    const parsed = parseStructuredLyrics(importText);
    updateDraft((prev) => ({
      ...prev,
      lines: importReplace ? parsed : [...prev.lines, ...parsed],
    }));
    setImportText("");
    setShowImportModal(false);
  }

  async function handleTogglePublic() {
    if (!isAuthenticated || !songId) return;
    const nextPublic = !draft.isPublic;
    setDraft((prev) => ({ ...prev, isPublic: nextPublic }));
    setErrorMessage(null);
    try {
      const res = await fetch(`/api/songs/${songId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isPublic: nextPublic }),
      });
      if (!res.ok) {
        const data = await res.json();
        setDraft((prev) => ({ ...prev, isPublic: !nextPublic }));
        setErrorMessage(data.error || "Could not update sharing setting.");
        return;
      }
      setStatusMessage(
        nextPublic ? "Public link enabled" : "Sheet set to private"
      );
      router.refresh();
    } catch {
      setDraft((prev) => ({ ...prev, isPublic: !nextPublic }));
      setErrorMessage("Network error while updating sharing setting.");
    }
  }

  async function handleCopyShareLink() {
    if (!shareId) return;
    const shareUrl = `${window.location.origin}/sheet/${shareId}`;
    await navigator.clipboard.writeText(shareUrl);
    setCopiedShareLink(true);
    setTimeout(() => setCopiedShareLink(false), 1800);
  }

  const activeLine = activeTarget
    ? draft.lines.find((l) => l.id === activeTarget.lineId)
    : null;
  const activeChar =
    activeLine && activeTarget
      ? activeLine.text[activeTarget.col] ?? " "
      : " ";

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6">
      {/* Hidden 20-char monospace ruler to compute exact 1ch pixel width */}
      <span
        ref={rulerRef}
        aria-hidden="true"
        className="chord-mono pointer-events-none fixed -top-96 left-0 text-[15px] leading-[1.5] opacity-0"
      >
        00000000000000000000
      </span>

      {/* Top Action Bar */}
      <div className="no-print flex flex-col gap-3 border-b border-zinc-200 pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded border border-zinc-300 bg-zinc-50 p-0.5">
            {(
              [
                { id: "edit", label: "Edit" },
                { id: "chord-tap", label: "Chord Tap" },
                { id: "preview", label: "Preview" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setMode(tab.id);
                  setActiveTarget(null);
                }}
                className={`rounded px-3 py-1 text-xs font-medium transition-colors ${
                  mode === tab.id
                    ? "bg-black text-white"
                    : "text-zinc-700 hover:text-black"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="inline-flex items-center rounded border border-zinc-300 bg-white">
            <span className="px-2.5 text-[11px] font-medium uppercase tracking-wider text-zinc-500">
              Transpose
            </span>
            <button
              type="button"
              onClick={() => handleTransposeAll(-1)}
              className="border-l border-zinc-200 px-2.5 py-1 font-mono text-xs hover:bg-zinc-100"
              title="Transpose down 1 semitone"
            >
              -1
            </button>
            <span className="border-l border-zinc-200 px-2.5 py-1 font-mono text-xs font-semibold">
              {draft.musicalKey}
            </span>
            <button
              type="button"
              onClick={() => handleTransposeAll(1)}
              className="border-l border-zinc-200 px-2.5 py-1 font-mono text-xs hover:bg-zinc-100"
              title="Transpose up 1 semitone"
            >
              +1
            </button>
          </div>

          <button
            type="button"
            onClick={() => setShowImportModal(true)}
            className="inline-flex items-center gap-1.5 rounded border border-zinc-300 bg-white px-3 py-1.5 text-xs font-medium hover:border-black"
          >
            <FileText className="h-3.5 w-3.5" />
            <span>Paste Lyrics</span>
          </button>

          <button
            type="button"
            onClick={() => setShowMeta((v) => !v)}
            className="rounded border border-zinc-300 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 hover:border-black hover:text-black"
          >
            {showMeta ? "Hide Details" : "Song Details"}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isAuthenticated && songId && (
            <Link
              href={`/songs/${songId}`}
              className="inline-flex items-center gap-1.5 rounded border border-zinc-300 bg-white px-3 py-1.5 text-xs font-medium text-black hover:border-black transition-colors"
            >
              <Eye className="h-3.5 w-3.5" />
              <span>View Sheet</span>
            </Link>
          )}

          {isAuthenticated && songId && (
            <button
              type="button"
              onClick={handleTogglePublic}
              className={`inline-flex items-center gap-1.5 rounded border px-3 py-1.5 text-xs font-medium transition-colors ${
                draft.isPublic
                  ? "border-black bg-zinc-900 text-white"
                  : "border-zinc-300 bg-white text-zinc-700 hover:border-black"
              }`}
              title="Toggle public read-only sheet link"
            >
              {draft.isPublic ? (
                <Globe className="h-3.5 w-3.5" />
              ) : (
                <Lock className="h-3.5 w-3.5" />
              )}
              <span>{draft.isPublic ? "Public" : "Private"}</span>
            </button>
          )}

          {isAuthenticated && songId && draft.isPublic && shareId && (
            <button
              type="button"
              onClick={handleCopyShareLink}
              className="inline-flex items-center gap-1.5 rounded border border-zinc-300 bg-white px-3 py-1.5 text-xs font-medium hover:border-black"
            >
              {copiedShareLink ? (
                <Check className="h-3.5 w-3.5" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              <span>{copiedShareLink ? "Link Copied" : "Share Link"}</span>
            </button>
          )}

          {isAuthenticated ? (
            <button
              type="button"
              onClick={handleSave}
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded border border-black bg-black px-4 py-1.5 text-xs font-medium text-white hover:bg-zinc-800 disabled:opacity-50"
            >
              <Save className="h-3.5 w-3.5" />
              <span>
                {saving
                  ? "Saving..."
                  : songId
                  ? dirty
                    ? "Save Changes"
                    : "Saved"
                  : "Save to My Sheets"}
              </span>
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <span className="text-xs text-zinc-500">
                Draft saved locally
              </span>
              <Link
                href="/login?next=/editor"
                className="rounded border border-black bg-black px-3.5 py-1.5 text-xs font-medium text-white hover:bg-zinc-800"
              >
                Sign in to Save
              </Link>
            </div>
          )}
        </div>
      </div>

      {/* Status / Error Feedback */}
      {(errorMessage || statusMessage) && (
        <div
          className={`no-print mt-3 flex items-center justify-between rounded border px-3 py-2 text-xs ${
            errorMessage
              ? "border-black bg-zinc-100 text-black font-medium"
              : "border-zinc-200 bg-zinc-50 text-zinc-700"
          }`}
        >
          <span>{errorMessage || statusMessage}</span>
          <button
            type="button"
            onClick={() => {
              setErrorMessage(null);
              setStatusMessage(null);
            }}
            aria-label="Dismiss message"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Song Metadata Panel */}
      {showMeta && mode !== "preview" && (
        <section className="no-print mt-4 rounded border border-zinc-200 bg-zinc-50/60 p-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6">
            <div className="lg:col-span-2">
              <label className="block text-[11px] font-medium uppercase tracking-wider text-zinc-600 mb-1">
                Song Title
              </label>
              <input
                type="text"
                value={draft.title}
                maxLength={120}
                onChange={(e) =>
                  updateDraft((prev) => ({ ...prev, title: e.target.value }))
                }
                placeholder="Untitled Song"
                className="w-full rounded border border-zinc-300 bg-white px-3 py-1.5 text-sm font-medium text-black focus:border-black focus:outline-none"
              />
            </div>

            <div className="lg:col-span-2">
              <label className="block text-[11px] font-medium uppercase tracking-wider text-zinc-600 mb-1">
                Artist / Composer
              </label>
              <input
                type="text"
                value={draft.artist}
                maxLength={120}
                onChange={(e) =>
                  updateDraft((prev) => ({ ...prev, artist: e.target.value }))
                }
                placeholder="Artist name"
                className="w-full rounded border border-zinc-300 bg-white px-3 py-1.5 text-sm text-black focus:border-black focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-[11px] font-medium uppercase tracking-wider text-zinc-600 mb-1">
                Key
              </label>
              <select
                value={draft.musicalKey}
                onChange={(e) =>
                  updateDraft((prev) => ({
                    ...prev,
                    musicalKey: e.target.value,
                  }))
                }
                className="w-full rounded border border-zinc-300 bg-white px-2.5 py-1.5 font-mono text-sm text-black focus:border-black focus:outline-none"
              >
                {MUSICAL_KEYS.map((k) => (
                  <option key={k} value={k}>
                    {k}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block text-[11px] font-medium uppercase tracking-wider text-zinc-600 mb-1">
                  Capo
                </label>
                <select
                  value={draft.capo}
                  onChange={(e) =>
                    updateDraft((prev) => ({
                      ...prev,
                      capo: Number(e.target.value),
                    }))
                  }
                  className="w-full rounded border border-zinc-300 bg-white px-2 py-1.5 font-mono text-sm text-black focus:border-black focus:outline-none"
                >
                  {Array.from({ length: 12 }, (_, i) => (
                    <option key={i} value={i}>
                      {i}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-medium uppercase tracking-wider text-zinc-600 mb-1">
                  BPM
                </label>
                <input
                  type="number"
                  min={20}
                  max={320}
                  value={draft.tempo ?? ""}
                  onChange={(e) => {
                    const val = e.target.value;
                    updateDraft((prev) => ({
                      ...prev,
                      tempo: val ? Number(val) : null,
                    }));
                  }}
                  placeholder="90"
                  className="w-full rounded border border-zinc-300 bg-white px-2 py-1.5 font-mono text-sm text-black focus:border-black focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium uppercase tracking-wider text-zinc-600 mb-1">
                  Time
                </label>
                <select
                  value={draft.timeSignature}
                  onChange={(e) =>
                    updateDraft((prev) => ({
                      ...prev,
                      timeSignature: e.target.value,
                    }))
                  }
                  className="w-full rounded border border-zinc-300 bg-white px-1.5 py-1.5 font-mono text-sm text-black focus:border-black focus:outline-none"
                >
                  {TIME_SIGNATURES.map((ts) => (
                    <option key={ts} value={ts}>
                      {ts}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          <div className="mt-3">
            <label className="block text-[11px] font-medium uppercase tracking-wider text-zinc-600 mb-1">
              Arrangement Notes
            </label>
            <textarea
              rows={2}
              value={draft.notes}
              maxLength={1500}
              onChange={(e) =>
                updateDraft((prev) => ({ ...prev, notes: e.target.value }))
              }
              placeholder="Strumming pattern, dynamics, tuning, or cue notes..."
              className="w-full rounded border border-zinc-300 bg-white px-3 py-1.5 text-xs text-black focus:border-black focus:outline-none"
            />
          </div>
        </section>
      )}

      {/* Main Workspace */}
      {mode === "preview" ? (
        <div className="mt-6">
          <ChordSheetView
            song={{
              title: draft.title || "Untitled Song",
              artist: draft.artist,
              musicalKey: draft.musicalKey,
              capo: draft.capo,
              tempo: draft.tempo,
              timeSignature: draft.timeSignature,
              notes: draft.notes,
              lines: draft.lines,
            }}
            allowTranspose={true}
          />
        </div>
      ) : (
        <div className="mt-5">
          {/* Instructions & Live Column Indicator */}
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-600">
            <p>
              {mode === "edit"
                ? "Click the chord track above any letter to place or edit a chord. Type lyrics below with exact spaces and Enter to split lines."
                : "Chord Tap active: click directly on any letter or trailing beat to anchor a chord on that exact character."}
            </p>
            <div className="flex items-center gap-3 font-mono text-[11px] text-zinc-500">
              {hoverCol && (
                <span className="rounded border border-zinc-300 bg-zinc-50 px-2 py-0.5 text-black">
                  Col {hoverCol.col} ·{" "}
                  {(() => {
                    const hl = draft.lines.find(
                      (l) => l.id === hoverCol.lineId
                    );
                    const ch = hl?.text[hoverCol.col];
                    return ch && ch !== " " ? `"${ch}"` : "space";
                  })()}
                </span>
              )}
              <span>
                {draft.lines.length} line{draft.lines.length === 1 ? "" : "s"}
              </span>
            </div>
          </div>

          {/* Inline Chord Picker Bar (Docked cleanly when a column is selected) */}
          {activeTarget && (
            <div className="sticky top-16 z-30 mb-4 rounded border border-black bg-white p-3 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-200 pb-2 mb-2.5">
                <div className="flex items-center gap-2 text-xs">
                  <span className="font-mono font-semibold text-black">
                    Column {activeTarget.col}
                  </span>
                  <span className="text-zinc-500">
                    {activeChar === " "
                      ? "above space / beat"
                      : `above "${activeChar}"`}
                  </span>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => nudgeActiveChord(-1)}
                    className="inline-flex items-center gap-0.5 rounded border border-zinc-300 px-2 py-1 text-xs hover:border-black"
                    title="Move chord 1 character left"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                    <span>Left</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => nudgeActiveChord(1)}
                    className="inline-flex items-center gap-0.5 rounded border border-zinc-300 px-2 py-1 text-xs hover:border-black"
                    title="Move chord 1 character right"
                  >
                    <span>Right</span>
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                  {activeTarget.chordId && (
                    <button
                      type="button"
                      onClick={removeActiveChord}
                      className="inline-flex items-center gap-1 rounded border border-zinc-300 px-2 py-1 text-xs text-black hover:border-black hover:bg-zinc-100"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>Remove</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setActiveTarget(null)}
                    className="rounded p-1 text-zinc-500 hover:text-black"
                    aria-label="Close chord picker"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  commitChord(chordInput);
                }}
                className="flex flex-wrap items-center gap-2"
              >
                <input
                  type="text"
                  autoFocus
                  value={chordInput}
                  onChange={(e) => {
                    setChordInput(e.target.value);
                    setChordError(null);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Escape") {
                      setActiveTarget(null);
                    }
                  }}
                  placeholder="Type chord (e.g. Am7, G/B, F#m)"
                  className="w-56 rounded border border-black px-3 py-1.5 font-mono text-sm font-semibold text-black focus:outline-none"
                />
                <button
                  type="submit"
                  className="rounded border border-black bg-black px-3.5 py-1.5 text-xs font-medium text-white hover:bg-zinc-800"
                >
                  Apply Chord
                </button>
              </form>

              {chordError && (
                <p className="mt-1.5 text-xs font-medium text-black">
                  {chordError}
                </p>
              )}

              <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-medium uppercase tracking-wider text-zinc-500 mr-1">
                  Key {draft.musicalKey}:
                </span>
                {diatonicChords.map((chord) => (
                  <button
                    key={chord}
                    type="button"
                    onClick={() => commitChord(chord)}
                    className={`rounded border px-2 py-0.5 font-mono text-xs transition-colors ${
                      chordInput === chord
                        ? "border-black bg-black text-white"
                        : "border-zinc-300 bg-zinc-50 text-black hover:border-black hover:bg-white"
                    }`}
                  >
                    {chord}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => commitChord("N.C.")}
                  className="rounded border border-zinc-300 bg-zinc-50 px-2 py-0.5 font-mono text-xs text-zinc-700 hover:border-black"
                >
                  N.C.
                </button>
              </div>
            </div>
          )}

          {/* Lines Canvas */}
          <div className="rounded border border-zinc-200 bg-white divide-y divide-zinc-100">
            {draft.lines.map((line, index) => {
              const totalCols = Math.max(line.text.length + 14, 68);
              const isHoverLine = hoverCol?.lineId === line.id;
              const activeLineCol =
                activeTarget?.lineId === line.id ? activeTarget.col : null;
              const highlightCol =
                activeLineCol ?? (isHoverLine ? hoverCol.col : null);

              return (
                <div
                  key={line.id}
                  className="group flex items-stretch gap-2 px-3 py-2.5 hover:bg-zinc-50/50"
                >
                  {/* Left Line Controls */}
                  <div className="flex w-20 shrink-0 flex-col justify-between border-r border-zinc-200 pr-2 py-0.5">
                    <span className="font-mono text-[10px] uppercase tracking-wider text-zinc-400">
                      {line.kind === "section"
                        ? "SEC"
                        : line.kind === "spacer"
                        ? "BRK"
                        : String(index + 1).padStart(2, "0")}
                    </span>

                    <div className="flex items-center gap-0.5 opacity-60 group-hover:opacity-100 transition-opacity">
                      <button
                        type="button"
                        onClick={() => moveLine(index, -1)}
                        disabled={index === 0}
                        className="rounded p-1 hover:bg-zinc-200 disabled:opacity-25"
                        title="Move line up"
                      >
                        <ArrowUp className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveLine(index, 1)}
                        disabled={index === draft.lines.length - 1}
                        className="rounded p-1 hover:bg-zinc-200 disabled:opacity-25"
                        title="Move line down"
                      >
                        <ArrowDown className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteLine(index)}
                        className="rounded p-1 hover:bg-zinc-200"
                        title="Delete line"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  </div>

                  {/* Line Content */}
                  {line.kind === "spacer" ? (
                    <div className="flex flex-1 items-center justify-between py-1">
                      <div className="h-px flex-1 border-b border-dashed border-zinc-300" />
                      <span className="mx-3 font-mono text-[11px] uppercase tracking-wider text-zinc-400">
                        Stanza Break
                      </span>
                      <div className="h-px flex-1 border-b border-dashed border-zinc-300" />
                    </div>
                  ) : line.kind === "section" ? (
                    <div className="flex flex-1 flex-wrap items-center gap-2 py-1">
                      <span className="font-mono text-xs text-zinc-400">[</span>
                      <input
                        ref={(el) => {
                          lineInputRefs.current[line.id] = el;
                        }}
                        type="text"
                        value={line.text}
                        maxLength={80}
                        onChange={(e) => {
                          const val = e.target.value;
                          updateDraft((prev) => ({
                            ...prev,
                            lines: prev.lines.map((l) =>
                              l.id === line.id ? { ...l, text: val } : l
                            ),
                          }));
                        }}
                        placeholder="Section title (e.g. Verse 1, Chorus)"
                        className="min-w-[180px] flex-1 border-b border-black bg-transparent py-0.5 font-mono text-xs font-bold uppercase tracking-wider text-black focus:outline-none"
                      />
                      <span className="font-mono text-xs text-zinc-400">]</span>
                      <div className="hidden sm:flex items-center gap-1">
                        {["Verse 1", "Pre-Chorus", "Chorus", "Bridge", "Outro"].map(
                          (preset) => (
                            <button
                              key={preset}
                              type="button"
                              onClick={() =>
                                updateDraft((prev) => ({
                                  ...prev,
                                  lines: prev.lines.map((l) =>
                                    l.id === line.id ? { ...l, text: preset } : l
                                  ),
                                }))
                              }
                              className="rounded border border-zinc-200 px-1.5 py-0.5 text-[10px] text-zinc-600 hover:border-black hover:text-black"
                            >
                              {preset}
                            </button>
                          )
                        )}
                      </div>
                    </div>
                  ) : (
                    <div className="flex-1 overflow-x-auto pb-1">
                      <div
                        style={{ minWidth: `${totalCols}ch` }}
                        className="relative"
                      >
                        {/* Chord Track above lyrics */}
                        <div
                          onMouseMove={(e) =>
                            setHoverCol({
                              lineId: line.id,
                              col: getColFromMouseEvent(e),
                            })
                          }
                          onMouseLeave={() => setHoverCol(null)}
                          onClick={(e) =>
                            openChordPicker(line.id, getColFromMouseEvent(e))
                          }
                          className="chord-mono relative h-[1.65em] cursor-crosshair select-none border-b border-zinc-200 text-[15px] leading-[1.5]"
                          title="Click any column to place a chord"
                        >
                          {/* Subtle guide for hovered/selected column */}
                          {highlightCol !== null && (
                            <span
                              style={{ left: `${highlightCol}ch` }}
                              className="pointer-events-none absolute top-0 bottom-0 w-[1ch] bg-zinc-200/80"
                            />
                          )}

                          {/* Placed chords — exact 15px monospace with 0px horizontal offset */}
                          {getChordRenderPositions(line.chords).map((chord) => {
                            const isSelected =
                              activeTarget?.chordId === chord.id;
                            return (
                              <button
                                key={chord.id}
                                type="button"
                                style={{ left: `${chord.renderCol}ch` }}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  openChordPicker(line.id, chord.col, chord);
                                }}
                                className={`chord-mono absolute top-0 z-10 inline-block whitespace-pre border-b-2 px-0 py-0 text-[15px] font-bold leading-[1.5] transition-colors ${
                                  isSelected
                                    ? "z-20 border-black bg-black text-white"
                                    : "border-black bg-white/95 text-black hover:z-20 hover:bg-black hover:text-white"
                                }`}
                                title={`${chord.symbol} at column ${chord.renderCol}`}
                              >
                                {chord.symbol}
                              </button>
                            );
                          })}
                        </div>

                        {/* Lyric Track */}
                        <div className="relative h-[1.5em]">
                          {/* Synchronized column highlight behind/under exact letter */}
                          {highlightCol !== null && (
                            <span
                              aria-hidden="true"
                              style={{ left: `${highlightCol}ch` }}
                              className="chord-mono pointer-events-none absolute top-0 bottom-0 w-[1ch] bg-zinc-200/70"
                            />
                          )}

                          {mode === "chord-tap" ? (
                            <div
                              onMouseMove={(e) =>
                                setHoverCol({
                                  lineId: line.id,
                                  col: getColFromMouseEvent(e),
                                })
                              }
                              onMouseLeave={() => setHoverCol(null)}
                              onClick={(e) =>
                                openChordPicker(
                                  line.id,
                                  getColFromMouseEvent(e)
                                )
                              }
                              className="chord-mono relative z-10 h-[1.5em] w-full cursor-crosshair select-none whitespace-pre text-[15px] leading-[1.5] text-black"
                            >
                              {line.text || (
                                <span className="text-zinc-400">
                                  (empty beat line — click anywhere to place chords)
                                </span>
                              )}
                            </div>
                          ) : (
                            <input
                              ref={(el) => {
                                lineInputRefs.current[line.id] = el;
                              }}
                              type="text"
                              value={line.text}
                              maxLength={240}
                              spellCheck={false}
                              onChange={(e) => {
                                const nextText = sanitizeLyricLineText(
                                  e.target.value,
                                  240
                                );
                                updateDraft((prev) => ({
                                  ...prev,
                                  lines: prev.lines.map((l) =>
                                    l.id === line.id
                                      ? {
                                          ...l,
                                          text: nextText,
                                          chords: shiftChordsOnTextChange(
                                            l.text,
                                            nextText,
                                            l.chords
                                          ),
                                        }
                                      : l
                                  ),
                                }));
                              }}
                              onKeyDown={(e) =>
                                handleLyricInputKeyDown(e, line, index)
                              }
                              placeholder="Type lyrics for this line..."
                              className="chord-mono relative z-10 h-[1.5em] w-full appearance-none border-0 bg-transparent p-0 text-[15px] leading-[1.5] text-black placeholder:text-zinc-300 focus:outline-none"
                            />
                          )}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Add Line Controls */}
          <div className="no-print mt-3 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => addLine("lyric")}
              className="inline-flex items-center gap-1.5 rounded border border-black bg-black px-3.5 py-1.5 text-xs font-medium text-white hover:bg-zinc-800"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add Lyric Line</span>
            </button>
            <button
              type="button"
              onClick={() => addLine("section")}
              className="inline-flex items-center gap-1.5 rounded border border-zinc-300 bg-white px-3 py-1.5 text-xs font-medium text-black hover:border-black"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add Section</span>
            </button>
            <button
              type="button"
              onClick={() => addLine("spacer")}
              className="inline-flex items-center gap-1.5 rounded border border-zinc-300 bg-white px-3 py-1.5 text-xs font-medium text-black hover:border-black"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add Stanza Break</span>
            </button>
          </div>
        </div>
      )}

      {/* Paste / Import Lyrics Modal */}
      {showImportModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-xl rounded border border-black bg-white p-5">
            <div className="flex items-center justify-between border-b border-zinc-200 pb-3 mb-4">
              <h2 className="text-base font-bold text-black">
                Paste Structured Lyrics
              </h2>
              <button
                type="button"
                onClick={() => setShowImportModal(false)}
                className="text-zinc-500 hover:text-black"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="text-xs text-zinc-600 mb-3">
              Line breaks and leading spaces are preserved exactly as pasted.
              Optional <code className="font-mono">[Verse 1]</code> headers and
              inline ChordPro chords like{" "}
              <code className="font-mono">[Am]word</code> are automatically
              placed on the chord track.
            </p>

            <textarea
              rows={10}
              value={importText}
              onChange={(e) => setImportText(e.target.value)}
              placeholder={`[Verse 1]\n[C]First line stays on line one\n  [G]Indented line keeps its spacing\n\n[Chorus]\n[F]Hold the chord above the word`}
              className="chord-mono w-full rounded border border-zinc-300 p-3 text-xs text-black focus:border-black focus:outline-none"
            />

            <label className="mt-3 flex items-center gap-2 text-xs text-zinc-700">
              <input
                type="checkbox"
                checked={importReplace}
                onChange={(e) => setImportReplace(e.target.checked)}
                className="accent-black"
              />
              <span>Replace existing lines instead of appending</span>
            </label>

            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowImportModal(false)}
                className="rounded border border-zinc-300 px-3.5 py-1.5 text-xs font-medium text-zinc-700 hover:border-black"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleImportLyrics}
                disabled={!importText.trim()}
                className="rounded border border-black bg-black px-4 py-1.5 text-xs font-medium text-white hover:bg-zinc-800 disabled:opacity-40"
              >
                Import Lines
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}


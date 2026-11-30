"use client";

import { useState } from "react";
import { Check, Copy, Download, FileDown, Printer } from "lucide-react";
import type { SongDTO } from "@/types/song";
import {
  exportSongChordPro,
  exportSongPlainText,
  formatChordRowText,
  shouldPreferFlats,
  transposeChord,
  transposeKey,
} from "@/lib/chords";
import { exportSongToPdf } from "@/lib/pdf-export";

type ChordSheetViewProps = {
  song: Pick<
    SongDTO,
    | "title"
    | "artist"
    | "musicalKey"
    | "capo"
    | "tempo"
    | "timeSignature"
    | "notes"
    | "lines"
  >;
  allowTranspose?: boolean;
};

export function ChordSheetView({
  song,
  allowTranspose = true,
}: ChordSheetViewProps) {
  const [semitoneOffset, setSemitoneOffset] = useState(0);
  const [copiedMode, setCopiedMode] = useState<"plain" | "chordpro" | null>(
    null
  );

  const effectiveKey = transposeKey(song.musicalKey, semitoneOffset);
  const preferFlat = shouldPreferFlats(effectiveKey);

  const transposedLines = song.lines.map((line) => ({
    ...line,
    chords: line.chords.map((ch) => ({
      ...ch,
      symbol: transposeChord(ch.symbol, semitoneOffset, preferFlat),
    })),
  }));

  const effectiveSong = {
    ...song,
    musicalKey: effectiveKey,
    lines: transposedLines,
  };

  async function handleCopy(mode: "plain" | "chordpro") {
    const content =
      mode === "plain"
        ? exportSongPlainText(effectiveSong)
        : exportSongChordPro(effectiveSong);
    await navigator.clipboard.writeText(content);
    setCopiedMode(mode);
    setTimeout(() => setCopiedMode(null), 1800);
  }

  function handleDownload(mode: "plain" | "chordpro") {
    const content =
      mode === "plain"
        ? exportSongPlainText(effectiveSong)
        : exportSongChordPro(effectiveSong);
    const safeName =
      song.title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "") || "chord-sheet";
    const ext = mode === "plain" ? "txt" : "cho";
    const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${safeName}.${ext}`;
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6">
      <div className="no-print flex flex-wrap items-center justify-between gap-3 rounded border border-zinc-200 bg-zinc-50 px-4 py-3">
        {allowTranspose ? (
          <div className="flex items-center gap-2">
            <span className="text-xs font-medium uppercase tracking-wider text-zinc-600">
              Transpose
            </span>
            <button
              type="button"
              onClick={() => setSemitoneOffset((s) => s - 1)}
              className="rounded border border-zinc-300 bg-white px-2.5 py-1 font-mono text-xs hover:border-black"
            >
              -1
            </button>
            <span className="min-w-[4.5rem] text-center font-mono text-xs font-semibold">
              Key {effectiveKey}
              {semitoneOffset !== 0
                ? ` (${semitoneOffset > 0 ? `+${semitoneOffset}` : semitoneOffset})`
                : ""}
            </span>
            <button
              type="button"
              onClick={() => setSemitoneOffset((s) => s + 1)}
              className="rounded border border-zinc-300 bg-white px-2.5 py-1 font-mono text-xs hover:border-black"
            >
              +1
            </button>
            {semitoneOffset !== 0 && (
              <button
                type="button"
                onClick={() => setSemitoneOffset(0)}
                className="ml-1 text-xs text-zinc-600 underline hover:text-black"
              >
                Reset
              </button>
            )}
          </div>
        ) : (
          <div />
        )}

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => handleCopy("plain")}
            className="inline-flex items-center gap-1.5 rounded border border-zinc-300 bg-white px-3 py-1.5 text-xs font-medium hover:border-black"
          >
            {copiedMode === "plain" ? (
              <Check className="h-3.5 w-3.5" />
            ) : (
              <Copy className="h-3.5 w-3.5" />
            )}
            <span>{copiedMode === "plain" ? "Copied" : "Copy Text"}</span>
          </button>
          <button
            type="button"
            onClick={() => handleCopy("chordpro")}
            className="inline-flex items-center gap-1.5 rounded border border-zinc-300 bg-white px-3 py-1.5 text-xs font-medium hover:border-black"
          >
            {copiedMode === "chordpro" ? (
              <Check className="h-3.5 w-3.5" />
            ) : (
              <Copy className="h-3.5 w-3.5" />
            )}
            <span>
              {copiedMode === "chordpro" ? "Copied" : "Copy ChordPro"}
            </span>
          </button>
          <button
            type="button"
            onClick={() => handleDownload("plain")}
            className="inline-flex items-center gap-1.5 rounded border border-zinc-300 bg-white px-3 py-1.5 text-xs font-medium hover:border-black"
          >
            <Download className="h-3.5 w-3.5" />
            <span>.txt</span>
          </button>
          <button
            type="button"
            onClick={() => exportSongToPdf(effectiveSong)}
            className="inline-flex items-center gap-1.5 rounded border border-zinc-300 bg-white px-3 py-1.5 text-xs font-medium hover:border-black"
          >
            <FileDown className="h-3.5 w-3.5" />
            <span>Export PDF</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded border border-black bg-black px-3 py-1.5 text-xs font-medium text-white hover:bg-zinc-800"
          >
            <Printer className="h-3.5 w-3.5" />
            <span>Print</span>
          </button>
        </div>
      </div>

      <article className="print-only-sheet rounded border border-zinc-200 bg-white p-6 sm:p-10">
        <header className="border-b border-black pb-4 mb-6">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-black">
            {song.title}
          </h1>
          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-zinc-700">
            {song.artist && <span className="font-medium">{song.artist}</span>}
            <span className="font-mono text-xs">Key: {effectiveKey}</span>
            {song.capo > 0 && (
              <span className="font-mono text-xs">Capo: {song.capo}</span>
            )}
            {song.tempo && (
              <span className="font-mono text-xs">{song.tempo} BPM</span>
            )}
            <span className="font-mono text-xs">{song.timeSignature}</span>
          </div>
          {song.notes.trim() && (
            <p className="mt-3 border-l-2 border-zinc-300 pl-3 text-xs leading-relaxed text-zinc-600 whitespace-pre-line">
              {song.notes.trim()}
            </p>
          )}
        </header>

        <div className="space-y-2 overflow-x-auto pb-2">
          {transposedLines.map((line) => {
            if (line.kind === "spacer") {
              return <div key={line.id} className="h-4" />;
            }

            if (line.kind === "section") {
              return (
                <div key={line.id} className="pt-3 pb-1">
                  <span className="inline-block border-b border-black pb-0.5 font-mono text-xs font-bold uppercase tracking-wider text-black">
                    {line.text || "Section"}
                  </span>
                </div>
              );
            }

            const chordRow = formatChordRowText(line.chords);

            return (
              <div key={line.id} className="chord-mono text-[15px] leading-[1.45]">
                {chordRow && (
                  <div className="whitespace-pre font-bold text-black select-all">
                    {chordRow}
                  </div>
                )}
                <div className="whitespace-pre text-zinc-900 min-h-[1.45em]">
                  {line.text || " "}
                </div>
              </div>
            );
          })}
        </div>
      </article>
    </div>
  );
}


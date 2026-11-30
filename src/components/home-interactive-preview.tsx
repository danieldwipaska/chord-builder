"use client";

import { useEffect, useRef, useState, type MouseEvent } from "react";
import type { ChordPlacement, SongLine } from "@/types/song";
import { CHORD_SYMBOL_REGEX } from "@/lib/validation";
import { getChordRenderPositions, getDiatonicChords } from "@/lib/chords";

const INITIAL_DEMO_LINES: SongLine[] = [
  {
    id: "demo_sec",
    kind: "section",
    text: "Verse 1",
    chords: [],
  },
  {
    id: "demo_1",
    kind: "lyric",
    text: "Walk slow across the midnight floor",
    chords: [
      { id: "dc_1", col: 0, symbol: "Am" },
      { id: "dc_2", col: 17, symbol: "Fmaj7" },
      { id: "dc_3", col: 30, symbol: "G" },
    ],
  },
  {
    id: "demo_2",
    kind: "lyric",
    text: "   Leave space between the bars",
    chords: [
      { id: "dc_4", col: 3, symbol: "Dm7" },
      { id: "dc_5", col: 25, symbol: "E7" },
    ],
  },
];

export function HomeInteractivePreview() {
  const [lines, setLines] = useState<SongLine[]>(INITIAL_DEMO_LINES);
  const [selected, setSelected] = useState<{
    lineId: string;
    col: number;
    chordId: string | null;
  } | null>(null);
  const [symbol, setSymbol] = useState("");
  const [hover, setHover] = useState<{ lineId: string; col: number } | null>(
    null
  );
  const rulerRef = useRef<HTMLSpanElement | null>(null);
  const charWidthRef = useRef<number>(9);

  useEffect(() => {
    const measure = () => {
      if (rulerRef.current) {
        const w = rulerRef.current.getBoundingClientRect().width / 20;
        if (w > 2) charWidthRef.current = w;
      }
    };
    measure();
    if (typeof document !== "undefined" && document.fonts?.ready) {
      void document.fonts.ready.then(measure);
    }
  }, []);

  function calcCol(e: MouseEvent<HTMLElement>): number {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.max(0, e.clientX - rect.left);
    return Math.max(0, Math.min(80, Math.floor(x / charWidthRef.current)));
  }

  function openAt(lineId: string, col: number, existing?: ChordPlacement) {
    if (existing) {
      setSelected({ lineId, col: existing.col, chordId: existing.id });
      setSymbol(existing.symbol);
    } else {
      setSelected({ lineId, col, chordId: null });
      setSymbol("");
    }
  }

  function applySymbol(nextSymbol: string) {
    if (!selected) return;
    const clean = nextSymbol.trim();
    if (!clean) {
      if (selected.chordId) {
        setLines((prev) =>
          prev.map((l) =>
            l.id === selected.lineId
              ? {
                  ...l,
                  chords: l.chords.filter((c) => c.id !== selected.chordId),
                }
              : l
          )
        );
      }
      setSelected(null);
      return;
    }
    if (!CHORD_SYMBOL_REGEX.test(clean)) return;

    setLines((prev) =>
      prev.map((l) => {
        if (l.id !== selected.lineId) return l;
        if (selected.chordId) {
          return {
            ...l,
            chords: l.chords
              .map((c) =>
                c.id === selected.chordId ? { ...c, symbol: clean } : c
              )
              .sort((a, b) => a.col - b.col),
          };
        }
        const filtered = l.chords.filter((c) => c.col !== selected.col);
        return {
          ...l,
          chords: [
            ...filtered,
            { id: `dc_${Date.now()}`, col: selected.col, symbol: clean },
          ].sort((a, b) => a.col - b.col),
        };
      })
    );
    setSelected(null);
  }

  const quickChords = getDiatonicChords("Am").slice(0, 7);

  return (
    <div className="rounded border border-black bg-white">
      <span
        ref={rulerRef}
        aria-hidden="true"
        className="chord-mono pointer-events-none fixed -top-96 left-0 text-[15px] leading-[1.5] opacity-0"
      >
        00000000000000000000
      </span>

      <div className="flex items-center justify-between border-b border-zinc-200 bg-zinc-50 px-4 py-2.5">
        <span className="font-mono text-xs font-semibold text-black">
          Interactive Preview — Key Am
        </span>
        <span className="text-xs text-zinc-500">
          Click above any letter to place or edit a chord
        </span>
      </div>

      <div className="p-4 sm:p-6 space-y-3 overflow-x-auto">
        {lines.map((line) => {
          if (line.kind === "section") {
            return (
              <div key={line.id}>
                <span className="border-b border-black pb-0.5 font-mono text-xs font-bold uppercase tracking-wider">
                  {line.text}
                </span>
              </div>
            );
          }

          const activeCol =
            selected?.lineId === line.id
              ? selected.col
              : hover?.lineId === line.id
              ? hover.col
              : null;

          return (
            <div key={line.id} className="min-w-[46ch]">
              <div
                onMouseMove={(e) =>
                  setHover({ lineId: line.id, col: calcCol(e) })
                }
                onMouseLeave={() => setHover(null)}
                onClick={(e) => openAt(line.id, calcCol(e))}
                className="chord-mono relative h-7 cursor-crosshair select-none border-b border-zinc-200 text-[15px]"
              >
                {activeCol !== null && (
                  <span
                    style={{ left: `${activeCol}ch` }}
                    className="pointer-events-none absolute top-0 bottom-0 w-[1ch] bg-zinc-200"
                  />
                )}
                {getChordRenderPositions(line.chords).map((chord) => (
                  <button
                    key={chord.id}
                    type="button"
                    style={{ left: `${chord.renderCol}ch` }}
                    onClick={(e) => {
                      e.stopPropagation();
                      openAt(line.id, chord.col, chord);
                    }}
                    className={`chord-mono absolute top-0 z-10 inline-block whitespace-pre border-b-2 border-black px-0 py-0 text-[15px] font-bold leading-[1.5] ${
                      selected?.chordId === chord.id
                        ? "bg-black text-white z-20"
                        : "bg-white/95 text-black hover:bg-black hover:text-white"
                    }`}
                  >
                    {chord.symbol}
                  </button>
                ))}
              </div>

              <div className="relative h-[1.5em]">
                {activeCol !== null && (
                  <span
                    style={{ left: `${activeCol}ch` }}
                    className="pointer-events-none absolute top-0 bottom-0 w-[1ch] bg-zinc-200/70"
                  />
                )}
                <input
                  type="text"
                  value={line.text}
                  onChange={(e) =>
                    setLines((prev) =>
                      prev.map((l) =>
                        l.id === line.id ? { ...l, text: e.target.value } : l
                      )
                    )
                  }
                  className="chord-mono relative z-10 h-[1.5em] w-full appearance-none border-0 bg-transparent p-0 text-[15px] leading-[1.5] text-black focus:outline-none"
                />
              </div>
            </div>
          );
        })}

        {selected && (
          <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-zinc-200 pt-3">
            <span className="font-mono text-xs text-zinc-600">
              Col {selected.col}:
            </span>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                applySymbol(symbol);
              }}
              className="flex items-center gap-1.5"
            >
              <input
                type="text"
                autoFocus
                value={symbol}
                onChange={(e) => setSymbol(e.target.value)}
                placeholder="Chord (e.g. Am7)"
                className="w-32 rounded border border-black px-2 py-1 font-mono text-xs font-semibold focus:outline-none"
              />
              <button
                type="submit"
                className="rounded border border-black bg-black px-2.5 py-1 text-xs font-medium text-white"
              >
                Set
              </button>
            </form>
            {quickChords.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => applySymbol(c)}
                className="rounded border border-zinc-300 px-2 py-0.5 font-mono text-xs hover:border-black"
              >
                {c}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}


import type { ChordPlacement, SongDTO, SongLine } from "../types/song";
import { CHORD_SYMBOL_REGEX, MUSICAL_KEYS, sanitizeLyricLineText, sanitizeSingleLine } from "./validation";

const SHARP_SCALE = [
  "C",
  "C#",
  "D",
  "D#",
  "E",
  "F",
  "F#",
  "G",
  "G#",
  "A",
  "A#",
  "B",
] as const;

const FLAT_SCALE = [
  "C",
  "Db",
  "D",
  "Eb",
  "E",
  "F",
  "Gb",
  "G",
  "Ab",
  "A",
  "Bb",
  "B",
] as const;

const NOTE_TO_SEMITONE: Record<string, number> = {
  C: 0,
  "B#": 0,
  "C#": 1,
  Db: 1,
  D: 2,
  "D#": 3,
  Eb: 3,
  E: 4,
  Fb: 4,
  F: 5,
  "E#": 5,
  "F#": 6,
  Gb: 6,
  G: 7,
  "G#": 8,
  Ab: 8,
  A: 9,
  "A#": 10,
  Bb: 10,
  B: 11,
  Cb: 11,
};

const FLAT_PREFERRED_KEYS = new Set([
  "F",
  "Bb",
  "Eb",
  "Ab",
  "Db",
  "Gb",
  "Dm",
  "Gm",
  "Cm",
  "Fm",
  "Bbm",
  "Ebm",
]);

export function shouldPreferFlats(musicalKey: string): boolean {
  return FLAT_PREFERRED_KEYS.has(musicalKey) || musicalKey.includes("b");
}

function transposeNoteName(
  note: string,
  semitones: number,
  preferFlat: boolean
): string {
  const index = NOTE_TO_SEMITONE[note];
  if (index === undefined) return note;
  const shifted = ((index + semitones) % 12 + 12) % 12;
  return preferFlat ? FLAT_SCALE[shifted] : SHARP_SCALE[shifted];
}

export function transposeChord(
  symbol: string,
  semitones: number,
  preferFlat = false
): string {
  const trimmed = symbol.trim();
  if (!trimmed || trimmed === "N.C." || semitones % 12 === 0) {
    return trimmed;
  }

  const slashParts = trimmed.split("/");
  const mainPart = slashParts[0] || "";
  const bassPart = slashParts.length > 1 ? slashParts.slice(1).join("/") : null;

  const mainMatch = mainPart.match(/^([A-G][#b]?)(.*)$/);
  if (!mainMatch) {
    return trimmed;
  }

  const [, root, quality] = mainMatch;
  const transposedRoot = transposeNoteName(root, semitones, preferFlat);

  if (bassPart) {
    const bassMatch = bassPart.match(/^([A-G][#b]?)(.*)$/);
    if (bassMatch) {
      const [, bassRoot, bassRest] = bassMatch;
      const transposedBass = transposeNoteName(bassRoot, semitones, preferFlat);
      return `${transposedRoot}${quality}/${transposedBass}${bassRest}`;
    }
  }

  return `${transposedRoot}${quality}`;
}

export function transposeKey(musicalKey: string, semitones: number): string {
  if (semitones % 12 === 0) return musicalKey;
  const isMinor = musicalKey.endsWith("m");
  const root = isMinor ? musicalKey.slice(0, -1) : musicalKey;
  const preferFlat = shouldPreferFlats(musicalKey);
  const nextRoot = transposeNoteName(root, semitones, preferFlat);
  const candidate = `${nextRoot}${isMinor ? "m" : ""}`;

  if ((MUSICAL_KEYS as readonly string[]).includes(candidate)) {
    return candidate;
  }
  // Try opposite enharmonic spelling if needed
  const altRoot = transposeNoteName(root, semitones, !preferFlat);
  const altCandidate = `${altRoot}${isMinor ? "m" : ""}`;
  if ((MUSICAL_KEYS as readonly string[]).includes(altCandidate)) {
    return altCandidate;
  }
  return musicalKey;
}

export function getDiatonicChords(musicalKey: string): string[] {
  const isMinor = musicalKey.endsWith("m");
  const root = isMinor ? musicalKey.slice(0, -1) : musicalKey;
  const rootIndex = NOTE_TO_SEMITONE[root];
  if (rootIndex === undefined) {
    return ["C", "Dm", "Em", "F", "G", "Am", "G7", "Fmaj7"];
  }

  const preferFlat = shouldPreferFlats(musicalKey);
  const noteAt = (offset: number) =>
    transposeNoteName(root, offset, preferFlat);

  if (isMinor) {
    // Natural minor diatonic + harmonic minor V7
    return [
      `${noteAt(0)}m`,
      `${noteAt(2)}dim`,
      `${noteAt(3)}`,
      `${noteAt(5)}m`,
      `${noteAt(7)}m`,
      `${noteAt(7)}7`,
      `${noteAt(8)}`,
      `${noteAt(10)}`,
      `${noteAt(0)}m7`,
      `${noteAt(8)}maj7`,
    ];
  }

  return [
    `${noteAt(0)}`,
    `${noteAt(2)}m`,
    `${noteAt(4)}m`,
    `${noteAt(5)}`,
    `${noteAt(7)}`,
    `${noteAt(9)}m`,
    `${noteAt(7)}/B`.replace(
      "/B",
      `/${noteAt(11)}`
    ),
    `${noteAt(0)}maj7`,
    `${noteAt(7)}sus4`,
    `${noteAt(9)}m7`,
  ];
}

export type PositionedChord = ChordPlacement & {
  renderCol: number;
};

export function getChordRenderPositions(
  chords: ChordPlacement[]
): PositionedChord[] {
  if (chords.length === 0) return [];
  const sorted = [...chords].sort((a, b) => a.col - b.col);
  let cursor = 0;

  return sorted.map((chord) => {
    const targetCol = Math.max(0, chord.col);
    const minStart = cursor === 0 ? 0 : cursor + 1;
    const renderCol = Math.max(targetCol, minStart);
    cursor = renderCol + chord.symbol.length;
    return { ...chord, renderCol };
  });
}

export function formatChordRowText(chords: ChordPlacement[]): string {
  const positioned = getChordRenderPositions(chords);
  if (positioned.length === 0) return "";
  let output = "";

  for (const chord of positioned) {
    if (chord.renderCol > output.length) {
      output += " ".repeat(chord.renderCol - output.length);
    }
    output += chord.symbol;
  }

  return output;
}

export function exportSongPlainText(
  song: Pick<
    SongDTO,
    "title" | "artist" | "musicalKey" | "capo" | "tempo" | "timeSignature" | "notes" | "lines"
  >
): string {
  const out: string[] = [];
  out.push(song.title);
  if (song.artist) {
    out.push(`By ${song.artist}`);
  }

  const meta: string[] = [`Key: ${song.musicalKey}`];
  if (song.capo > 0) meta.push(`Capo: ${song.capo}`);
  if (song.tempo) meta.push(`Tempo: ${song.tempo} BPM`);
  meta.push(`Time: ${song.timeSignature}`);
  out.push(meta.join("  |  "));

  if (song.notes.trim()) {
    out.push("");
    out.push(`Notes: ${song.notes.trim()}`);
  }

  out.push("");

  for (const line of song.lines) {
    if (line.kind === "spacer") {
      out.push("");
      continue;
    }
    if (line.kind === "section") {
      out.push(`[${line.text || "Section"}]`);
      continue;
    }

    const chordRow = formatChordRowText(line.chords);
    if (chordRow) {
      out.push(chordRow);
    }
    out.push(line.text);
  }

  return out.join("\n");
}

export function exportSongChordPro(
  song: Pick<
    SongDTO,
    "title" | "artist" | "musicalKey" | "capo" | "tempo" | "timeSignature" | "lines"
  >
): string {
  const out: string[] = [];
  out.push(`{title: ${song.title}}`);
  if (song.artist) out.push(`{artist: ${song.artist}}`);
  out.push(`{key: ${song.musicalKey}}`);
  if (song.capo > 0) out.push(`{capo: ${song.capo}}`);
  if (song.tempo) out.push(`{tempo: ${song.tempo}}`);
  out.push(`{time: ${song.timeSignature}}`);
  out.push("");

  for (const line of song.lines) {
    if (line.kind === "spacer") {
      out.push("");
      continue;
    }
    if (line.kind === "section") {
      out.push(`{comment: ${line.text || "Section"}}`);
      continue;
    }

    const sorted = [...line.chords].sort((a, b) => a.col - b.col);
    if (sorted.length === 0) {
      out.push(line.text);
      continue;
    }

    let result = "";
    let cursor = 0;
    const text = line.text;

    for (const chord of sorted) {
      const col = Math.max(0, chord.col);
      if (col > text.length) {
        if (cursor < text.length) {
          result += text.slice(cursor);
          cursor = text.length;
        }
        const spacesNeeded = col - Math.max(cursor, text.length);
        if (spacesNeeded > 0) {
          result += " ".repeat(spacesNeeded);
        }
        cursor = col;
      } else if (col > cursor) {
        result += text.slice(cursor, col);
        cursor = col;
      }
      result += `[${chord.symbol}]`;
    }

    if (cursor < text.length) {
      result += text.slice(cursor);
    }

    out.push(result);
  }

  return out.join("\n");
}

function makeId(prefix: string): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
}

/**
 * Parses pasted multi-line lyrics (including optional [Section] headers
 * and inline ChordPro [Am] chords) without wrapping lines.
 */
export function parseStructuredLyrics(rawText: string): SongLine[] {
  const normalized = rawText.replace(/\r\n?/g, "\n");
  const rawLines = normalized.split("\n");
  const lines: SongLine[] = [];

  for (const rawLine of rawLines.slice(0, 400)) {
    const trimmed = rawLine.trim();

    if (trimmed === "") {
      lines.push({
        id: makeId("line"),
        kind: "spacer",
        text: "",
        chords: [],
      });
      continue;
    }

    // Detect standalone [Section] headers like [Verse 1], [Chorus], [Bridge]
    const bracketHeader = trimmed.match(/^\[([^\]]+)\]$/);
    if (bracketHeader && !CHORD_SYMBOL_REGEX.test(bracketHeader[1].trim())) {
      lines.push({
        id: makeId("line"),
        kind: "section",
        text: sanitizeSingleLine(bracketHeader[1], 80),
        chords: [],
      });
      continue;
    }

    // Parse inline ChordPro chords like [C]Amazing [G]grace
    let cleanText = "";
    const chords: ChordPlacement[] = [];
    let i = 0;

    while (i < rawLine.length) {
      if (rawLine[i] === "[") {
        const closeIdx = rawLine.indexOf("]", i + 1);
        if (closeIdx !== -1) {
          const candidate = rawLine.slice(i + 1, closeIdx).trim();
          if (CHORD_SYMBOL_REGEX.test(candidate)) {
            chords.push({
              id: makeId("ch"),
              col: cleanText.length,
              symbol: candidate,
            });
            i = closeIdx + 1;
            continue;
          }
        }
      }
      cleanText += rawLine[i];
      i += 1;
    }

    lines.push({
      id: makeId("line"),
      kind: "lyric",
      text: sanitizeLyricLineText(cleanText, 240),
      chords,
    });
  }

  return lines.length > 0
    ? lines
    : [{ id: makeId("line"), kind: "lyric", text: "", chords: [] }];
}

/**
 * Adjusts chord column anchors when characters are inserted/deleted inside a lyric line.
 */
export function shiftChordsOnTextChange(
  oldText: string,
  newText: string,
  chords: ChordPlacement[]
): ChordPlacement[] {
  if (chords.length === 0 || oldText === newText || oldText.length === 0) {
    return chords;
  }

  let prefixLen = 0;
  const minLen = Math.min(oldText.length, newText.length);
  while (
    prefixLen < minLen &&
    oldText.charCodeAt(prefixLen) === newText.charCodeAt(prefixLen)
  ) {
    prefixLen += 1;
  }

  // Only shift chords when editing occurs strictly before existing characters
  if (prefixLen >= oldText.length) {
    return chords;
  }

  const delta = newText.length - oldText.length;
  if (delta === 0) return chords;

  return chords.map((chord) => {
    if (chord.col >= prefixLen) {
      return {
        ...chord,
        col: Math.max(0, Math.min(260, chord.col + delta)),
      };
    }
    return chord;
  });
}


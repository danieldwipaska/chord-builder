import { z } from "zod";

export const CHORD_SYMBOL_REGEX =
  /^(?:[A-G][#b]?[A-Za-z0-9#b+°ø()/-]{0,14}|N\.C\.)$/;

export const MUSICAL_KEYS = [
  "C",
  "C#",
  "Db",
  "D",
  "Eb",
  "E",
  "F",
  "F#",
  "Gb",
  "G",
  "Ab",
  "A",
  "Bb",
  "B",
  "Am",
  "A#m",
  "Bbm",
  "Bm",
  "Cm",
  "C#m",
  "Dm",
  "D#m",
  "Ebm",
  "Em",
  "Fm",
  "F#m",
  "Gm",
  "G#m",
] as const;

export const TIME_SIGNATURES = [
  "4/4",
  "3/4",
  "6/8",
  "2/4",
  "12/8",
  "5/4",
  "7/8",
] as const;

export function sanitizeSingleLine(value: string, maxLength: number): string {
  return value
    .replace(/[\x00-\x1F\x7F]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLength);
}

export function sanitizeMultiLine(value: string, maxLength: number): string {
  return value
    .replace(/\r\n?/g, "\n")
    .replace(/[\x00-\x09\x0B-\x1F\x7F]/g, "")
    .slice(0, maxLength);
}

/**
 * Preserves exact leading and internal spacing so words stay anchored
 * under their assigned chord columns, while stripping control chars/tabs.
 */
export function sanitizeLyricLineText(value: string, maxLength = 240): string {
  return value
    .replace(/\t/g, "    ")
    .replace(/[\x00-\x1F\x7F]/g, "")
    .slice(0, maxLength);
}

export const registerSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Name must be at least 2 characters.")
    .max(60, "Name cannot exceed 60 characters.")
    .transform((v) => sanitizeSingleLine(v, 60)),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email("Enter a valid email address.")
    .max(120, "Email cannot exceed 120 characters."),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters.")
    .max(128, "Password cannot exceed 128 characters.")
    .regex(/[A-Za-z]/, "Password must contain at least one letter.")
    .regex(/[0-9]/, "Password must contain at least one number."),
});

export const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email("Enter a valid email address.")
    .max(120, "Email cannot exceed 120 characters."),
  password: z
    .string()
    .min(1, "Password is required.")
    .max(128, "Invalid password."),
});

export const chordPlacementSchema = z.object({
  id: z.string().trim().min(1).max(64),
  col: z.number().int().min(0).max(260),
  symbol: z
    .string()
    .trim()
    .min(1, "Chord cannot be empty.")
    .max(18, "Chord is too long.")
    .regex(
      CHORD_SYMBOL_REGEX,
      "Enter a valid chord symbol starting with A–G (e.g., C, Am7, F#m, D/F#)."
    ),
});

export const songLineSchema = z.object({
  id: z.string().trim().min(1).max(64),
  kind: z.enum(["lyric", "section", "spacer"]),
  text: z.string().max(240),
  chords: z.array(chordPlacementSchema).max(40),
});

export const songPayloadSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Song title is required.")
    .max(120, "Title cannot exceed 120 characters.")
    .transform((v) => sanitizeSingleLine(v, 120)),
  artist: z
    .string()
    .max(120, "Artist cannot exceed 120 characters.")
    .optional()
    .default("")
    .transform((v) => sanitizeSingleLine(v, 120)),
  musicalKey: z
    .enum(MUSICAL_KEYS)
    .optional()
    .default("C"),
  capo: z.number().int().min(0).max(11).optional().default(0),
  tempo: z
    .union([z.number().int().min(20).max(320), z.null()])
    .optional()
    .default(null),
  timeSignature: z
    .enum(TIME_SIGNATURES)
    .optional()
    .default("4/4"),
  notes: z
    .string()
    .max(1500, "Notes cannot exceed 1500 characters.")
    .optional()
    .default("")
    .transform((v) => sanitizeMultiLine(v, 1500)),
  isPublic: z.boolean().optional().default(false),
  lines: z
    .array(songLineSchema)
    .min(1, "At least one line is required.")
    .max(400, "Maximum 400 lines per sheet.")
    .transform((lines) =>
      lines.map((line) => ({
        id: sanitizeSingleLine(line.id, 64) || "line",
        kind: line.kind,
        text:
          line.kind === "spacer"
            ? ""
            : line.kind === "section"
            ? sanitizeSingleLine(line.text, 80)
            : sanitizeLyricLineText(line.text, 240),
        chords:
          line.kind === "lyric"
            ? line.chords
                .map((c) => ({
                  id: sanitizeSingleLine(c.id, 64) || "chord",
                  col: c.col,
                  symbol: c.symbol.trim(),
                }))
                .sort((a, b) => a.col - b.col)
            : [],
      }))
    ),
});

export const songPatchSchema = songPayloadSchema.partial();


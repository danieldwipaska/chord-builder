import test from "node:test";
import assert from "node:assert/strict";
import {
  transposeChord,
  transposeKey,
  formatChordRowText,
  getChordRenderPositions,
  exportSongChordPro,
  parseStructuredLyrics,
  shiftChordsOnTextChange,
} from "../src/lib/chords";
import {
  chordPlacementSchema,
  registerSchema,
  sanitizeLyricLineText,
  songPayloadSchema,
} from "../src/lib/validation";

test("transposeChord handles major, minor, slash chords, and N.C.", () => {
  assert.equal(transposeChord("C", 2, false), "D");
  assert.equal(transposeChord("G/B", 2, false), "A/C#");
  assert.equal(transposeChord("Am7", -1, true), "Abm7");
  assert.equal(transposeChord("F#m", 1, false), "Gm");
  assert.equal(transposeChord("N.C.", 5, false), "N.C.");
});

test("transposeKey preserves major and minor qualities", () => {
  assert.equal(transposeKey("C", 2), "D");
  assert.equal(transposeKey("Am", 2), "Bm");
  assert.equal(transposeKey("F", 1), "Gb");
  assert.equal(transposeKey("E", 2), "F#");
});

test("formatChordRowText and getChordRenderPositions align chords at exact character columns", () => {
  const chords = [
    { id: "1", col: 0, symbol: "C" },
    { id: "2", col: 10, symbol: "Am7" },
    { id: "3", col: 20, symbol: "G" },
  ];
  const row = formatChordRowText(chords);
  assert.equal(row, "C         Am7       G");
  const pos = getChordRenderPositions(chords);
  assert.deepEqual(
    pos.map((p) => p.renderCol),
    [0, 10, 20]
  );
  // Adjacent collision adds single space consistently
  const tight = getChordRenderPositions([
    { id: "a", col: 0, symbol: "Am7" },
    { id: "b", col: 2, symbol: "G" },
  ]);
  assert.deepEqual(
    tight.map((p) => p.renderCol),
    [0, 4]
  );
});

test("parseStructuredLyrics preserves indentation and extracts ChordPro chords", () => {
  const parsed = parseStructuredLyrics(
    "[Verse 1]\n[C]Hello   [G]world\n   [Am]Indented line"
  );
  assert.equal(parsed.length, 3);
  assert.equal(parsed[0].kind, "section");
  assert.equal(parsed[0].text, "Verse 1");

  assert.equal(parsed[1].kind, "lyric");
  assert.equal(parsed[1].text, "Hello   world");
  assert.deepEqual(
    parsed[1].chords.map((c) => ({ col: c.col, symbol: c.symbol })),
    [
      { col: 0, symbol: "C" },
      { col: 8, symbol: "G" },
    ]
  );

  assert.equal(parsed[2].text, "   Indented line");
  assert.equal(parsed[2].chords[0].col, 3);
  assert.equal(parsed[2].chords[0].symbol, "Am");
});

test("exportSongChordPro round-trips inline chord positions", () => {
  const out = exportSongChordPro({
    title: "Test",
    artist: "Artist",
    musicalKey: "C",
    capo: 0,
    tempo: 90,
    timeSignature: "4/4",
    lines: [
      {
        id: "l1",
        kind: "lyric",
        text: "Hello world",
        chords: [
          { id: "c1", col: 0, symbol: "C" },
          { id: "c2", col: 6, symbol: "G" },
        ],
      },
    ],
  });
  assert.ok(out.includes("[C]Hello [G]world"));
});

test("shiftChordsOnTextChange keeps chords anchored when spaces are inserted before a word", () => {
  const shifted = shiftChordsOnTextChange("Hello world", "Hello   world", [
    { id: "c1", col: 0, symbol: "C" },
    { id: "c2", col: 6, symbol: "G" },
  ]);
  assert.equal(shifted[0].col, 0);
  assert.equal(shifted[1].col, 8);
});

test("validation rejects XSS payloads in chords and enforces strong passwords", () => {
  assert.equal(
    chordPlacementSchema.safeParse({
      id: "1",
      col: 0,
      symbol: "<script>alert(1)</script>",
    }).success,
    false
  );
  assert.equal(
    chordPlacementSchema.safeParse({
      id: "1",
      col: 0,
      symbol: 'C"onerror=1',
    }).success,
    false
  );
  assert.equal(
    chordPlacementSchema.safeParse({
      id: "1",
      col: 4,
      symbol: "Fmaj7#11",
    }).success,
    true
  );

  assert.equal(
    registerSchema.safeParse({
      name: "Alex",
      email: "alex@example.com",
      password: "weak",
    }).success,
    false
  );
  assert.equal(
    registerSchema.safeParse({
      name: "Alex",
      email: "alex@example.com",
      password: "Password123",
    }).success,
    true
  );

  // Preserves intentional leading spaces while stripping control chars
  assert.equal(
    sanitizeLyricLineText("  Hold\x00 the note\tnow"),
    "  Hold the note    now"
  );

  assert.equal(
    songPayloadSchema.safeParse({
      title: "My Song",
      lines: [
        {
          id: "l1",
          kind: "lyric",
          text: "  Leading space preserved",
          chords: [{ id: "c1", col: 2, symbol: "Em7" }],
        },
      ],
    }).success,
    true
  );
});

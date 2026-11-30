import type { SongLine } from "@/types/song";

export const DEFAULT_SONG_DRAFT = {
  title: "Morning Static",
  artist: "Demo Arrangement",
  musicalKey: "C",
  capo: 0,
  tempo: 88,
  timeSignature: "4/4",
  notes: "Let the open strings ring on the turnaround. Keep the phrasing tight on Verse 1.",
  isPublic: false,
  lines: [
    {
      id: "sec_1",
      kind: "section",
      text: "Verse 1",
      chords: [],
    },
    {
      id: "line_1",
      kind: "lyric",
      text: "Streetlights fade before the rain",
      chords: [
        { id: "ch_1", col: 0, symbol: "C" },
        { id: "ch_2", col: 18, symbol: "G/B" },
        { id: "ch_3", col: 29, symbol: "Am7" },
      ],
    },
    {
      id: "line_2",
      kind: "lyric",
      text: "  Counting measures on the windowpane",
      chords: [
        { id: "ch_4", col: 2, symbol: "Fmaj7" },
        { id: "ch_5", col: 27, symbol: "G" },
      ],
    },
    {
      id: "spc_1",
      kind: "spacer",
      text: "",
      chords: [],
    },
    {
      id: "sec_2",
      kind: "section",
      text: "Chorus",
      chords: [],
    },
    {
      id: "line_3",
      kind: "lyric",
      text: "Hold the note   until the echo clears",
      chords: [
        { id: "ch_6", col: 0, symbol: "F" },
        { id: "ch_7", col: 16, symbol: "G" },
        { id: "ch_8", col: 26, symbol: "Em7" },
        { id: "ch_9", col: 34, symbol: "Am" },
      ],
    },
    {
      id: "line_4",
      kind: "lyric",
      text: "Every line stays right where it belongs",
      chords: [
        { id: "ch_10", col: 0, symbol: "Dm7" },
        { id: "ch_11", col: 17, symbol: "G7sus4" },
        { id: "ch_12", col: 32, symbol: "C" },
      ],
    },
  ] satisfies SongLine[],
};


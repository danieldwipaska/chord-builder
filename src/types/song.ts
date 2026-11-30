export type ChordPlacement = {
  id: string;
  col: number;
  symbol: string;
};

export type SongLineKind = "lyric" | "section" | "spacer";

export type SongLine = {
  id: string;
  kind: SongLineKind;
  text: string;
  chords: ChordPlacement[];
};

export type SongDTO = {
  id: string;
  userId: string;
  title: string;
  artist: string;
  musicalKey: string;
  capo: number;
  tempo: number | null;
  timeSignature: string;
  notes: string;
  lines: SongLine[];
  isPublic: boolean;
  shareId: string;
  createdAt: string;
  updatedAt: string;
};

export type UserPublic = {
  id: string;
  name: string;
  email: string;
};


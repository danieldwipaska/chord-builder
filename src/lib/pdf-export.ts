import { jsPDF } from "jspdf";
import type { SongDTO } from "@/types/song";
import { formatChordRowText } from "./chords";

type PrintableSong = Pick<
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

const MARGIN_X = 16;
const MARGIN_TOP = 18;
const MARGIN_BOTTOM = 18;
const MAX_LINE_CHARS = 74;

export function exportSongToPdf(song: PrintableSong): void {
  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const contentWidth = pageWidth - MARGIN_X * 2;
  let y = MARGIN_TOP;

  const ensureSpace = (neededMm: number) => {
    if (y + neededMm > pageHeight - MARGIN_BOTTOM) {
      doc.addPage();
      y = MARGIN_TOP;
    }
  };

  // Title
  doc.setTextColor(0, 0, 0);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(18);
  const titleLines = doc.splitTextToSize(
    song.title || "Untitled Song",
    contentWidth
  ) as string[];
  for (const tl of titleLines) {
    ensureSpace(8);
    doc.text(tl, MARGIN_X, y);
    y += 7;
  }

  // Metadata
  const metaParts: string[] = [];
  if (song.artist) metaParts.push(song.artist);
  metaParts.push(`Key: ${song.musicalKey}`);
  if (song.capo > 0) metaParts.push(`Capo: ${song.capo}`);
  if (song.tempo) metaParts.push(`${song.tempo} BPM`);
  metaParts.push(song.timeSignature);

  doc.setFont("courier", "normal");
  doc.setFontSize(9.5);
  doc.setTextColor(65, 65, 65);
  const metaLines = doc.splitTextToSize(
    metaParts.join("  |  "),
    contentWidth
  ) as string[];
  for (const ml of metaLines) {
    ensureSpace(5);
    doc.text(ml, MARGIN_X, y);
    y += 4.5;
  }

  // Notes
  if (song.notes.trim()) {
    y += 1.5;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor(80, 80, 80);
    const noteLines = doc.splitTextToSize(
      song.notes.trim(),
      contentWidth
    ) as string[];
    for (const nl of noteLines) {
      ensureSpace(4.5);
      doc.text(nl, MARGIN_X, y);
      y += 4.2;
    }
  }

  // Header divider
  y += 2;
  doc.setDrawColor(0, 0, 0);
  doc.setLineWidth(0.35);
  doc.line(MARGIN_X, y, pageWidth - MARGIN_X, y);
  y += 7;

  // Song Lines
  for (const line of song.lines) {
    if (line.kind === "spacer") {
      y += 4.5;
      continue;
    }

    if (line.kind === "section") {
      ensureSpace(11);
      y += 2.5;
      doc.setFont("courier", "bold");
      doc.setFontSize(10);
      doc.setTextColor(0, 0, 0);
      const secTitle = (line.text || "Section").toUpperCase();
      doc.text(secTitle, MARGIN_X, y);
      const textW = doc.getTextWidth(secTitle);
      doc.setLineWidth(0.3);
      doc.line(MARGIN_X, y + 1.2, MARGIN_X + textW, y + 1.2);
      y += 6.5;
      continue;
    }

    const chordRow = formatChordRowText(line.chords);
    const lyricRow = line.text || "";
    const maxLen = Math.max(chordRow.length, lyricRow.length, 1);

    // Split very wide lines into aligned chunks so chords stay strictly over their letters
    for (let start = 0; start < maxLen; start += MAX_LINE_CHARS) {
      const chordChunk = chordRow.slice(start, start + MAX_LINE_CHARS);
      const lyricChunk = lyricRow.slice(start, start + MAX_LINE_CHARS);
      const hasChordChunk = chordChunk.trim().length > 0;
      const neededHeight = hasChordChunk ? 10 : 5.5;

      ensureSpace(neededHeight);

      if (hasChordChunk) {
        doc.setFont("courier", "bold");
        doc.setFontSize(10.5);
        doc.setTextColor(0, 0, 0);
        doc.text(chordChunk, MARGIN_X, y);
        y += 4.3;
      }

      doc.setFont("courier", "normal");
      doc.setFontSize(10.5);
      doc.setTextColor(24, 24, 27);
      doc.text(lyricChunk || " ", MARGIN_X, y);
      y += 5.5;
    }
  }

  const safeFilename =
    song.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || "chord-sheet";

  doc.save(`${safeFilename}.pdf`);
}


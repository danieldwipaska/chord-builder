import { Suspense } from "react";
import Link from "next/link";
import { HomeInteractivePreview } from "@/components/home-interactive-preview";
import { PublicSheetsSection } from "@/components/public-sheets-section";

export default function HomePage() {
  return (
    <main className="flex-1 bg-white text-black">
      <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-20">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-start">
          <div className="lg:col-span-5 space-y-6">
            <h1 className="text-4xl font-bold tracking-tight text-black sm:text-5xl leading-[1.08]">
              Write lyrics line by line. Anchor chords to the exact word.
            </h1>

            <p className="text-base leading-relaxed text-zinc-600">
              Songs do not wrap like paragraphs. Keep every line break,
              indentation, and pause intact, then drop chords directly above any
              letter or syllable.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                href="/editor"
                className="rounded border border-black bg-black px-5 py-2.5 text-sm font-medium text-white hover:bg-zinc-800 transition-colors"
              >
                Open Chord Editor
              </Link>
              <Link
                href="/explore"
                className="rounded border border-zinc-300 bg-white px-5 py-2.5 text-sm font-medium text-black hover:border-black transition-colors"
              >
                Browse Public Sheets
              </Link>
            </div>
          </div>

          <div className="lg:col-span-7">
            <HomeInteractivePreview />
          </div>
        </div>
      </section>

      <section className="border-t border-zinc-200 bg-zinc-50/50">
        <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
          <div className="mb-6 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2 className="text-xl font-bold tracking-tight text-black">
                Public Chord Sheets
              </h2>
              <p className="mt-1 text-sm text-zinc-600">
                Open any public sheet to transpose, copy, print, or export to
                PDF.
              </p>
            </div>
            <Link
              href="/explore"
              className="font-mono text-xs font-medium text-black underline hover:text-zinc-600"
            >
              View full directory →
            </Link>
          </div>

          <Suspense
            fallback={
              <div className="rounded border border-zinc-200 bg-white p-8 text-sm text-zinc-500">
                Loading public sheets...
              </div>
            }
          >
            <PublicSheetsSection showSearch={true} limit={9} />
          </Suspense>
        </div>
      </section>

      <section className="border-t border-zinc-200 bg-white">
        <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
          <div className="grid grid-cols-1 gap-8 md:grid-cols-3">
            <div className="border-t border-black pt-4">
              <h2 className="text-sm font-bold uppercase tracking-wider text-black">
                Exact Line Structure
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-zinc-600">
                Each lyric line stays on its own fixed monospace track. Leading
                spaces, rhythmic gaps, and stanza breaks stay where you place
                them.
              </p>
            </div>

            <div className="border-t border-black pt-4">
              <h2 className="text-sm font-bold uppercase tracking-wider text-black">
                Character-Level Chords
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-zinc-600">
                Click any character column above a line to attach a chord, nudge
                it left or right by one letter, or pick diatonic chords for your
                key.
              </p>
            </div>

            <div className="border-t border-black pt-4">
              <h2 className="text-sm font-bold uppercase tracking-wider text-black">
                Transpose &amp; PDF Ready
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-zinc-600">
                Transpose entire sheets by semitone, export to PDF, plain text,
                or ChordPro, and publish read-only links for anyone to view.
              </p>
            </div>
          </div>
        </div>
      </section>

      <footer className="border-t border-zinc-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-6 text-xs text-zinc-500 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <span className="font-mono text-black">CHORDBUILDER</span>
          <div className="flex items-center gap-5">
            <Link href="/explore" className="hover:text-black">
              Public Sheets
            </Link>
            <Link href="/editor" className="hover:text-black">
              Editor
            </Link>
            <Link href="/songs" className="hover:text-black">
              My Sheets
            </Link>
            <Link href="/login" className="hover:text-black">
              Sign in
            </Link>
          </div>
        </div>
      </footer>
    </main>
  );
}

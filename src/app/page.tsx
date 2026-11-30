import Link from "next/link";
import { HomeInteractivePreview } from "@/components/home-interactive-preview";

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
                href="/register"
                className="rounded border border-zinc-300 bg-white px-5 py-2.5 text-sm font-medium text-black hover:border-black transition-colors"
              >
                Create Account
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
                Transpose &amp; Print Ready
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-zinc-600">
                Transpose entire sheets by semitone, export to plain text or
                ChordPro, share a read-only link, or print clean black-and-white
                lead sheets.
              </p>
            </div>
          </div>
        </div>
      </section>

      <footer className="border-t border-zinc-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-6 text-xs text-zinc-500 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <span className="font-mono text-black">CHORDBUILDER</span>
          <div className="flex items-center gap-5">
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

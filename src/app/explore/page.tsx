import { Suspense } from "react";
import Link from "next/link";
import { PublicSheetsSection } from "@/components/public-sheets-section";

export default function ExplorePage() {
  return (
    <main className="flex-1 bg-white text-black">
      <div className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6">
        <div className="flex flex-col gap-3 border-b border-zinc-200 pb-6 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-black">
              Public Chord Sheets
            </h1>
            <p className="mt-1 text-sm text-zinc-600">
              Browse shared sheets. Open any sheet to transpose keys, copy
              text, print, or export to PDF.
            </p>
          </div>

          <Link
            href="/editor"
            className="inline-flex w-fit rounded border border-black bg-black px-4 py-2 text-xs font-medium text-white hover:bg-zinc-800 transition-colors"
          >
            Create a Sheet
          </Link>
        </div>

        <div className="mt-6">
          <Suspense
            fallback={
              <div className="rounded border border-zinc-200 bg-zinc-50 p-8 text-sm text-zinc-500">
                Loading public sheets...
              </div>
            }
          >
            <PublicSheetsSection showSearch={true} />
          </Suspense>
        </div>
      </div>
    </main>
  );
}


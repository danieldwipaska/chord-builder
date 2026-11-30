import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { getDb, DatabaseConfigError } from "@/lib/mongodb";
import { mapSongDocument } from "@/lib/song-mapper";
import { ChordSheetView } from "@/components/chord-sheet-view";

async function PublicSheetLoader({
  params,
}: {
  params: Promise<{ shareId: string }>;
}) {
  await connection();
  const { shareId } = await params;

  if (!/^[a-zA-Z0-9_-]{6,32}$/.test(shareId)) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <h1 className="text-xl font-bold text-black">Invalid Sheet Link</h1>
        <Link
          href="/"
          className="mt-4 inline-block rounded border border-black bg-black px-4 py-2 text-xs font-medium text-white"
        >
          Go Home
        </Link>
      </div>
    );
  }

  let doc = null;
  try {
    const db = await getDb();
    doc = await db
      .collection("songs")
      .findOne({ shareId, isPublic: true });
  } catch (err) {
    const msg =
      err instanceof DatabaseConfigError
        ? err.message
        : "Unable to connect to MongoDB Atlas.";
    return (
      <div className="mx-auto max-w-xl px-4 py-16">
        <div className="rounded border border-black bg-white p-6">
          <h1 className="text-lg font-bold text-black">Database Notice</h1>
          <p className="mt-2 text-sm text-zinc-600">{msg}</p>
        </div>
      </div>
    );
  }

  if (!doc) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <h1 className="text-xl font-bold text-black">Public Sheet Not Found</h1>
        <p className="mt-2 text-sm text-zinc-600">
          This chord sheet is either private or no longer available.
        </p>
        <Link
          href="/"
          className="mt-5 inline-block rounded border border-black bg-black px-4 py-2 text-xs font-medium text-white"
        >
          Back to Home
        </Link>
      </div>
    );
  }

  const song = mapSongDocument(doc);
  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-8 sm:px-6">
      <div className="no-print mb-5 flex items-center justify-between">
        <Link
          href="/explore"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-600 hover:text-black transition-colors"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Public Sheets</span>
        </Link>
        <span className="font-mono text-[11px] uppercase tracking-wider text-zinc-500">
          Public Sheet
        </span>
      </div>
      <ChordSheetView song={song} allowTranspose={true} />
    </div>
  );
}

export default function PublicSheetPage({
  params,
}: {
  params: Promise<{ shareId: string }>;
}) {
  return (
    <main className="flex-1 bg-white">
      <Suspense
        fallback={
          <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 text-sm text-zinc-500">
            Loading chord sheet...
          </div>
        }
      >
        <PublicSheetLoader params={params} />
      </Suspense>
    </main>
  );
}

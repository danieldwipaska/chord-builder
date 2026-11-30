import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ObjectId } from "mongodb";
import { ArrowLeft, Globe, Lock, Pencil } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { getDb, DatabaseConfigError } from "@/lib/mongodb";
import { mapSongDocument } from "@/lib/song-mapper";
import { ChordSheetView } from "@/components/chord-sheet-view";
import { CopyShareButton } from "@/components/copy-share-button";

async function SongViewLoader({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await connection();
  const { id } = await params;
  const user = await getCurrentUser();

  if (!user) {
    redirect(`/login?next=/songs/${id}`);
  }

  if (!ObjectId.isValid(id)) {
    notFound();
  }

  let doc = null;
  try {
    const db = await getDb();
    doc = await db
      .collection("songs")
      .findOne({ _id: new ObjectId(id), userId: user.id });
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
        <h1 className="text-xl font-bold text-black">Sheet not found</h1>
        <p className="mt-2 text-sm text-zinc-600">
          This sheet may have been deleted or belongs to another account.
        </p>
        <Link
          href="/songs"
          className="mt-5 inline-block rounded border border-black bg-black px-4 py-2 text-xs font-medium text-white"
        >
          Back to My Sheets
        </Link>
      </div>
    );
  }

  const song = mapSongDocument(doc);

  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-8 sm:px-6">
      <div className="no-print mb-5 flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/songs"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-600 hover:text-black transition-colors"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>My Sheets</span>
        </Link>

        <div className="flex items-center gap-2.5">
          <span className="inline-flex items-center gap-1 rounded border border-zinc-200 bg-zinc-50 px-2.5 py-1 font-mono text-[11px] text-zinc-700">
            {song.isPublic ? (
              <>
                <Globe className="h-3 w-3 text-black" />
                <span className="text-black">Public</span>
              </>
            ) : (
              <>
                <Lock className="h-3 w-3" />
                <span>Private</span>
              </>
            )}
          </span>

          {song.isPublic && song.shareId && (
            <CopyShareButton shareId={song.shareId} />
          )}

          <Link
            href={`/editor/${song.id}`}
            className="inline-flex items-center gap-1.5 rounded border border-black bg-black px-4 py-1.5 text-xs font-medium text-white hover:bg-zinc-800 transition-colors"
          >
            <Pencil className="h-3.5 w-3.5" />
            <span>Edit Sheet</span>
          </Link>
        </div>
      </div>

      <ChordSheetView song={song} allowTranspose={true} />
    </div>
  );
}

export default function SongViewPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <main className="flex-1 bg-white">
      <Suspense
        fallback={
          <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 text-sm text-zinc-500">
            Loading sheet...
          </div>
        }
      >
        <SongViewLoader params={params} />
      </Suspense>
    </main>
  );
}


import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ObjectId } from "mongodb";
import { getCurrentUser } from "@/lib/auth";
import { getDb, DatabaseConfigError } from "@/lib/mongodb";
import { mapSongDocument } from "@/lib/song-mapper";
import { ChordEditor } from "@/components/chord-editor";

async function SongEditorLoader({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await connection();
  const { id } = await params;
  const user = await getCurrentUser();

  if (!user) {
    redirect(`/login?next=/editor/${id}`);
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
  return <ChordEditor initialSong={song} isAuthenticated={true} />;
}

export default function EditSongPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <main className="flex-1 bg-white">
      <Suspense
        fallback={
          <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 text-sm text-zinc-500">
            Loading sheet...
          </div>
        }
      >
        <SongEditorLoader params={params} />
      </Suspense>
    </main>
  );
}

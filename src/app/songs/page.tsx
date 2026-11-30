import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { getDb, DatabaseConfigError } from "@/lib/mongodb";
import { mapSongDocument } from "@/lib/song-mapper";
import { SongsDashboard } from "@/components/songs-dashboard";

async function SongsLoader() {
  await connection();
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login?next=/songs");
  }

  let songs = [] as ReturnType<typeof mapSongDocument>[];
  let dbError: string | null = null;

  try {
    const db = await getDb();
    const docs = await db
      .collection("songs")
      .find({ userId: user.id })
      .sort({ updatedAt: -1 })
      .limit(200)
      .toArray();
    songs = docs.map(mapSongDocument);
  } catch (err) {
    if (err instanceof DatabaseConfigError) {
      dbError = err.message;
    } else {
      dbError = "Unable to connect to MongoDB Atlas.";
    }
  }

  if (dbError) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-12">
        <div className="rounded border border-black bg-white p-6">
          <h1 className="text-lg font-bold text-black">Database Notice</h1>
          <p className="mt-2 text-sm text-zinc-600">{dbError}</p>
        </div>
      </div>
    );
  }

  const dashboardKey = songs.map((s) => `${s.id}:${s.updatedAt}`).join("|");
  return (
    <SongsDashboard
      key={dashboardKey || "empty"}
      initialSongs={songs}
      userName={user.name}
    />
  );
}

export default function SongsPage() {
  return (
    <main className="flex-1 bg-white">
      <Suspense
        fallback={
          <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 text-sm text-zinc-500">
            Loading your sheets...
          </div>
        }
      >
        <SongsLoader />
      </Suspense>
    </main>
  );
}


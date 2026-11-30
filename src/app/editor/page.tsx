import { Suspense } from "react";
import { getCurrentUser } from "@/lib/auth";
import { ChordEditor } from "@/components/chord-editor";

async function EditorAuthLoader() {
  const user = await getCurrentUser();
  return <ChordEditor isAuthenticated={Boolean(user)} />;
}

export default function EditorPage() {
  return (
    <main className="flex-1 bg-white">
      <Suspense
        fallback={
          <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 text-sm text-zinc-500">
            Loading editor...
          </div>
        }
      >
        <EditorAuthLoader />
      </Suspense>
    </main>
  );
}


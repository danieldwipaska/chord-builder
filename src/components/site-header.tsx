import Link from "next/link";
import { Suspense } from "react";
import { HeaderAuth } from "./header-auth";

export function SiteHeader() {
  return (
    <header className="no-print sticky top-0 z-40 border-b border-zinc-200 bg-white/95 backdrop-blur-sm">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 sm:px-6">
        <div className="flex items-center gap-6">
          <Link
            href="/"
            className="font-mono text-sm font-bold tracking-tight text-black"
          >
            CHORDBUILDER
          </Link>
          <nav className="hidden sm:flex items-center gap-5 text-sm text-zinc-600">
            <Link href="/explore" className="hover:text-black transition-colors">
              Public Sheets
            </Link>
            <Link href="/editor" className="hover:text-black transition-colors">
              Editor
            </Link>
            <Link href="/songs" className="hover:text-black transition-colors">
              My Sheets
            </Link>
          </nav>
        </div>

        <Suspense
          fallback={
            <div className="flex items-center gap-3">
              <span className="h-9 w-9 sm:h-8 sm:w-16 rounded border border-zinc-200 bg-zinc-50" />
            </div>
          }
        >
          <HeaderAuth />
        </Suspense>
      </div>
    </header>
  );
}


import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";
import { LogoutButton } from "./logout-button";

export async function HeaderAuth() {
  const user = await getCurrentUser();

  if (!user) {
    return (
      <div className="flex items-center gap-2 sm:gap-3">
        <Link
          href="/explore"
          className="sm:hidden px-2 py-1.5 text-sm text-zinc-700 hover:text-black"
        >
          Public
        </Link>
        <Link
          href="/editor"
          className="sm:hidden px-2 py-1.5 text-sm text-zinc-700 hover:text-black"
        >
          Editor
        </Link>
        <Link
          href="/login"
          className="px-3 py-1.5 text-sm font-medium text-zinc-700 hover:text-black transition-colors"
        >
          Sign in
        </Link>
        <Link
          href="/register"
          className="rounded border border-black bg-black px-3.5 py-1.5 text-sm font-medium text-white hover:bg-zinc-800 transition-colors"
        >
          Register
        </Link>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-3">
      <Link
        href="/explore"
        className="sm:hidden text-sm font-medium text-zinc-700 hover:text-black"
      >
        Public
      </Link>
      <Link
        href="/songs"
        className="sm:hidden text-sm font-medium text-zinc-700 hover:text-black"
      >
        Sheets
      </Link>
      <span className="hidden md:inline-block max-w-[160px] truncate text-xs font-mono text-zinc-600">
        {user.name}
      </span>
      <LogoutButton />
    </div>
  );
}


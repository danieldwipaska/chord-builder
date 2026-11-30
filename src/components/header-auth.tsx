import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";
import { LogoutButton } from "./logout-button";
import { MobileNavMenu } from "./mobile-nav-menu";

export async function HeaderAuth() {
  const user = await getCurrentUser();

  return (
    <>
      <div className="hidden sm:flex items-center gap-3">
        {user ? (
          <>
            <span className="hidden md:inline-block max-w-[160px] truncate text-xs font-mono text-zinc-600">
              {user.name}
            </span>
            <LogoutButton />
          </>
        ) : (
          <>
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
          </>
        )}
      </div>

      <MobileNavMenu user={user} />
    </>
  );
}

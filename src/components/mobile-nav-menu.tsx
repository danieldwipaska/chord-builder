"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, X } from "lucide-react";
import type { UserPublic } from "@/types/song";
import { LogoutButton } from "./logout-button";

type MobileNavMenuProps = {
  user: UserPublic | null;
};

export function MobileNavMenu({ user }: MobileNavMenuProps) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();

  const navItems = [
    { href: "/explore", label: "Public Sheets" },
    { href: "/editor", label: "Editor" },
    { href: "/songs", label: "My Sheets" },
  ];

  return (
    <div className="sm:hidden">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-label={open ? "Close navigation menu" : "Open navigation menu"}
        className="inline-flex h-9 w-9 items-center justify-center rounded border border-zinc-300 bg-white text-black hover:border-black transition-colors"
      >
        {open ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
      </button>

      {open && (
        <div className="absolute left-0 right-0 top-14 z-50 border-b border-black bg-white px-4 py-4 shadow-sm">
          <nav className="flex flex-col gap-1">
            {navItems.map((item) => {
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setOpen(false)}
                  className={`rounded px-3 py-2 text-sm font-medium transition-colors ${
                    active
                      ? "bg-black text-white"
                      : "text-zinc-800 hover:bg-zinc-100"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="mt-3 border-t border-zinc-200 pt-3">
            {user ? (
              <div className="flex items-center justify-between gap-3 px-1">
                <span className="truncate font-mono text-xs text-zinc-600">
                  {user.name}
                </span>
                <LogoutButton />
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                <Link
                  href="/login"
                  onClick={() => setOpen(false)}
                  className="rounded border border-zinc-300 bg-white px-3 py-2 text-center text-sm font-medium text-black hover:border-black"
                >
                  Sign in
                </Link>
                <Link
                  href="/register"
                  onClick={() => setOpen(false)}
                  className="rounded border border-black bg-black px-3 py-2 text-center text-sm font-medium text-white hover:bg-zinc-800"
                >
                  Register
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}


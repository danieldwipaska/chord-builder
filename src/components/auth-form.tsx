"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";

type AuthFormProps = {
  mode: "login" | "register";
};

export function AuthForm({ mode }: AuthFormProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = searchParams.get("next");

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const isRegister = mode === "register";

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const endpoint = isRegister ? "/api/auth/register" : "/api/auth/login";
      const payload = isRegister
        ? { name, email, password }
        : { email, password };

      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Authentication failed.");
        return;
      }

      const safeNext =
        nextPath && nextPath.startsWith("/") && !nextPath.startsWith("//")
          ? nextPath
          : "/songs";

      router.push(safeNext);
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="w-full max-w-md rounded border border-black bg-white p-6 sm:p-8">
      <h1 className="text-2xl font-bold tracking-tight text-black">
        {isRegister ? "Create Account" : "Sign In"}
      </h1>
      <p className="mt-1.5 text-sm text-zinc-600">
        {isRegister
          ? "Save and organize your lyric and chord sheets."
          : "Access your saved lyric and chord sheets."}
      </p>

      {error && (
        <div
          role="alert"
          className="mt-4 rounded border border-black bg-zinc-100 px-3 py-2.5 text-xs font-medium text-black"
        >
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="mt-6 space-y-4">
        {isRegister && (
          <div>
            <label
              htmlFor="name"
              className="block text-xs font-medium uppercase tracking-wider text-zinc-700 mb-1.5"
            >
              Name
            </label>
            <input
              id="name"
              type="text"
              required
              minLength={2}
              maxLength={60}
              autoComplete="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Alex Mercer"
              className="w-full rounded border border-zinc-300 bg-white px-3 py-2 text-sm text-black focus:border-black focus:outline-none"
            />
          </div>
        )}

        <div>
          <label
            htmlFor="email"
            className="block text-xs font-medium uppercase tracking-wider text-zinc-700 mb-1.5"
          >
            Email
          </label>
          <input
            id="email"
            type="email"
            required
            maxLength={120}
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className="w-full rounded border border-zinc-300 bg-white px-3 py-2 text-sm text-black focus:border-black focus:outline-none"
          />
        </div>

        <div>
          <label
            htmlFor="password"
            className="block text-xs font-medium uppercase tracking-wider text-zinc-700 mb-1.5"
          >
            Password
          </label>
          <input
            id="password"
            type="password"
            required
            minLength={isRegister ? 8 : 1}
            maxLength={128}
            autoComplete={isRegister ? "new-password" : "current-password"}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
            className="w-full rounded border border-zinc-300 bg-white px-3 py-2 text-sm text-black focus:border-black focus:outline-none"
          />
          {isRegister && (
            <p className="mt-1.5 text-[11px] text-zinc-500">
              Minimum 8 characters, including at least one letter and one number.
            </p>
          )}
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full rounded border border-black bg-black py-2.5 text-sm font-medium text-white hover:bg-zinc-800 transition-colors disabled:opacity-50"
        >
          {loading
            ? isRegister
              ? "Creating account..."
              : "Signing in..."
            : isRegister
            ? "Create Account"
            : "Sign In"}
        </button>
      </form>

      <div className="mt-6 border-t border-zinc-200 pt-4 text-xs text-zinc-600">
        {isRegister ? (
          <span>
            Already have an account?{" "}
            <Link href="/login" className="font-semibold text-black underline">
              Sign in
            </Link>
          </span>
        ) : (
          <span>
            Need an account?{" "}
            <Link
              href="/register"
              className="font-semibold text-black underline"
            >
              Register
            </Link>
          </span>
        )}
      </div>
    </div>
  );
}


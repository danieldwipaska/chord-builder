import { Suspense } from "react";
import { AuthForm } from "@/components/auth-form";

export default function LoginPage() {
  return (
    <main className="flex flex-1 items-center justify-center bg-zinc-50/40 px-4 py-12">
      <Suspense
        fallback={
          <div className="h-96 w-full max-w-md rounded border border-zinc-200 bg-white p-8" />
        }
      >
        <AuthForm mode="login" />
      </Suspense>
    </main>
  );
}


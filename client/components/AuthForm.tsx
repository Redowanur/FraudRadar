"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useState } from "react";
import GoogleButton from "@/components/GoogleButton";
import Logo from "@/components/Logo";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import type { AuthResponse } from "@/lib/types";

const inputCls =
  "w-full rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-sm placeholder:text-white/30 outline-none focus:border-brand-violet/70 focus:ring-2 focus:ring-brand-violet/30 transition";

export default function AuthForm({ mode }: { mode: "login" | "signup" }) {
  const router = useRouter();
  const { signIn } = useAuth();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const toDashboard = useCallback(() => router.push("/dashboard"), [router]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const auth = await api<AuthResponse>(
        mode === "signup" ? "/auth/register" : "/auth/login",
        {
          method: "POST",
          body: JSON.stringify(
            mode === "signup" ? { name, email, password } : { email, password },
          ),
        },
      );
      signIn(auth);
      toDashboard();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
      setBusy(false);
    }
  }

  return (
    <div className="relative flex min-h-dvh flex-1 items-center justify-center px-4 py-12">
      <div
        className="pointer-events-none absolute inset-0 opacity-50"
        style={{
          background:
            "radial-gradient(50% 40% at 50% 0%, rgba(139,92,246,0.25) 0%, transparent 70%)",
        }}
      />
      <div className="relative w-full max-w-md">
        <div className="mb-8 flex justify-center">
          <Logo />
        </div>
        <div className="rounded-2xl border border-white/10 bg-ink-raised p-8 glow-ring">
          <h1 className="text-center text-2xl font-semibold tracking-tight">
            {mode === "signup" ? "Create your account" : "Welcome back"}
          </h1>
          <p className="mt-2 text-center text-sm text-white/50">
            {mode === "signup"
              ? "Start reviewing risky payments in minutes."
              : "Sign in to open the review queue."}
          </p>

          <form onSubmit={submit} className="mt-8 space-y-4">
            {mode === "signup" && (
              <input
                className={inputCls}
                placeholder="Full name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                autoComplete="name"
              />
            )}
            <input
              className={inputCls}
              type="email"
              placeholder="Email address"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              autoComplete="email"
            />
            <input
              className={inputCls}
              type="password"
              placeholder={mode === "signup" ? "Password (min. 8 characters)" : "Password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength={mode === "signup" ? 8 : undefined}
              autoComplete={mode === "signup" ? "new-password" : "current-password"}
            />
            {error && (
              <p className="rounded-lg border border-risk/40 bg-risk/10 px-3 py-2 text-sm text-risk" role="alert">
                {error}
              </p>
            )}
            <button
              type="submit"
              disabled={busy}
              className="w-full rounded-xl bg-gradient-to-r from-brand-violet to-brand-fuchsia py-3 font-medium text-white transition-opacity hover:opacity-90 disabled:opacity-50"
            >
              {busy ? "One moment…" : mode === "signup" ? "Create account" : "Sign in"}
            </button>
          </form>

          <div className="my-6 flex items-center gap-3 text-xs text-white/30">
            <span className="h-px flex-1 bg-white/10" />
            or
            <span className="h-px flex-1 bg-white/10" />
          </div>

          <GoogleButton onSuccess={toDashboard} onError={setError} />
        </div>

        <p className="mt-6 text-center text-sm text-white/50">
          {mode === "signup" ? "Already have an account? " : "New to Fraud Radar? "}
          <Link
            href={mode === "signup" ? "/login" : "/signup"}
            className="font-medium text-brand-fuchsia hover:underline"
          >
            {mode === "signup" ? "Sign in" : "Create an account"}
          </Link>
        </p>
      </div>
    </div>
  );
}

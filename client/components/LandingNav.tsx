"use client";

import Link from "next/link";
import { useState } from "react";
import Logo from "@/components/Logo";
import { useAuth } from "@/lib/auth";

export default function LandingNav() {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);

  const links = (
    <>
      <a href="#layers" className="text-sm text-white/70 hover:text-white transition-colors">
        How it works
      </a>
      <a href="#scores" className="text-sm text-white/70 hover:text-white transition-colors">
        Risk scores
      </a>
      <a href="#metrics" className="text-sm text-white/70 hover:text-white transition-colors">
        Performance
      </a>
    </>
  );

  return (
    <header className="fixed inset-x-0 top-0 z-50 border-b border-white/5 bg-ink/70 backdrop-blur-xl">
      <nav className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <Logo />
        <div className="hidden md:flex items-center gap-8">{links}</div>
        <div className="hidden md:flex items-center gap-3">
          {user ? (
            <Link
              href="/dashboard"
              className="rounded-full bg-gradient-to-r from-brand-violet to-brand-fuchsia px-5 py-2 text-sm font-medium text-white hover:opacity-90 transition-opacity"
            >
              Open dashboard →
            </Link>
          ) : (
            <>
              <Link href="/login" className="text-sm text-white/70 hover:text-white transition-colors">
                Sign in
              </Link>
              <Link
                href="/signup"
                className="rounded-full bg-gradient-to-r from-brand-violet to-brand-fuchsia px-5 py-2 text-sm font-medium text-white hover:opacity-90 transition-opacity"
              >
                Get started →
              </Link>
            </>
          )}
        </div>
        <button
          className="md:hidden p-2 text-white/80"
          onClick={() => setOpen(!open)}
          aria-label="Toggle menu"
          aria-expanded={open}
        >
          <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2">
            {open ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
          </svg>
        </button>
      </nav>
      {open && (
        <div className="md:hidden border-t border-white/5 bg-ink/95 px-6 py-4 flex flex-col gap-4">
          {links}
          {user ? (
            <Link href="/dashboard" className="text-sm font-medium text-brand-fuchsia">
              Open dashboard →
            </Link>
          ) : (
            <div className="flex gap-4">
              <Link href="/login" className="text-sm text-white/70">
                Sign in
              </Link>
              <Link href="/signup" className="text-sm font-medium text-brand-fuchsia">
                Get started →
              </Link>
            </div>
          )}
        </div>
      )}
    </header>
  );
}

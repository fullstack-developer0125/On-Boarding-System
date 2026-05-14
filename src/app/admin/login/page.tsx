"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Wordmark from "@/components/Wordmark";
import { ScalesIcon, ShieldIcon, ArrowRightIcon, LockIcon } from "@/components/Icons";

export default function AdminLogin() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPwd, setShowPwd] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    const res = await fetch("/api/admin/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password })
    });
    if (res.ok) router.push("/admin");
    else {
      const data = await res.json().catch(() => ({}));
      setError(data.error || "Login failed");
    }
    setLoading(false);
  };

  return (
    <main className="min-h-screen grid lg:grid-cols-5 bg-sand">
      {/* Brand panel */}
      <aside className="lg:col-span-2 brand-panel text-white p-10 lg:p-14 flex flex-col justify-between min-h-[280px] lg:min-h-screen relative">
        <div className="relative z-10 flex items-start justify-between gap-4">
          <Wordmark tone="light" />
          <div className="hidden lg:flex w-12 h-12 rounded-full bg-white/5 ring-1 ring-white/10 backdrop-blur-sm items-center justify-center text-gold">
            <ScalesIcon size={20} />
          </div>
        </div>

        <div className="relative z-10 hidden lg:block animate-fade-up">
          <span className="block h-px w-12 bg-gold mb-6" />
          <blockquote className="font-serif italic text-2xl xl:text-3xl leading-snug text-white/95">
            “Counsel of the highest standard, delivered with discretion and care.”
          </blockquote>
          <div className="mt-6 flex items-center gap-3">
            <span className="text-xs uppercase tracking-[0.3em] text-white/50 font-medium">
              The firm · Established practice
            </span>
          </div>
        </div>

        <div className="relative z-10 hidden lg:flex flex-wrap items-center gap-3 text-[10px] text-white/40 uppercase tracking-[0.25em]">
          <span className="flex items-center gap-1.5"><ShieldIcon size={11} /> Confidential</span>
          <span className="h-px w-6 bg-white/20" />
          <span className="flex items-center gap-1.5"><LockIcon size={11} /> Audited</span>
          <span className="h-px w-6 bg-white/20" />
          <span>HTTPS</span>
        </div>
      </aside>

      {/* Form panel */}
      <section className="lg:col-span-3 flex items-center justify-center p-6 lg:p-12 relative">
        {/* Subtle decorative accent */}
        <div className="pointer-events-none absolute -top-20 right-10 w-72 h-72 rounded-full bg-gradient-to-br from-gold-100 to-transparent blur-3xl opacity-50" />

        <div className="relative w-full max-w-md animate-fade-up">
          <p className="text-[11px] uppercase tracking-[0.4em] text-gold-700 font-medium">
            Staff portal · Sign-in
          </p>
          <h1 className="font-serif text-4xl md:text-5xl text-ink-900 mt-3 leading-tight">
            Welcome
            <span className="italic text-ink-700"> back.</span>
          </h1>
          <p className="text-ink-500 mt-3 text-sm leading-relaxed max-w-sm">
            Sign in to manage onboarding invitations, review submitted documents and resend
            secure links.
          </p>

          <form onSubmit={submit} className="card card-body mt-9 space-y-5">
            <div>
              <label htmlFor="pwd">Password</label>
              <div className="relative">
                <input
                  id="pwd"
                  type={showPwd ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoFocus
                  required
                  placeholder="••••••••"
                  className="pr-12"
                />
                <button
                  type="button"
                  onClick={() => setShowPwd(!showPwd)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-ink-400 hover:text-ink-700 font-medium"
                  tabIndex={-1}
                >
                  {showPwd ? "Hide" : "Show"}
                </button>
              </div>
            </div>
            {error && (
              <div className="rounded-lg bg-red-50 border border-red-100 px-3 py-2.5 text-sm text-red-700 flex items-start gap-2 animate-fade-in">
                <span aria-hidden className="text-red-400">⚠</span>
                <span>{error}</span>
              </div>
            )}
            <button className="btn-primary w-full" disabled={loading}>
              {loading ? (
                <span className="flex items-center gap-2">
                  <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  Signing in…
                </span>
              ) : (
                <>Sign in <ArrowRightIcon size={14} /></>
              )}
            </button>
          </form>

          <div className="flex items-center gap-3 mt-8 text-xs text-ink-400">
            <span className="h-px flex-1 bg-ink-100" />
            <span className="uppercase tracking-[0.25em] text-[10px]">Secured by</span>
            <span className="h-px flex-1 bg-ink-100" />
          </div>
          <div className="flex items-center justify-center gap-6 mt-4 text-[10px] text-ink-400 uppercase tracking-[0.25em]">
            <span className="flex items-center gap-1.5"><LockIcon size={11} /> bcrypt</span>
            <span className="flex items-center gap-1.5"><ShieldIcon size={11} /> iron-session</span>
            <span className="flex items-center gap-1.5">HTTPS</span>
          </div>

          <p className="text-xs text-ink-400 mt-6 text-center">
            Access is restricted to authorised staff. All sign-in attempts are logged.
          </p>
        </div>
      </section>
    </main>
  );
}

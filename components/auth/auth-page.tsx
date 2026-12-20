"use client";

import Script from "next/script";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { inputClass } from "@/components/ui/input";
import { Wordmark } from "@/components/ui/wordmark";
import { authApi } from "@/lib/api/auth";
import { ApiError } from "@/lib/api/client";
import { useAuth } from "@/lib/auth/auth-context";
import { needsProfileSetup } from "@/lib/auth/guards";
import { readNext } from "@/lib/auth/next";
import { GOOGLE_SCRIPT, useGoogleSignIn } from "./use-google-signin";

type View = "choose" | "email" | "code";
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const RESEND_SECONDS = 30;

// The page after the landing: pick how to continue. One flow serves sign in and join (new accounts go on to /setup).
export function AuthPage() {
  const router = useRouter();
  const { status, user, refresh } = useAuth();
  const g = useGoogleSignIn({ theme: "filled_white", maxWidth: 360 });
  const { init } = g;
  const [view, setView] = useState<View>("choose");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [wait, setWait] = useState(0);

  // Signed in (any method): new profiles go to setup, everyone else where they were headed.
  useEffect(() => {
    if (status !== "authed") return;
    const next = readNext();
    router.replace(needsProfileSetup(user) ? `/setup?next=${encodeURIComponent(next)}` : next);
  }, [status, user, router]);

  // The Google button only exists in the first view: draw it again whenever we come back to it.
  useEffect(() => {
    if (view === "choose") init();
  }, [view, init]);

  useEffect(() => {
    if (wait <= 0) return;
    const t = window.setTimeout(() => setWait((w) => w - 1), 1000);
    return () => window.clearTimeout(t);
  }, [wait]);

  async function send(e?: React.FormEvent) {
    e?.preventDefault();
    if (busy) return;
    const v = email.trim().toLowerCase();
    if (!EMAIL.test(v)) return setError("Enter a valid email address.");
    setBusy(true);
    setError(null);
    try {
      await authApi.requestEmailOtp(v);
      setEmail(v);
      setCode("");
      setView("code");
      setWait(RESEND_SECONDS);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }

  async function verify(c: string) {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await authApi.verifyEmailOtp(email, c);
      if (!(await refresh())) throw new Error("Signed in, but we couldn't load your account. Please try again.");
      // The effect above takes over; busy stays on until the redirect.
    } catch (err) {
      setCode("");
      setError(err instanceof Error ? err.message : "Something went wrong.");
      setBusy(false);
    }
  }

  const back = () => {
    setError(null);
    setView(view === "code" ? "email" : "choose");
  };

  const title = view === "choose" ? "Continue to Anaija" : view === "email" ? "What's your email?" : "Check your email";
  const sub =
    view === "choose"
      ? "Choose how you want to continue. New here? We'll set you up."
      : view === "email"
        ? "We'll send you a 6-digit code. No password to remember."
        : `We sent a 6-digit code to ${email}.`;

  const option =
    "press flex h-[52px] w-full items-center justify-center gap-2.5 rounded-full bg-fg/[0.07] text-[15px] font-semibold text-fg ring-1 ring-fg/10 transition-colors hover:bg-fg/[0.12] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-fg/40";

  return (
    <div className="relative isolate flex min-h-dvh flex-col bg-bg text-fg">
      <Script src={GOOGLE_SCRIPT} strategy="afterInteractive" onReady={g.init} />
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-10"
        style={{ background: "radial-gradient(55% 40% at 50% 0%, color-mix(in srgb, var(--c-brand) 14%, transparent), transparent 70%)" }}
      />

      <header className="mx-auto flex w-full max-w-[440px] items-center px-5" style={{ paddingTop: "max(env(safe-area-inset-top), 14px)" }}>
        {view !== "choose" ? (
          <button type="button" aria-label="Back" onClick={back} className="-ml-2 grid size-11 place-items-center rounded-full text-fg">
            <Icon name="back" className="size-5" />
          </button>
        ) : (
          <button type="button" aria-label="Back" onClick={() => router.push("/")} className="-ml-2 grid size-11 place-items-center rounded-full text-fg">
            <Icon name="back" className="size-5" />
          </button>
        )}
        <span className="ml-auto">
          <Wordmark size={30} />
        </span>
      </header>

      <main className="mx-auto flex w-full max-w-[440px] flex-1 flex-col justify-center px-6 pb-10 pt-4">
        <div key={view} className="rise">
          <h1 className="text-[32px] font-extrabold leading-[1.1] tracking-[-0.03em]">{title}</h1>
          <p className="mt-2 text-[15px] leading-snug text-muted">{sub}</p>
        </div>

        {view === "choose" && (
          <div className="mt-8 flex flex-col gap-3">
            <div className="flex min-h-[52px] w-full justify-center" aria-busy={g.busy}>
              <div ref={g.btnRef} style={{ colorScheme: "light" }} className={`flex min-h-[44px] w-full justify-center ${g.busy ? "pointer-events-none opacity-50" : ""}`} />
            </div>
            {g.busy && <p className="text-center text-[13px] text-muted">Signing you in…</p>}
            {g.error && <p role="alert" className="text-center text-[13px] text-danger">{g.error}</p>}

            <div className="my-1 flex items-center gap-3 text-[12px] text-muted" aria-hidden>
              <span className="h-px flex-1 bg-fg/10" />
              or
              <span className="h-px flex-1 bg-fg/10" />
            </div>

            <button type="button" onClick={() => setView("email")} className={option}>
              <Icon name="message" className="size-5" />
              Continue with email
            </button>

            <button type="button" onClick={() => router.push(readNext())} className="mt-2 text-center text-[14px] font-semibold text-muted">
              Browse as guest
            </button>
          </div>
        )}

        {view === "email" && (
          <form onSubmit={send} className="mt-8 flex flex-col gap-4">
            <input
              type="email"
              inputMode="email"
              autoComplete="email"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              autoFocus
              aria-label="Email address"
              placeholder="you@example.com"
              value={email}
              disabled={busy}
              onChange={(e) => { setEmail(e.target.value); setError(null); }}
              className={inputClass}
            />
            {error && <p role="alert" className="text-sm text-danger">{error}</p>}
            <Button type="submit" disabled={busy || !EMAIL.test(email.trim())} className="h-14 w-full">
              {busy ? "Sending…" : "Send code"}
            </Button>
          </form>
        )}

        {view === "code" && (
          <div className="mt-8 flex flex-col gap-4">
            <input
              value={code}
              inputMode="numeric"
              autoComplete="one-time-code"
              autoFocus
              maxLength={6}
              aria-label="6-digit code"
              placeholder="······"
              disabled={busy}
              onChange={(e) => {
                const v = e.target.value.replace(/\D/g, "").slice(0, 6);
                setCode(v);
                setError(null);
                if (v.length === 6) void verify(v);
              }}
              className={`${inputClass} text-center text-[28px] font-extrabold tracking-[0.5em]`}
            />
            {busy && <p className="text-center text-[13px] text-muted">Checking…</p>}
            {error && <p role="alert" className="text-center text-sm text-danger">{error}</p>}
            <button
              type="button"
              disabled={busy || wait > 0}
              onClick={() => void send()}
              className="mx-auto text-[14px] font-semibold text-fg disabled:text-muted"
            >
              {wait > 0 ? `Resend code in ${wait}s` : "Resend code"}
            </button>
          </div>
        )}

        <p className="mt-10 text-center text-[12px] leading-normal text-muted">By continuing, you agree to our Terms of Service and Privacy Policy.</p>
      </main>
    </div>
  );
}

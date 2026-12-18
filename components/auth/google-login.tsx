/* eslint-disable @next/next/no-img-element */
"use client";

import Link from "next/link";
import Script from "next/script";
import { Playfair_Display } from "next/font/google";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth/auth-context";
import { needsProfileSetup } from "@/lib/auth/guards";
import { readNext } from "@/lib/auth/next";
import { Showcase } from "./showcase";
import { GOOGLE_SCRIPT, useGoogleSignIn } from "./use-google-signin";

const playfair = Playfair_Display({ subsets: ["latin"], weight: "500", display: "swap" });

// Dedicated route: stays as the fallback for direct navigation. Normal in-app sign-in uses the auth modal.
export function GoogleLogin() {
  const router = useRouter();
  const { status, user } = useAuth();
  const { btnRef, busy, error, init } = useGoogleSignIn();

  // Mirrors _navigate(): new / incomplete profiles go to setup, everyone else to the feed.
  useEffect(() => {
    if (status === "authed") {
      const next = readNext();
      router.replace(needsProfileSetup(user) ? `/setup?next=${encodeURIComponent(next)}` : next);
    }
  }, [status, user, router]);

  return (
    <div className="relative isolate flex min-h-dvh flex-col overflow-hidden bg-bg md:grid md:grid-cols-[1.15fr_1fr]">
      <Script src={GOOGLE_SCRIPT} strategy="afterInteractive" onReady={init} />

      {/* ambient light: a single warm bloom behind the phones, a faint cool one far corner */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-10"
        style={{
          background:
            "radial-gradient(50% 42% at 28% 40%, color-mix(in srgb, var(--color-brand, #ffd84d) 14%, transparent), transparent 72%)," +
            "radial-gradient(40% 35% at 100% 100%, color-mix(in srgb, var(--color-info, #4c8dff) 9%, transparent), transparent 70%)",
        }}
      />

      {/* showcase */}
      <section
        className="relative flex flex-none flex-col items-center justify-center px-6 md:min-h-dvh md:py-12"
        style={{ paddingTop: "max(env(safe-area-inset-top), 12px)" }}
      >
        <div className="mb-8 hidden max-w-[460px] text-center md:block">
          <h2 className={`${playfair.className} text-[48px] font-medium leading-[1.05] tracking-[-0.025em] text-fg`}>
            Hustle. Flex. <span className="text-brand">Earn.</span>
          </h2>
          <p className="mx-auto mt-3.5 max-w-[34ch] text-[15px] leading-snug text-fg/55">
            Reels, stories and a campus marketplace, all in one app.
          </p>
        </div>
        <div className="w-full [mask-image:linear-gradient(to_bottom,#000_58%,transparent)] md:[mask-image:none]">
          <Showcase />
        </div>
      </section>

      {/* sign in */}
      <section
        className="relative z-10 flex flex-1 flex-col justify-end px-7 md:justify-center md:border-l md:border-fg/[0.07] md:bg-fg/[0.015] md:px-14"
        style={{ paddingBottom: "max(env(safe-area-inset-bottom), 20px)" }}
      >
        <div className="login-rise mx-auto w-full max-w-[360px]" style={{ animationDelay: "120ms" }}>
          <img src="/brand/anaija_logo_master.svg" alt="Anaija" className="mx-auto h-[68px] w-auto md:h-[80px]" />

          <h1 className="mt-6 text-center text-[28px] font-semibold leading-[1.15] tracking-[-0.03em] text-fg md:text-[32px]">
            Welcome to Anaija
          </h1>
          <p className="mt-2 text-center text-[15px] leading-snug text-fg/55">
            Where entertainment meets opportunity <span aria-hidden>🇳🇬</span>
          </p>

          <div className="mt-9 flex flex-col items-center">
            <div className="flex min-h-[44px] w-full justify-center" aria-busy={busy}>
              <div
                ref={btnRef}
                style={{ colorScheme: "light" }}
                className={`transition-opacity duration-200 ${busy ? "pointer-events-none opacity-50" : ""}`}
              />
            </div>

            <div className="mt-3 min-h-[20px] text-center" aria-live="polite">
              {busy && <p className="text-[13px] text-fg/60">Signing you in…</p>}
              {error && (
                <p role="alert" className="text-[13px] text-danger">
                  {error}
                </p>
              )}
            </div>

            <div className="mt-2 flex w-full items-center gap-3 text-[12px] text-fg/30" aria-hidden>
              <span className="h-px flex-1 bg-fg/10" />
              or
              <span className="h-px flex-1 bg-fg/10" />
            </div>

            <Link
              href="/"
              onClick={(e) => {
                e.preventDefault();
                router.push(readNext());
              }}
              className="press mt-4 inline-flex h-11 w-full items-center justify-center rounded-full bg-fg/[0.07] text-[15px] font-semibold text-fg ring-1 ring-fg/10 transition-colors hover:bg-fg/[0.12] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-fg/40"
            >
              Browse as guest
            </Link>

            <p className="mt-6 text-center text-[12px] leading-normal text-fg/40">
              By continuing, you agree to our
              <br />
              <span className="text-fg/70 underline decoration-fg/25 underline-offset-2">Terms of Service</span> and{" "}
              <span className="text-fg/70 underline decoration-fg/25 underline-offset-2">Privacy Policy</span>.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}

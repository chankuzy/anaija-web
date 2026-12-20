/* eslint-disable @next/next/no-img-element */
"use client";

import Script from "next/script";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Icon, type IconName } from "@/components/ui/icon";
import { Wordmark } from "@/components/ui/wordmark";
import { useAuth } from "@/lib/auth/auth-context";
import { needsProfileSetup } from "@/lib/auth/guards";
import { readNext } from "@/lib/auth/next";
import { GOOGLE_SCRIPT, useGoogleSignIn } from "./use-google-signin";

// Floats over dark app screenshots, so it is dark glass with white text in every theme (same chip as the landing).
function Chip({ icon, label, className, delay }: { icon: IconName; label: string; className: string; delay: string }) {
  return (
    <span
      className={`lp-float absolute z-20 inline-flex items-center gap-2 rounded-full bg-black/45 py-2 pl-2.5 pr-4 text-[13px] font-semibold text-white ring-1 ring-white/20 backdrop-blur-md ${className}`}
      style={{ animationDelay: delay, boxShadow: "0 12px 32px -10px rgba(0,0,0,0.5)" }}
    >
      <span className="grid size-7 place-items-center rounded-full bg-brand text-brand-fg">
        <Icon name={icon} tone="none" className="size-4" />
      </span>
      {label}
    </span>
  );
}

function Phone({ src, className, style, eager }: { src: string; className: string; style?: React.CSSProperties; eager?: boolean }) {
  return (
    <div className={`absolute overflow-hidden rounded-[30px] bg-card ring-1 ring-fg/15 ${className}`} style={{ boxShadow: "0 36px 70px -26px rgba(40,30,90,0.45)", ...style }}>
      <img src={src} alt="" loading={eager ? "eager" : "lazy"} decoding="async" className="size-full object-cover" draggable={false} />
      <span aria-hidden className="pointer-events-none absolute inset-0 rounded-[30px] ring-1 ring-inset ring-white/10" />
    </div>
  );
}

// Dedicated route: stays as the fallback for direct navigation. Normal in-app sign-in uses the auth modal.
export function GoogleLogin() {
  const router = useRouter();
  const { status, user } = useAuth();
  const { btnRef, busy, error, init } = useGoogleSignIn({ theme: "filled_white", maxWidth: 320 });

  // Mirrors _navigate(): new / incomplete profiles go to setup, everyone else to the feed.
  useEffect(() => {
    if (status === "authed") {
      const next = readNext();
      router.replace(needsProfileSetup(user) ? `/setup?next=${encodeURIComponent(next)}` : next);
    }
  }, [status, user, router]);

  const back = () => (window.history.length > 1 ? router.back() : router.replace("/"));
  const withEmail = () => {
    const next = readNext();
    router.push(`/auth?mode=signin${next === "/" ? "" : `&next=${encodeURIComponent(next)}`}`);
  };

  return (
    <div className="landing relative isolate flex min-h-dvh flex-col overflow-x-clip bg-bg text-fg">
      <Script src={GOOGLE_SCRIPT} strategy="afterInteractive" onReady={init} />

      {/* ambient light, identical to the landing: brand bloom top-right, cool bloom left, soft floor glow */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-10"
        style={{
          background:
            "radial-gradient(55% 45% at 85% 8%, color-mix(in srgb, var(--c-brand) 17%, transparent), transparent 70%)," +
            "radial-gradient(40% 35% at 0% 38%, color-mix(in srgb, var(--color-shishi-blue) 11%, transparent), transparent 70%)," +
            "radial-gradient(60% 30% at 50% 105%, color-mix(in srgb, var(--c-brand) 8%, transparent), transparent 70%)",
        }}
      />

      <header className="mx-auto flex w-full max-w-[1160px] items-center px-5 pb-1" style={{ paddingTop: "max(env(safe-area-inset-top), 14px)" }}>
        <button type="button" aria-label="Back" onClick={back} className="press -ml-2 mr-1 grid size-11 place-items-center rounded-full text-fg transition-colors hover:bg-fg/8">
          <Icon name="back" className="size-5" />
        </button>
        <Wordmark size={32} />
      </header>

      <main
        className="mx-auto grid w-full max-w-[1160px] flex-1 items-center gap-4 px-5 pt-1 lg:grid-cols-[0.9fr_1.1fr] lg:gap-12"
        style={{ paddingBottom: "max(env(safe-area-inset-bottom), 24px)" }}
      >
        <section className="mx-auto w-full max-w-[400px] lg:mx-0">
          <h1 className="rise text-[40px] font-extrabold leading-[1.04] tracking-[-0.04em] sm:text-[48px]" style={{ ["--i" as string]: 1 }}>
            Welcome
            <br />
            <span className="text-brand-ink">back.</span>
          </h1>
          <p className="rise mt-3 text-[16px] font-medium leading-snug text-muted" style={{ ["--i" as string]: 2 }}>
            Pick up where you left off. Your people are waiting.
          </p>

          <div className="rise mt-7 flex flex-col gap-3" style={{ ["--i" as string]: 3 }}>
            <div className="flex min-h-[52px] w-full justify-center" aria-busy={busy}>
              <div ref={btnRef} style={{ colorScheme: "light" }} className={`flex min-h-[44px] w-full justify-center transition-opacity duration-200 ${busy ? "pointer-events-none opacity-50" : ""}`} />
            </div>

            <div className="min-h-[18px] text-center" aria-live="polite">
              {busy && <p className="text-[13px] text-muted">Signing you in…</p>}
              {error && (
                <p role="alert" className="text-[13px] text-danger">
                  {error}
                </p>
              )}
            </div>

            <div className="flex items-center gap-3 text-[12px] text-muted" aria-hidden>
              <span className="h-px flex-1 bg-fg/10" />
              or
              <span className="h-px flex-1 bg-fg/10" />
            </div>

            <button
              type="button"
              onClick={withEmail}
              className="press flex h-14 w-full items-center justify-center gap-2.5 rounded-full bg-gradient-to-r from-brand to-brand-hover text-[16px] font-extrabold text-brand-fg"
              style={{ boxShadow: "0 14px 44px -10px var(--c-brand-glow)" }}
            >
              <Icon name="message" tone="none" className="size-5" />
              Continue with email
            </button>

            <button
              type="button"
              onClick={() => router.push(readNext())}
              className="press h-12 w-full rounded-full bg-fg/8 text-[15px] font-semibold text-fg ring-1 ring-fg/15 backdrop-blur transition-colors hover:bg-fg/14"
            >
              Browse as guest
            </button>

            <p className="mt-2 text-center text-[12px] leading-normal text-muted lg:text-left">By continuing, you agree to our Terms of Service and Privacy Policy.</p>
          </div>
        </section>

        {/* collage: real app screens, tilted and layered, with floating chips (same as the landing, shorter on phones) */}
        <section aria-hidden className="rise relative order-first mx-auto h-[250px] w-full max-w-[380px] sm:h-[400px] sm:max-w-[460px] lg:order-last lg:h-[560px]" style={{ ["--i" as string]: 0 }}>
          <div className="absolute left-1/2 top-1/2 size-[70%] -translate-x-1/2 -translate-y-1/2 rounded-full bg-brand/14 blur-[110px]" />
          <Phone src="/brand/auth/feed.jpg" className="left-[2%] top-[14%] aspect-[9/19] w-[40%]" style={{ transform: "rotate(-7deg)" }} />
          <Phone src="/brand/auth/profile.jpg" className="right-[2%] top-[4%] aspect-[9/19] w-[40%]" style={{ transform: "rotate(7deg)" }} />
          <Phone src="/brand/auth/reel.jpg" eager className="left-1/2 top-[8%] z-10 aspect-[9/19] w-[46%] -translate-x-1/2" />
          <Chip icon="clapperboardPlay" label="Reels" className="left-[-2%] top-[8%] sm:left-[2%]" delay="0s" />
          <Chip icon="shop" label="Marketplace" className="right-[-2%] top-[52%] sm:right-[0%]" delay="1.2s" />
          <Chip icon="usersGroupRounded" label="Communities" className="bottom-[6%] left-[2%]" delay="2.2s" />
        </section>
      </main>
    </div>
  );
}

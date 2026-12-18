/* eslint-disable @next/next/no-img-element */
"use client";

import { useEffect, useState } from "react";
import { Icon, type IconName } from "@/components/ui/icon";
import { Wordmark } from "@/components/ui/wordmark";
import { openAuth } from "@/lib/auth/auth-modal";
import { readNext } from "@/lib/auth/next";

const PHRASES = [
  "Find your people. Discover your opportunities.",
  "Learn together. Grow together.",
  "Create, share and build your audience.",
  "Buy, sell and turn connections into opportunities.",
  "Discover what’s happening around you.",
  "Hustle. Flex. Earn.",
];

const TOPICS: { icon: IconName; label: string }[] = [
  { icon: "school", label: "Course resources" },
  { icon: "usersGroupRounded", label: "Communities" },
  { icon: "clapperboardPlay", label: "Reels" },
  { icon: "shop", label: "Campus marketplace" },
  { icon: "pen", label: "Creators" },
  { icon: "stars", label: "Earn Shishi" },
  { icon: "message", label: "Conversations" },
];

export type LandingSpace = { slug: string; name: string; avatar: string | null };

// Starts on the full first phrase (SSR, no-JS and reduced-motion all get real copy), then rotates.
function useTypewriter(phrases: string[]) {
  const [text, setText] = useState(phrases[0]);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let i = 0, n = phrases[0].length, mode: "hold" | "del" | "type" = "hold", t = 0;
    const at = (ms: number) => { t = window.setTimeout(step, ms); };
    function step() {
      if (mode === "hold") { mode = "del"; return at(30); }
      if (mode === "del") {
        n -= 1; setText(phrases[i].slice(0, n));
        if (n <= 0) { i = (i + 1) % phrases.length; mode = "type"; return at(320); }
        return at(26);
      }
      n += 1; setText(phrases[i].slice(0, n));
      if (n >= phrases[i].length) { mode = "hold"; return at(2100); }
      at(52);
    }
    at(2400);
    return () => window.clearTimeout(t);
  }, [phrases]);
  return text;
}

function Chip({ icon, label, className, delay }: { icon: IconName; label: string; className: string; delay: string }) {
  return (
    <span
      className={`lp-float absolute z-20 inline-flex items-center gap-2 rounded-full bg-fg/7 py-2 pl-2.5 pr-4 text-[13px] font-semibold text-fg ring-1 ring-fg/10 backdrop-blur-md ${className}`}
      style={{ animationDelay: delay, boxShadow: "0 12px 32px -10px rgba(0,0,0,0.35)" }}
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
    <div className={`absolute overflow-hidden rounded-[30px] bg-card ring-1 ring-fg/15 ${className}`} style={{ boxShadow: "0 36px 70px -26px rgba(40,30,90,0.4)", ...style }}>
      <img src={src} alt="" loading={eager ? "eager" : "lazy"} decoding="async" className="size-full object-cover" draggable={false} />
      <span aria-hidden className="pointer-events-none absolute inset-0 rounded-[30px] ring-1 ring-inset ring-fg/10" />
    </div>
  );
}

export function AuthLanding({ inviter, spaces = [] }: { inviter?: string | null; spaces?: LandingSpace[] }) {
  const text = useTypewriter(PHRASES);
  const go = (mode: "join" | "signin") => () => {
    const next = readNext();
    openAuth({ mode, next: next === "/" ? undefined : next });
  };
  const faces = spaces.filter((s) => s.avatar).slice(0, 5);

  return (
    <div className="relative isolate min-h-dvh overflow-x-clip bg-bg text-fg">
      {/* ambient light: one brand bloom top-right, one cool bloom left, a soft floor glow */}
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10"
        style={{ background:
          "radial-gradient(55% 45% at 85% 8%, color-mix(in srgb, var(--c-brand) 17%, transparent), transparent 70%)," +
          "radial-gradient(40% 35% at 0% 38%, color-mix(in srgb, var(--color-shishi-blue) 11%, transparent), transparent 70%)," +
          "radial-gradient(60% 30% at 50% 105%, color-mix(in srgb, var(--c-brand) 8%, transparent), transparent 70%)" }} />

      <header className="mx-auto flex h-16 w-full max-w-[1160px] items-center justify-between px-5" style={{ paddingTop: "env(safe-area-inset-top)" }}>
        <Wordmark />
        <button type="button" onClick={go("signin")} className="h-10 rounded-full bg-fg/8 px-5 text-[14px] font-semibold text-fg ring-1 ring-fg/12 backdrop-blur transition-colors hover:bg-fg/14">
          Sign in
        </button>
      </header>

      <main className="mx-auto grid w-full max-w-[1160px] items-center gap-6 px-5 pb-28 pt-2 md:pb-14 lg:min-h-[calc(100dvh-10rem)] lg:grid-cols-[1.05fr_0.95fr] lg:gap-10">
        <section>
          {inviter && <p className="rise mb-4 text-[14px] font-semibold text-muted">{inviter} invited you to Anaija</p>}
          <p className="rise inline-flex items-center gap-2 rounded-full bg-fg/8 px-3.5 py-1.5 text-[12px] font-semibold tracking-wide text-fg ring-1 ring-fg/12 backdrop-blur" style={{ ["--i" as string]: 0 }}>
            <span className="size-1.5 rounded-full bg-brand" /> Your campus. A whole world inside.
          </p>

          {/* Every phrase is stacked invisibly in one grid cell, so the height is reserved and typing never shifts layout. */}
          <h1 className="rise mt-5 text-[clamp(2.2rem,8vw,4.6rem)] font-extrabold leading-[1.04] tracking-[-0.035em]" style={{ ["--i" as string]: 1 }}>
            <span className="sr-only">Find your people. Discover your opportunities.</span>
            <span aria-hidden className="grid">
              {PHRASES.map((p) => <span key={p} className="invisible col-start-1 row-start-1">{p}</span>)}
              <span className="col-start-1 row-start-1">
                <span className="bg-gradient-to-br from-fg via-fg to-brand bg-clip-text text-transparent">{text}</span>
                <span className="tw-caret ml-[3px] inline-block h-[0.88em] w-[3px] translate-y-[0.1em] rounded-full bg-brand" />
              </span>
            </span>
          </h1>

          <p className="rise mt-6 max-w-[34ch] text-[clamp(1.05rem,2.6vw,1.4rem)] font-semibold leading-snug tracking-tight text-fg" style={{ ["--i" as string]: 2 }}>
            More than a social platform. A place where opportunities find you.
          </p>
          <p className="rise mt-2 max-w-[50ch] text-[15px] leading-[1.6] text-muted" style={{ ["--i" as string]: 3 }}>
            Communities, Reels, a campus marketplace and ways to earn. Everything happening around your interests, in one place.
          </p>

          <div className="rise mt-8 hidden flex-col gap-3 sm:flex-row md:flex" style={{ ["--i" as string]: 4 }}>
            <button type="button" onClick={go("join")} className="press h-14 rounded-full bg-gradient-to-r from-brand to-brand-hover px-9 text-[16px] font-extrabold text-brand-fg sm:min-w-[210px]" style={{ boxShadow: "0 14px 44px -10px var(--color-brand-glow)" }}>
              Create account
            </button>
            <button type="button" onClick={go("signin")} className="press h-14 rounded-full bg-fg/8 px-9 text-[16px] font-semibold text-fg ring-1 ring-fg/15 backdrop-blur transition-colors hover:bg-fg/14 sm:min-w-[160px]">
              Sign in
            </button>
          </div>

          {faces.length > 0 && (
            <div className="rise mt-7 hidden items-center gap-3 md:flex" style={{ ["--i" as string]: 5 }}>
              <span className="flex">
                {faces.map((s, k) => (
                  <img key={s.slug} src={s.avatar!} alt="" width={32} height={32} loading="lazy" decoding="async" className={`size-8 rounded-full object-cover ring-2 ring-bg ${k ? "-ml-2.5" : ""}`} />
                ))}
              </span>
              <span className="text-[13px] text-muted">Communities already happening on Anaija</span>
            </div>
          )}
        </section>

        {/* collage: real app screens, tilted and layered, with floating chips */}
        <section aria-hidden className="rise relative order-first mx-auto h-[290px] w-full max-w-[400px] sm:h-[440px] sm:max-w-[460px] lg:order-last lg:h-[580px]" style={{ ["--i" as string]: 3 }}>
          <div className="absolute left-1/2 top-1/2 size-[70%] -translate-x-1/2 -translate-y-1/2 rounded-full bg-brand/14 blur-[110px]" />
          <Phone src="/brand/auth/feed.jpg" className="left-[2%] top-[14%] aspect-[9/19] w-[40%]" style={{ transform: "rotate(-7deg)" }} />
          <Phone src="/brand/auth/profile.jpg" className="right-[2%] top-[4%] aspect-[9/19] w-[40%]" style={{ transform: "rotate(7deg)" }} />
          <Phone src="/brand/auth/reel.jpg" eager className="left-1/2 top-[8%] z-10 aspect-[9/19] w-[46%] -translate-x-1/2" />
          <Chip icon="clapperboardPlay" label="Reels" className="left-[-2%] top-[8%] sm:left-[2%]" delay="0s" />
          <Chip icon="shop" label="Marketplace" className="right-[-2%] top-[52%] sm:right-[0%]" delay="1.2s" />
          <Chip icon="usersGroupRounded" label="Communities" className="bottom-[6%] left-[2%]" delay="2.2s" />
        </section>
      </main>

      {/* topics strip */}
      <div className="relative pb-24 md:pb-14" style={{ maskImage: "linear-gradient(90deg, transparent, #000 8%, #000 92%, transparent)", WebkitMaskImage: "linear-gradient(90deg, transparent, #000 8%, #000 92%, transparent)" }}>
        <div className="lp-marquee">
          {[0, 1].map((copy) =>
            TOPICS.map((t) => (
              <span key={`${copy}-${t.label}`} aria-hidden={copy === 1} className={`${copy === 1 ? "lp-dup" : ""} mr-3 inline-flex shrink-0 items-center gap-2 rounded-full bg-fg/6 px-4 py-2.5 text-[14px] font-semibold text-fg ring-1 ring-fg/10`}>
                <Icon name={t.icon} tone="none" className="size-[18px] text-brand-ink" />
                {t.label}
              </span>
            )),
          )}
        </div>
        <p className="mx-auto mt-6 max-w-[1160px] px-5 text-[12px] leading-normal text-muted">By continuing, you agree to our Terms of Service and Privacy Policy.</p>
      </div>

      {/* mobile: the action is always one thumb away */}
      <div className="fixed inset-x-0 bottom-0 z-30 md:hidden" style={{ paddingBottom: "max(env(safe-area-inset-bottom), 14px)", background: "linear-gradient(to top, var(--c-bg) 55%, transparent)" }}>
        <div className="mx-auto flex max-w-[480px] gap-2.5 px-5 pt-6">
          <button type="button" onClick={go("join")} className="press h-14 flex-1 rounded-full bg-gradient-to-r from-brand to-brand-hover text-[16px] font-extrabold text-brand-fg" style={{ boxShadow: "0 12px 36px -10px var(--color-brand-glow)" }}>
            Create account
          </button>
          <button type="button" onClick={go("signin")} className="press h-14 rounded-full bg-fg/10 px-6 text-[15px] font-semibold text-fg ring-1 ring-fg/15 backdrop-blur">
            Sign in
          </button>
        </div>
      </div>
    </div>
  );
}

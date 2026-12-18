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

const PILLARS: { icon: IconName; title: string; sub: string }[] = [
  { icon: "school", title: "Academics", sub: "Course resources and class communities" },
  { icon: "usersGroupRounded", title: "Communities", sub: "People who share your interests" },
  { icon: "clapperboardPlay", title: "Discovery", sub: "Posts, conversations and Reels" },
  { icon: "shop", title: "Marketplace", sub: "Discover, buy and sell" },
  { icon: "pen", title: "Creators", sub: "Publish and grow an audience" },
  { icon: "stars", title: "Opportunities", sub: "Take part, contribute, earn Shishi" },
];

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

export function AuthLanding({ inviter }: { inviter?: string | null }) {
  const text = useTypewriter(PHRASES);
  const go = (mode: "join" | "signin") => () => {
    const next = readNext();
    openAuth({ mode, next: next === "/" ? undefined : next });
  };

  return (
    <div className="relative isolate min-h-dvh overflow-x-clip bg-bg text-fg">
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[70dvh]"
        style={{ background: "radial-gradient(60% 55% at 78% 0%, color-mix(in srgb, var(--color-brand) 26%, transparent), transparent 70%), radial-gradient(45% 40% at 5% 30%, color-mix(in srgb, var(--color-shishi-blue) 14%, transparent), transparent 70%)" }} />

      <header className="mx-auto flex h-16 w-full max-w-[1080px] items-center justify-between px-5" style={{ paddingTop: "env(safe-area-inset-top)" }}>
        <Wordmark />
        <button type="button" onClick={go("signin")} className="h-11 rounded-full px-4 text-[14px] font-semibold text-fg transition-colors hover:bg-surface-interactive">Sign in</button>
      </header>

      <main className="mx-auto w-full max-w-[1080px] px-5 pb-12 pt-10 md:pt-20">
        <div className="max-w-[720px]">
          {inviter && <p className="rise mb-4 text-[14px] font-semibold text-muted">{inviter} invited you to Anaija</p>}
          <p className="rise text-micro font-semibold uppercase tracking-[0.18em] text-muted" style={{ ["--i" as string]: 0 }}>Anaija</p>

          <h1 className="rise mt-4 text-[clamp(2.1rem,7.4vw,4.1rem)] font-extrabold leading-[1.06] tracking-[-0.03em]" style={{ ["--i" as string]: 1 }}>
            <span className="sr-only">Find your people. Discover your opportunities.</span>
            <span aria-hidden className="grid">
              {PHRASES.map((p) => (
                <span key={p} className="invisible col-start-1 row-start-1">{p}</span>
              ))}
              <span className="col-start-1 row-start-1">
                {text}
                <span className="tw-caret ml-[2px] inline-block h-[0.9em] w-[3px] translate-y-[0.1em] rounded-full bg-brand" />
              </span>
            </span>
          </h1>

          <p className="rise mt-6 text-[clamp(1.05rem,2.6vw,1.35rem)] font-semibold leading-snug tracking-tight" style={{ ["--i" as string]: 2 }}>
            More than a social platform. A place where opportunities find you.
          </p>
          <p className="rise mt-2 max-w-[52ch] text-[15px] leading-[1.55] text-muted" style={{ ["--i" as string]: 3 }}>
            Discover communities, explore ideas, find products, create, connect and earn. Everything happening around your interests, in one place.
          </p>

          <div className="rise mt-8 flex flex-col gap-2.5 sm:flex-row" style={{ ["--i" as string]: 4 }}>
            <button type="button" onClick={go("join")} className="press h-14 rounded-full bg-fg px-8 text-[16px] font-bold text-bg sm:min-w-[200px]">Create account</button>
            <button type="button" onClick={go("signin")} className="press h-14 rounded-full bg-surface-interactive px-8 text-[16px] font-semibold text-fg sm:min-w-[160px]">Sign in</button>
          </div>
        </div>

        <ul className="rise mt-14 grid gap-x-10 border-t border-line sm:grid-cols-2 lg:grid-cols-3" style={{ ["--i" as string]: 5 }}>
          {PILLARS.map((p) => (
            <li key={p.title} className="flex items-start gap-3.5 border-b border-line py-4">
              <Icon name={p.icon} tone="none" className="mt-0.5 size-6 shrink-0 text-brand-ink" />
              <span>
                <span className="block text-[15px] font-bold">{p.title}</span>
                <span className="block text-[13px] leading-snug text-muted">{p.sub}</span>
              </span>
            </li>
          ))}
        </ul>

        <p className="mt-8 text-[12px] leading-normal text-muted">By continuing, you agree to our Terms of Service and Privacy Policy.</p>
      </main>
    </div>
  );
}

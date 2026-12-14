"use client";

import { useEffect, useState } from "react";
import { Icon, type IconName } from "@/components/ui/icon";
import { useHint } from "@/lib/onboarding/hints";

type Stage = { kicker: string; title: string; body: string; icons: IconName[]; from: string; to: string };

const STAGES: Stage[] = [
  {
    kicker: "Welcome",
    title: "Hustle. Flex. Earn.",
    body: "Anaija is where you create, connect, trade and earn, all in one place. Everything here is built to reward people who actually show up.",
    icons: ["home", "user", "shop"],
    from: "#6652D8",
    to: "#8A78FF",
  },
  {
    kicker: "Your environment",
    title: "Four spaces, one app",
    body: "Home is your feed. Discover finds people and opportunities. Communities are your campus and interest groups. Market is where you buy and sell for free.",
    icons: ["home", "search", "usersGroupRounded", "shop"],
    from: "#8A78FF",
    to: "#299DCE",
  },
  {
    kicker: "Meet Shishi",
    title: "Earn it. Hold it. Spend it.",
    body: "Shishi is Anaija's reward currency. You earn it for real contribution and spend it on eligible boosts and products. It isn't cash, and it can't be withdrawn or sent to others.",
    icons: ["user", "shop", "clapperboardPlay"],
    from: "#299DCE",
    to: "#6652D8",
  },
  {
    kicker: "Participation",
    title: "Show up in a way that counts",
    body: "Streaks and milestones come from meaningful actions, like publishing something real or joining a conversation. Opening the app, likes and views don't count.",
    icons: ["plus", "message", "bell"],
    from: "#6652D8",
    to: "#299DCE",
  },
  {
    kicker: "Rewards",
    title: "Climb the weekly board",
    body: "Top contributors are ranked by Shishi earned this week, not by balance, so spending never lowers your score. Anaija Verified products will accept Shishi only where they say so.",
    icons: ["user", "shop", "bell"],
    from: "#8A78FF",
    to: "#6652D8",
  },
  {
    kicker: "Get started",
    title: "You're in",
    body: "Find people to follow, join a community, or publish your first post. You can replay this tour any time from Help.",
    icons: ["search", "usersGroupRounded", "plus"],
    from: "#299DCE",
    to: "#8A78FF",
  },
];

export function WelcomeTour() {
  const hint = useHint("welcome-tour");
  const [replay, setReplay] = useState(false);
  const [i, setI] = useState(0);

  useEffect(() => {
    const open = () => { setI(0); setReplay(true); };
    window.addEventListener("anaija:welcome", open);
    return () => window.removeEventListener("anaija:welcome", open);
  }, []);

  const open = hint.show || replay;
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = prev; };
  }, [open]);

  if (!open) return null;
  const s = STAGES[i];
  const last = i === STAGES.length - 1;
  const close = () => { hint.dismiss(); setReplay(false); setI(0); };

  return (
    <div role="dialog" aria-modal="true" aria-label="Welcome to Anaija" className="fixed inset-0 z-[80] flex flex-col bg-bg">
      <div className="mx-auto flex w-full max-w-md items-center gap-3 px-5" style={{ paddingTop: "calc(env(safe-area-inset-top) + 14px)" }}>
        <div className="flex flex-1 gap-1.5" aria-hidden>
          {STAGES.map((_, n) => (
            <span key={n} className="h-1 flex-1 overflow-hidden rounded-full bg-fg/15">
              <span className={`block h-full rounded-full bg-fg transition-[width] duration-300 ${n <= i ? "w-full" : "w-0"}`} />
            </span>
          ))}
        </div>
        {!last && (
          <button type="button" onClick={close} className="h-9 px-1 text-secondary font-semibold text-muted">Skip</button>
        )}
      </div>

      <div className="mx-auto flex w-full max-w-md flex-1 flex-col px-5 pb-4 pt-4">
        <div
          key={`hero-${i}`}
          className="rise relative grid flex-1 place-items-center overflow-hidden rounded-[32px]"
          style={{ background: `linear-gradient(135deg, ${s.from} 0%, ${s.to} 100%)`, minHeight: 220 }}
        >
          <span className="absolute -left-12 -top-14 size-52 rounded-full bg-white/10" />
          <span className="absolute -bottom-20 -right-10 size-64 rounded-full bg-white/10" />
          <div className="relative flex items-center gap-3">
            {s.icons.map((n, k) => (
              <span
                key={`${n}-${k}`}
                className={`grid size-16 place-items-center rounded-[22px] bg-white/20 text-white backdrop-blur-sm ${k === 1 ? "-translate-y-3 scale-110" : ""}`}
              >
                <Icon name={n} tone="none" className="size-8" />
              </span>
            ))}
          </div>
        </div>

        <div key={`copy-${i}`} className="rise pt-6">
          <p className="text-[12px] font-extrabold uppercase tracking-[0.22em] text-muted">{s.kicker}</p>
          <h2 className="mt-2 text-[28px] font-extrabold leading-[1.1] tracking-tight text-fg">{s.title}</h2>
          <p className="mt-3 text-[16px] leading-[1.55] text-muted">{s.body}</p>
        </div>

        <div className="mt-6 flex gap-3" style={{ paddingBottom: "env(safe-area-inset-bottom)" }}>
          {i > 0 && (
            <button type="button" onClick={() => setI(i - 1)} className="h-13 rounded-full bg-surface-interactive px-6 text-[15px] font-extrabold text-fg">
              Back
            </button>
          )}
          <button
            type="button"
            onClick={() => (last ? close() : setI(i + 1))}
            className="h-13 flex-1 rounded-full bg-fg text-[15px] font-extrabold text-bg"
          >
            {last ? "Start exploring" : "Next"}
          </button>
        </div>
      </div>
    </div>
  );
}

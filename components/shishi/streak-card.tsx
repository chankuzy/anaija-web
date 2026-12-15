"use client";

import { Icon } from "@/components/ui/icon";
import { walletApi, type Streak } from "@/lib/api/wallet";
import { useCached } from "@/lib/cache/swr";

const letter = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString("en-NG", { weekday: "narrow" });

// Read-only: the streak is derived on the server from real participation rewards. Nothing here awards anything.
export function StreakCard() {
  const s = useCached<Streak>("wallet:streak", () => walletApi.streak(), { staleMs: 30_000 });
  if (!s.data) return null;
  const d = s.data;
  const sub = !d.economy_enabled
    ? "Streaks start counting once Shishi rewards go live."
    : d.today_done
      ? "Today counted. Come back tomorrow to keep it going."
      : "Publish something real or leave a thoughtful comment today to keep your streak.";
  return (
    <div className="ios-card p-4">
      <div className="flex items-center gap-3">
        <span className="grid size-11 shrink-0 place-items-center rounded-[16px] bg-fg/[0.06]">
          <Icon name="fire" tone="fire" filled className="size-6" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[18px] font-extrabold tracking-tight text-fg">
            {d.current} {d.current === 1 ? "day" : "days"} <span className="font-semibold text-muted">streak</span>
          </p>
          <p className="text-secondary text-muted">Best: {d.best} {d.best === 1 ? "day" : "days"}</p>
        </div>
      </div>
      <div className="mt-4 grid grid-cols-7 gap-1.5" aria-label="Last 7 days">
        {d.week.map((w, i) => (
          <div key={w.date} className="flex flex-col items-center gap-1.5">
            <span
              className={`grid size-9 place-items-center rounded-full text-[12px] font-extrabold transition-colors ${
                w.done ? "bg-[#6652D8] text-white" : "bg-fg/[0.07] text-muted"
              } ${i === d.week.length - 1 && !w.done ? "ring-2 ring-[#8A78FF]/60" : ""}`}
            >
              {w.done ? "✓" : ""}
            </span>
            <span className="text-[11px] font-semibold text-muted">{letter(w.date)}</span>
          </div>
        ))}
      </div>
      <p className="mt-3 text-secondary leading-[1.4] text-muted">{sub}</p>
    </div>
  );
}

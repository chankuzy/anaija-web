"use client";

import { useState } from "react";
import { Avatar } from "@/components/ui/avatar";
import { Footnote, Group, SectionLabel } from "@/components/settings/settings-kit";
import { ShishiAmount } from "@/components/shishi/shishi-amount";
import { walletApi, type MyRank, type WinnerWeek } from "@/lib/api/wallet";
import { useCached } from "@/lib/cache/swr";

// Shown only when the viewer is NOT already on the board (the board highlights them when they are).
export function YourRank() {
  const r = useCached<MyRank>("wallet:myrank", () => walletApi.myRank(), { staleMs: 60_000 });
  const d = r.data;
  if (!d || !d.economy_enabled) return null;
  if (d.rank !== null && d.rank <= d.size) return null;
  return (
    <div className="mt-3 flex items-center gap-3 rounded-2xl bg-surface-subtle px-4 py-3">
      <div className="min-w-0 flex-1">
        {d.rank === null ? (
          <>
            <p className="text-[15px] font-semibold text-fg">You&apos;re not ranked yet this week</p>
            <p className="text-secondary leading-[1.35] text-muted">Publish something real or join a conversation to get on the board.</p>
          </>
        ) : (
          <>
            <p className="text-[15px] font-semibold text-fg">You&apos;re #{d.rank} this week</p>
            <p className="text-secondary leading-[1.35] text-muted">Out of {d.total} {d.total === 1 ? "contributor" : "contributors"} ranked so far.</p>
          </>
        )}
      </div>
      {d.earned !== null && <ShishiAmount value={d.earned} size="sm" />}
    </div>
  );
}

const weekLabel = (iso: string) =>
  `Week of ${new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "Africa/Lagos" })}`;

export function PastWinners() {
  const first = useCached<{ economy_enabled: boolean; data: WinnerWeek[]; next_cursor: string | null }>(
    "wallet:winners", () => walletApi.winnersHistory(), { staleMs: 300_000 },
  );
  const [more, setMore] = useState<WinnerWeek[]>([]);
  const [cursor, setCursor] = useState<string | null | undefined>(undefined);
  const [loading, setLoading] = useState(false);

  const weeks = [...(first.data?.data ?? []), ...more];
  const next = cursor === undefined ? first.data?.next_cursor ?? null : cursor;

  async function loadMore() {
    if (!next || loading) return;
    setLoading(true);
    try {
      const r = await walletApi.winnersHistory(next);
      setMore((m) => [...m, ...r.data]);
      setCursor(r.next_cursor);
    } finally {
      setLoading(false);
    }
  }

  if (weeks.length === 0) return null;
  return (
    <>
      <div className="h-6" />
      <SectionLabel>Past winners</SectionLabel>
      {weeks.map((w) => (
        <div key={w.week_start} className="mb-4">
          <p className="mb-1.5 px-1 text-[12px] font-bold text-muted">{weekLabel(w.week_start)}</p>
          <Group>
            {w.winners.map((r) => (
              <div key={r.user_id} className="flex items-center gap-3 px-4 py-3">
                <span className={`grid size-6 shrink-0 place-items-center rounded-full text-[12px] font-extrabold tabular-nums ${r.rank <= 3 ? "bg-[#6652D8] text-white" : "text-muted"}`}>{r.rank}</span>
                <Avatar url={r.avatar} name={r.name ?? r.username} size={36} />
                <p className="min-w-0 flex-1 truncate text-[15px] font-semibold text-fg">{r.name ?? r.username}</p>
                <ShishiAmount value={r.earned} size="sm" />
              </div>
            ))}
          </Group>
        </div>
      ))}
      {next && (
        <button type="button" onClick={() => void loadMore()} disabled={loading} className="mx-auto mb-2 block h-10 rounded-full bg-surface-interactive px-5 text-secondary font-bold text-fg disabled:opacity-50">
          {loading ? "Loading…" : "Earlier weeks"}
        </button>
      )}
      <Footnote>Each week&apos;s top contributors earn the Anaija Top Contributor badge for the following week.</Footnote>
    </>
  );
}

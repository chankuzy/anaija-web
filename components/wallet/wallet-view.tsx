"use client";

import { useState } from "react";
import { Avatar } from "@/components/ui/avatar";
import { SettingsGroupsSkeleton } from "@/components/ui/skeleton";
import { Footnote, Group, SectionLabel, SettingsPage } from "@/components/settings/settings-kit";
import { ShishiAmount } from "@/components/shishi/shishi-amount";
import { ShishiTransactionRow } from "@/components/shishi/shishi-transaction-row";
import { ShishiWalletBalance } from "@/components/shishi/shishi-wallet-balance";
import { walletApi, type Wallet, type WalletEntry, type LeaderRow } from "@/lib/api/wallet";
import { useCached } from "@/lib/cache/swr";

export function WalletView() {
  const w = useCached<Wallet>("wallet:me", () => walletApi.me(), { staleMs: 10_000 });
  const first = useCached<{ data: WalletEntry[]; next_cursor: string | null }>("wallet:ledger", () => walletApi.ledger(), { staleMs: 10_000 });
  const lb = useCached<{ economy_enabled: boolean; data: LeaderRow[] }>("wallet:leaderboard", () => walletApi.leaderboard(), { staleMs: 60_000 });
  const [more, setMore] = useState<WalletEntry[]>([]);
  const [cursor, setCursor] = useState<string | null | undefined>(undefined);
  const [loading, setLoading] = useState(false);

  const next = cursor === undefined ? first.data?.next_cursor ?? null : cursor;
  const rows = [...(first.data?.data ?? []), ...more];

  async function loadMore() {
    if (!next || loading) return;
    setLoading(true);
    try {
      const r = await walletApi.ledger(next);
      setMore((m) => [...m, ...r.data]);
      setCursor(r.next_cursor);
    } finally {
      setLoading(false);
    }
  }

  return (
    <SettingsPage title="Shishi wallet" backHref="/me">
      {!w.data ? (
        w.error ? <p className="py-16 text-center text-body text-muted">{w.error}</p> : <SettingsGroupsSkeleton groups={2} rows={3} />
      ) : (
        <>
          <ShishiWalletBalance available={w.data.available} pending={w.data.pending}
            earned={w.data.lifetime_earned} spent={w.data.lifetime_spent} />
          {!w.data.economy_enabled && (
            <Footnote>Shishi rewards aren&apos;t live yet. Your wallet will update as soon as they are.</Footnote>
          )}

          <div className="h-6" />
          <SectionLabel>Top contributors this week</SectionLabel>
          <Group>
            {(lb.data?.data ?? []).length === 0 ? (
              <p className="px-4 py-5 text-body text-muted">No rankings yet this week.</p>
            ) : (
              lb.data!.data.map((r) => (
                <div key={r.user_id} className="flex items-center gap-3 px-4 py-3">
                  <span className="w-5 text-center text-secondary font-extrabold text-muted tabular-nums">{r.rank}</span>
                  <Avatar url={r.avatar} name={r.name ?? r.username} size={36} />
                  <p className="min-w-0 flex-1 truncate text-[15px] font-semibold text-fg">{r.name ?? r.username}</p>
                  <ShishiAmount value={r.earned} size="sm" />
                </div>
              ))
            )}
          </Group>
          <Footnote>Ranked by Shishi earned this week, not by balance. Spending doesn&apos;t lower your score.</Footnote>

          <div className="h-6" />
          <SectionLabel>History</SectionLabel>
          <Group>
            {rows.length === 0 ? (
              <p className="px-4 py-5 text-body text-muted">No activity yet.</p>
            ) : (
              rows.map((e) => <ShishiTransactionRow key={e.id} e={e} />)
            )}
          </Group>
          {next && (
            <button type="button" onClick={() => void loadMore()} disabled={loading}
              className="mx-auto mt-4 block h-10 rounded-full bg-surface-interactive px-5 text-secondary font-bold text-fg disabled:opacity-50">
              {loading ? "Loading…" : "Load more"}
            </button>
          )}
        </>
      )}
    </SettingsPage>
  );
}

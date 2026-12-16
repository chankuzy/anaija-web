"use client";

import { useState } from "react";
import { Avatar } from "@/components/ui/avatar";
import { Icon, type IconName, type IconTone } from "@/components/ui/icon";
import { SettingsGroupsSkeleton } from "@/components/ui/skeleton";
import { Footnote, Group, SectionLabel, SettingsPage } from "@/components/settings/settings-kit";
import { ShishiAmount } from "@/components/shishi/shishi-amount";
import { ShishiIntro } from "@/components/shishi/shishi-intro";
import { StreakCard } from "@/components/shishi/streak-card";
import { PastWinners, YourRank } from "@/components/wallet/leaderboard-extras";
import { ShishiTransactionRow } from "@/components/shishi/shishi-transaction-row";
import { ShishiWalletBalance } from "@/components/shishi/shishi-wallet-balance";
import { walletApi, type Wallet, type WalletEntry, type LeaderRow } from "@/lib/api/wallet";
import { useAuth } from "@/lib/auth/auth-context";
import { useCached } from "@/lib/cache/swr";
import { useHint } from "@/lib/onboarding/hints";

type Filter = "all" | "earned" | "spent";
const FILTERS: { id: Filter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "earned", label: "Earned" },
  { id: "spent", label: "Spent" },
];

function InfoRow({ icon, tone, title, sub, tag, onClick }: { icon: IconName; tone: IconTone; title: string; sub: string; tag?: string; onClick?: () => void }) {
  const cls = "flex w-full items-center gap-3.5 px-4 py-3.5 text-left";
  const inner = (
    <>
      <span className="grid size-10 shrink-0 place-items-center rounded-[14px] bg-fg/[0.06]">
        <Icon name={icon} tone={tone} className="size-6" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-semibold text-fg">{title}</span>
        <span className="block text-secondary leading-[1.35] text-muted">{sub}</span>
      </span>
      {tag && <span className="shrink-0 rounded-full bg-surface-interactive px-2.5 py-1 text-[11px] font-bold text-muted">{tag}</span>}
      {onClick && <Icon name="chevronRight" className="size-5 shrink-0 text-muted" />}
    </>
  );
  return onClick ? (
    <button type="button" onClick={onClick} className={`${cls} transition-colors hover:bg-fg/5`}>{inner}</button>
  ) : (
    <div className={cls}>{inner}</div>
  );
}

export function WalletView() {
  const { user } = useAuth();
  const w = useCached<Wallet>("wallet:me", () => walletApi.me(), { staleMs: 10_000 });
  const first = useCached<{ data: WalletEntry[]; next_cursor: string | null }>("wallet:ledger", () => walletApi.ledger(), { staleMs: 10_000 });
  const lb = useCached<{ economy_enabled: boolean; data: LeaderRow[] }>("wallet:leaderboard", () => walletApi.leaderboard(), { staleMs: 60_000 });
  const [more, setMore] = useState<WalletEntry[]>([]);
  const [cursor, setCursor] = useState<string | null | undefined>(undefined);
  const [loading, setLoading] = useState(false);
  const [filter, setFilter] = useState<Filter>("all");
  const intro = useHint("shishi-intro");
  const [replay, setReplay] = useState(false);

  const next = cursor === undefined ? first.data?.next_cursor ?? null : cursor;
  const all = [...(first.data?.data ?? []), ...more];
  const rows = all.filter((e) =>
    filter === "earned" ? e.available_change > 0 || e.pending_change > 0 : filter === "spent" ? e.available_change < 0 : true,
  );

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
    <SettingsPage
      title="Shishi"
      backHref="/me"
      action={
        <button type="button" onClick={() => setReplay(true)} className="press h-9 rounded-full bg-surface-interactive px-4 text-secondary font-bold text-fg">
          How it works
        </button>
      }
    >
      {!w.data ? (
        w.error ? <p className="py-16 text-center text-body text-muted">{w.error}</p> : <SettingsGroupsSkeleton groups={2} rows={3} />
      ) : (
        <>
          <ShishiWalletBalance available={w.data.available} pending={w.data.pending} earned={w.data.lifetime_earned} spent={w.data.lifetime_spent} />
          <Footnote>
            Available is what you can use now. Pending is held while a reward is checked, and moves to Available once it is approved.
          </Footnote>
          {!w.data.economy_enabled && (
            <Footnote>Shishi rewards aren&apos;t live yet. Your wallet will update as soon as they are.</Footnote>
          )}
          <ShishiIntro open={(intro.show && !!w.data) || replay} live={w.data.economy_enabled} onClose={() => { intro.dismiss(); setReplay(false); }} />

          <div className="h-6" />
          <StreakCard />

          <div className="h-6" />
          <SectionLabel>Invite</SectionLabel>
          <Group>
            <InfoRow icon="userPlus" tone="mint" title="Invite friends" sub="Earn when friends join and stay active." onClick={() => (window.location.href = "/invite")} />
          </Group>

          <div className="h-6" />
          <SectionLabel>Ways to earn</SectionLabel>
          <Group>
            <InfoRow icon="plus" tone="violet" title="Publish something real" sub="Original posts, reels and listings can qualify." onClick={() => window.dispatchEvent(new Event("anaija:create"))} />
            <InfoRow icon="usersGroupRounded" tone="sky" title="Join a conversation" sub="Thoughtful contributions in communities and on posts." onClick={() => (window.location.href = "/communities")} />
          </Group>
          <Footnote>Likes, views and opening the app don&apos;t earn Shishi. Rewards are decided by Anaija, not by this screen.</Footnote>

          <div className="h-6" />
          <SectionLabel>Ways to spend</SectionLabel>
          <Group>
            <InfoRow icon="fire" tone="fire" title="Boost a post or listing" sub="Open the menu on your post or listing and tap Promote with Shishi." />
            <InfoRow icon="shop" tone="orange" title="Anaija Verified products" sub="Eligible items, fully or partly with Shishi." onClick={() => (window.location.href = "/verified")} />
          </Group>
          <Footnote>Shishi can&apos;t be withdrawn or sent to other people.</Footnote>

          <div className="h-6" />
          <SectionLabel>Top contributors this week</SectionLabel>
          <Group>
            {(lb.data?.data ?? []).length === 0 ? (
              <p className="px-4 py-5 text-body text-muted">No rankings yet this week. Be the first on the board.</p>
            ) : (
              lb.data!.data.map((r) => {
                const me = !!user?.username && r.username === user.username;
                return (
                  <div key={r.user_id} className={`flex items-center gap-3 px-4 py-3 ${me ? "bg-fg/[0.06]" : ""}`}>
                    <span className={`grid size-6 shrink-0 place-items-center rounded-full text-[12px] font-extrabold tabular-nums ${r.rank <= 3 ? "bg-[#6652D8] text-white" : "text-muted"}`}>{r.rank}</span>
                    <Avatar url={r.avatar} name={r.name ?? r.username} size={36} />
                    <p className="min-w-0 flex-1 truncate text-[15px] font-semibold text-fg">{r.name ?? r.username}{me ? " (you)" : ""}</p>
                    <ShishiAmount value={r.earned} size="sm" />
                  </div>
                );
              })
            )}
          </Group>
          <YourRank />
          <Footnote>Ranked by Shishi earned this week, not by balance. Spending doesn&apos;t lower your score.</Footnote>
          <PastWinners />

          <div className="h-6" />
          <SectionLabel>History</SectionLabel>
          <div role="tablist" className="mb-3 flex gap-2">
            {FILTERS.map((f) => (
              <button
                key={f.id}
                type="button"
                role="tab"
                aria-selected={filter === f.id}
                onClick={() => setFilter(f.id)}
                className={`h-9 rounded-full px-4 text-[14px] font-bold transition-colors ${filter === f.id ? "bg-fg text-bg" : "bg-surface-subtle text-fg hover:bg-surface-interactive"}`}
              >
                {f.label}
              </button>
            ))}
          </div>
          <Group>
            {rows.length === 0 ? (
              <p className="px-4 py-5 text-body text-muted">
                {all.length === 0 ? "Nothing yet. Publish something real or join a conversation to earn your first Shishi." : "Nothing in this view yet."}
              </p>
            ) : (
              rows.map((e) => <ShishiTransactionRow key={e.id} e={e} />)
            )}
          </Group>
          {next && (
            <button type="button" onClick={() => void loadMore()} disabled={loading} className="mx-auto mt-4 block h-10 rounded-full bg-surface-interactive px-5 text-secondary font-bold text-fg disabled:opacity-50">
              {loading ? "Loading…" : "Load more"}
            </button>
          )}
        </>
      )}
    </SettingsPage>
  );
}

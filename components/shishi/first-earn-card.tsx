"use client";

import Link from "next/link";
import { ShishiAmount } from "@/components/shishi/shishi-amount";
import { walletApi, type Wallet, type WalletEntry } from "@/lib/api/wallet";
import { useCached } from "@/lib/cache/swr";
import { useHint } from "@/lib/onboarding/hints";

// One-time "why did I get Shishi?" card. Everything shown comes from the backend ledger; nothing here awards or
// changes a balance. The ledger is only fetched for someone who has actually earned and not yet dismissed this.
export function FirstEarnCard() {
  const hint = useHint("first-earn");
  const tour = useHint("welcome-tour");
  const w = useCached<Wallet>("wallet:me", () => walletApi.me(), { staleMs: 10_000 });
  const earned = !!w.data && w.data.economy_enabled && (w.data.lifetime_earned > 0 || w.data.pending > 0);
  const ledger = useCached<{ data: WalletEntry[]; next_cursor: string | null }>(
    hint.show && earned ? "wallet:ledger" : null,
    () => walletApi.ledger(),
    { staleMs: 10_000 },
  );

  if (!hint.show || tour.show || !earned) return null;
  const e = ledger.data?.data.find((r) => (r.kind === "credit" || r.kind === "hold") && (r.available_change > 0 || r.pending_change > 0));
  if (!e) return null;

  const pending = e.kind === "hold";
  const value = pending ? e.pending_change : e.available_change;

  return (
    <div
      role="status"
      className="rise fixed inset-x-3 z-[60] mx-auto max-w-md rounded-[24px] bg-surface-elevated p-4 shadow-[var(--sh-float)]"
      style={{ bottom: "calc(var(--nav-h) + env(safe-area-inset-bottom) + 12px)" }}
    >
      <div className="flex items-center gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-[12px] font-extrabold uppercase tracking-[0.18em] text-muted">You earned Shishi</p>
          <p className="mt-1 text-[15px] font-semibold leading-snug text-fg">
            {e.label ? `For: ${e.label}` : "For your contribution on Anaija."}
          </p>
        </div>
        <ShishiAmount value={value} signed size="lg" />
      </div>
      <p className="mt-2 text-secondary leading-[1.4] text-muted">
        {pending
          ? "This reward is being checked first. It sits in Pending and moves to Available once it is approved."
          : "It's already in your Available balance. You earn Shishi for real contribution, not for likes, views or opening the app."}
      </p>
      <div className="mt-3 flex gap-2">
        <Link href="/wallet" onClick={hint.dismiss} className="press grid h-10 flex-1 place-items-center rounded-full bg-fg text-[14px] font-extrabold text-bg">
          See my wallet
        </Link>
        <button type="button" onClick={hint.dismiss} className="press h-10 rounded-full bg-surface-interactive px-5 text-[14px] font-bold text-fg">
          Got it
        </button>
      </div>
    </div>
  );
}

"use client";

import { useRef, useState } from "react";
import { useParams } from "next/navigation";
import { Footnote, Group, SectionLabel, SettingsPage, useRequireAuth, useToast } from "@/components/settings/settings-kit";
import { SettingsGroupsSkeleton } from "@/components/ui/skeleton";
import { ShishiAmount } from "@/components/shishi/shishi-amount";
import { ApiError } from "@/lib/api/client";
import { promotionsApi, type PromoOption } from "@/lib/api/promotions";
import { walletApi, type Wallet } from "@/lib/api/wallet";
import { useCached } from "@/lib/cache/swr";

const fmtDuration = (h: number) => (h % 24 === 0 ? `${h / 24} ${h === 24 ? "day" : "days"}` : `${h} hours`);

export function PromoteView() {
  const { id } = useParams<{ id: string }>();
  const ready = useRequireAuth();
  const { toast, show } = useToast();
  const opts = useCached<{ data: PromoOption[] }>(ready ? `promo:options:${id}` : null, () => promotionsApi.options(id), { staleMs: 10_000 });
  const wallet = useCached<Wallet>(ready ? "promo:wallet" : null, () => walletApi.me(), { staleMs: 5_000 });
  const [busy, setBusy] = useState<string | null>(null);
  const [liveUntil, setLiveUntil] = useState<string | null>(null);
  const idem = useRef<Record<string, string>>({}); // one key per product until it succeeds, so a retry can never double-charge

  async function buy(o: PromoOption) {
    if (busy) return;
    setBusy(o.key);
    idem.current[o.key] ??= crypto.randomUUID();
    try {
      const r = await promotionsApi.buy(o.key, Number(id), idem.current[o.key]);
      delete idem.current[o.key];
      setLiveUntil(r.ends_at);
      void wallet.refresh?.();
      void opts.refresh?.();
    } catch (e) {
      show(e instanceof ApiError ? e.message : "Couldn't start the promotion. Try again.");
    } finally {
      setBusy(null);
    }
  }

  const list = opts.data?.data ?? [];
  const bal = wallet.data?.available;
  return (
    <SettingsPage title="Promote" backHref="/">
      {!opts.data ? (
        opts.error ? <p className="py-16 text-center text-body text-muted">{opts.error}</p> : <SettingsGroupsSkeleton groups={1} rows={3} />
      ) : (
        <>
          <div className="px-1 pb-4">
            <h2 className="text-[26px] font-extrabold leading-[1.1] tracking-tight text-fg">Get this seen by more people.</h2>
            <p className="mt-1.5 text-body text-muted">Spend Shishi for extra exposure, clearly labelled as promoted. It helps more of the right people see it. It doesn&apos;t guarantee views or sales.</p>
          </div>

          {liveUntil && (
            <div role="status" className="mb-4 rounded-[18px] bg-[#6652D8]/10 px-4 py-3 text-[15px] font-semibold text-fg">
              Your promotion is live until {new Date(liveUntil).toLocaleString("en-NG", { weekday: "short", hour: "numeric", minute: "2-digit" })}.
            </div>
          )}

          <SectionLabel>Options</SectionLabel>
          {list.length === 0 ? (
            <div className="ios-card p-4"><p className="text-body text-muted">No promotions are available for this post right now. They need to be live, public and yours, and promotions must be switched on.</p></div>
          ) : (
            <Group>
              {list.map((o) => (
                <div key={o.key} className="flex items-center gap-3 px-4 py-3.5">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[15px] font-semibold text-fg">{o.label}</p>
                    <p className="text-[12px] text-muted">{fmtDuration(o.duration_hours)}</p>
                  </div>
                  <ShishiAmount value={o.price} size="sm" />
                  <button
                    type="button"
                    onClick={() => void buy(o)}
                    disabled={!!busy || (bal !== undefined && bal < o.price)}
                    className="press h-9 shrink-0 rounded-full bg-[#6652D8] px-4 text-[14px] font-extrabold text-white disabled:opacity-40"
                  >
                    {busy === o.key ? "Starting…" : bal !== undefined && bal < o.price ? "Not enough" : "Promote"}
                  </button>
                </div>
              ))}
            </Group>
          )}
          {bal !== undefined && <Footnote>You have <ShishiAmount value={bal} size="sm" /> available. Promotions are paid from your available balance.</Footnote>}
        </>
      )}
      {toast}
    </SettingsPage>
  );
}

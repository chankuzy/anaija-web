/* eslint-disable @next/next/no-img-element */
"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Icon } from "@/components/ui/icon";
import { Sk } from "@/components/ui/skeleton";
import { ApiError } from "@/lib/api/client";
import { verifiedApi, type VItem } from "@/lib/api/verified";
import { useAuth } from "@/lib/auth/auth-context";
import { openAuth } from "@/lib/auth/auth-modal";
import { useCached } from "@/lib/cache/swr";
import { BTN_SOFT, Msg, naira } from "./verified-kit";

type Page = { data: VItem[]; next_cursor: string | null };

function Card({ p }: { p: VItem }) {
  const offer = p.options.length > 0;
  return (
    <Link href={`/verified/${p.id}`} className="press-card flex h-full min-w-0 flex-col overflow-hidden rounded-[22px] bg-card shadow-[var(--sh-card)]">
      <div className="relative aspect-[5/4] w-full overflow-hidden bg-card-elevated">
        {p.images[0] ? (
          <img src={p.images[0]} alt="" loading="lazy" decoding="async" draggable={false} className="absolute inset-0 size-full object-cover" />
        ) : (
          <span className="absolute inset-0 grid place-items-center text-muted"><Icon name="bag" filled className="size-8" /></span>
        )}
        {offer && p.in_stock && (
          <span className="absolute left-2 top-2 rounded-full bg-[#6652D8] px-2.5 py-1 text-[10px] font-bold text-white">Shishi offer</span>
        )}
        {!p.in_stock && (
          <span className="absolute inset-0 grid place-items-center bg-black/50 text-[13px] font-extrabold text-white">Out of stock</span>
        )}
      </div>
      <div className="p-2.5">
        <p className="truncate text-[13px] font-semibold text-fg">{p.title}</p>
        <p className="mt-1 text-[16px] font-extrabold tracking-tight text-fg"><span className="mr-px text-brand">₦</span>{naira(p.price_kobo).slice(1)}</p>
      </div>
    </Link>
  );
}

export function CatalogueView() {
  const { status } = useAuth();
  const authed = status === "authed";
  const first = useCached<Page>("verified:catalogue", () => verifiedApi.products(), { enabled: authed, staleMs: 15_000 });
  const [extra, setExtra] = useState<VItem[]>([]);
  const [cursor, setCursor] = useState<string | null | undefined>(undefined);
  const [more, setMore] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (status === "guest") openAuth();
  }, [status]);

  const head = first.data?.data ?? [];
  const seen = new Set(head.map((x) => x.id));
  const items = [...head, ...extra.filter((x) => !seen.has(x.id))];
  const next = cursor === undefined ? (first.data?.next_cursor ?? null) : cursor;

  async function loadMore() {
    if (!next || more) return;
    setMore(true);
    setErr(null);
    try {
      const r = await verifiedApi.products(next);
      setExtra((e) => [...e, ...r.data]);
      setCursor(r.next_cursor);
    } catch (e) {
      setErr(e instanceof ApiError ? e.message : "Something went wrong.");
    } finally {
      setMore(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-[1100px] px-3 pb-8 md:px-4">
      <div className="flex items-end gap-3 px-1 pb-4" style={{ paddingTop: "calc(14px + env(safe-area-inset-top))" }}>
        <Link href="/market" aria-label="Back to Marketplace" className="press grid size-11 shrink-0 place-items-center rounded-full bg-surface-subtle text-fg">
          <Icon name="back" className="size-6" />
        </Link>
        <div className="min-w-0 flex-1">
          <h1 className="t-hero truncate text-fg">Anaija Verified</h1>
          <p className="mt-1 text-[15px] text-muted">Curated products, delivered by Anaija</p>
        </div>
        <Link href="/verified/orders" className={BTN_SOFT}>My orders</Link>
      </div>

      {!authed || (!first.data && !first.error) ? (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4" aria-hidden="true">
          {Array.from({ length: 8 }, (_, i) => <Sk key={i} className="h-[230px] w-full rounded-[22px]" />)}
        </div>
      ) : first.error && items.length === 0 ? (
        <Msg title="Couldn't load products" body={first.error}>
          <button type="button" onClick={() => void first.refresh()} className={`mt-6 ${BTN_SOFT}`}>Try again</button>
        </Msg>
      ) : items.length === 0 ? (
        <Msg title="Nothing here yet" body="Verified products will appear here as we add them." />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">
            {items.map((p) => <Card key={p.id} p={p} />)}
          </div>
          {next && (
            <div className="grid h-16 place-items-center">
              <button type="button" onClick={() => void loadMore()} disabled={more} className={BTN_SOFT}>
                {more ? "Loading…" : err ? "Retry" : "Load more"}
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}

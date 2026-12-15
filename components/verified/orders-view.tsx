/* eslint-disable @next/next/no-img-element */
"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Icon } from "@/components/ui/icon";
import { Sk } from "@/components/ui/skeleton";
import { ApiError } from "@/lib/api/client";
import { verifiedApi, type MyOrder } from "@/lib/api/verified";
import { useAuth } from "@/lib/auth/auth-context";
import { openAuth } from "@/lib/auth/auth-modal";
import { useCached } from "@/lib/cache/swr";
import { BTN, BTN_SOFT, Msg, Price, StatusPill } from "./verified-kit";

type Page = { data: MyOrder[]; next_cursor: string | null };

export function OrdersView() {
  const { status } = useAuth();
  const authed = status === "authed";
  const first = useCached<Page>("verified:orders", () => verifiedApi.orders(), { enabled: authed, staleMs: 5_000 });
  const [extra, setExtra] = useState<MyOrder[]>([]);
  const [cursor, setCursor] = useState<string | null | undefined>(undefined);
  const [more, setMore] = useState(false);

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
    try {
      const r = await verifiedApi.orders(next);
      setExtra((e) => [...e, ...r.data]);
      setCursor(r.next_cursor);
    } catch (e) {
      void (e instanceof ApiError);
    } finally {
      setMore(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-[640px] px-3 pb-10 md:px-4">
      <div className="flex items-center gap-3 py-3" style={{ paddingTop: "calc(12px + env(safe-area-inset-top))" }}>
        <Link href="/verified" aria-label="Back" className="press grid size-11 place-items-center rounded-full bg-surface-subtle text-fg">
          <Icon name="back" className="size-6" />
        </Link>
        <h1 className="t-title text-fg">My orders</h1>
      </div>

      {!authed || (!first.data && !first.error) ? (
        <div className="space-y-3" aria-hidden="true">{[0, 1, 2].map((i) => <Sk key={i} className="h-[88px] w-full rounded-[22px]" />)}</div>
      ) : first.error && items.length === 0 ? (
        <Msg title="Couldn't load orders" body={first.error}>
          <button type="button" onClick={() => void first.refresh()} className={`mt-6 ${BTN_SOFT}`}>Try again</button>
        </Msg>
      ) : items.length === 0 ? (
        <Msg title="No orders yet" body="Orders you place on Anaija Verified show up here.">
          <Link href="/verified" className={`mt-6 ${BTN}`}>Browse products</Link>
        </Msg>
      ) : (
        <>
          <div className="space-y-3">
            {items.map((o) => (
              <Link key={o.id} href={`/verified/orders/${o.id}`} className="press-card ios-card flex items-center gap-3.5 p-3">
                <span className="relative size-16 shrink-0 overflow-hidden rounded-[16px] bg-card-elevated">
                  {o.image ? <img src={o.image} alt="" loading="lazy" decoding="async" draggable={false} className="size-full object-cover" /> : <span className="grid size-full place-items-center text-muted"><Icon name="bag" filled className="size-6" /></span>}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[15px] font-semibold text-fg">{o.title}</span>
                  <span className="mt-0.5 block text-[12px] text-muted">#{o.id} · {new Date(o.created_at).toLocaleDateString("en-NG")}</span>
                  <span className="mt-1 block"><Price cashKobo={o.cash_kobo} shishi={o.shishi_amount} size="sm" /></span>
                </span>
                <StatusPill s={o.status} />
              </Link>
            ))}
          </div>
          {next && (
            <div className="grid h-16 place-items-center">
              <button type="button" onClick={() => void loadMore()} disabled={more} className={BTN_SOFT}>{more ? "Loading…" : "Load more"}</button>
            </div>
          )}
        </>
      )}
    </div>
  );
}

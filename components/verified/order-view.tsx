/* eslint-disable @next/next/no-img-element */
"use client";

import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { Icon } from "@/components/ui/icon";
import { Sk } from "@/components/ui/skeleton";
import { ApiError } from "@/lib/api/client";
import { verifiedApi, type MyOrderDetail } from "@/lib/api/verified";
import { useAuth } from "@/lib/auth/auth-context";
import { openAuth } from "@/lib/auth/auth-modal";
import { useCached } from "@/lib/cache/swr";
import { BTN, BTN_SOFT, Msg, Price, STATUS, StatusPill, naira } from "./verified-kit";

// Optional: how customers pay the cash part (e.g. bank transfer details). Set NEXT_PUBLIC_VERIFIED_PAY_NOTE.
const PAY_NOTE = process.env.NEXT_PUBLIC_VERIFIED_PAY_NOTE ?? "";

export function OrderView() {
  const { id } = useParams<{ id: string }>();
  const oid = Number(id);
  const sp = useSearchParams();
  const ref = sp.get("reference") ?? sp.get("trxref");
  const { status } = useAuth();
  const authed = status === "authed";
  const q = useCached<MyOrderDetail>(`verified:order:${oid}`, () => verifiedApi.order(oid), { enabled: authed && oid > 0, staleMs: 0 });
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [paying, setPaying] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const o = q.data;

  useEffect(() => {
    if (status === "guest") openAuth();
  }, [status]);

  const waiting = q.data?.status === "awaiting_payment";
  // Back from Paystack: settle now instead of waiting for the webhook.
  useEffect(() => {
    if (!ref || !waiting) return;
    let live = true;
    verifiedApi.sync(oid).then(() => live && void q.refresh()).catch(() => {});
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ref, waiting, oid]);

  async function payOnline() {
    setPaying(true);
    setErr(null);
    try {
      const r = await verifiedApi.pay(oid);
      window.location.href = r.authorization_url;
    } catch (e) {
      setErr(e instanceof ApiError ? e.message : "Something went wrong.");
      setPaying(false);
    }
  }

  async function cancel() {
    setBusy(true);
    setErr(null);
    try {
      await verifiedApi.cancel(oid);
      await q.refresh();
      setConfirm(false);
    } catch (e) {
      setErr(e instanceof ApiError ? e.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }

  const back = (
    <div className="flex items-center gap-3 py-3" style={{ paddingTop: "calc(12px + env(safe-area-inset-top))" }}>
      <Link href="/verified/orders" aria-label="Back" className="press grid size-11 place-items-center rounded-full bg-surface-subtle text-fg">
        <Icon name="back" className="size-6" />
      </Link>
      <h1 className="t-title text-fg">Order #{oid || ""}</h1>
    </div>
  );

  if (!authed || (!o && !q.error)) {
    return (
      <div className="mx-auto w-full max-w-[640px] px-3 md:px-4" aria-hidden="true">
        {back}
        <Sk className="h-[120px] w-full rounded-[22px]" />
        <Sk className="mt-3 h-[160px] w-full rounded-[22px]" />
      </div>
    );
  }
  if (!o) {
    return (
      <div className="mx-auto w-full max-w-[640px] px-3 md:px-4">
        {back}
        <Msg title="Order not found" body={q.error ?? undefined} />
      </div>
    );
  }

  const s = STATUS[o.status];
  const needsPay = o.status === "awaiting_payment" && o.cash_kobo > 0;

  return (
    <div className="mx-auto w-full max-w-[640px] space-y-4 px-3 pb-10 md:px-4">
      {back}

      <div className="ios-card flex items-center gap-3.5 p-3">
        <span className="relative size-20 shrink-0 overflow-hidden rounded-[16px] bg-card-elevated">
          {o.image ? <img src={o.image} alt="" decoding="async" draggable={false} className="size-full object-cover" /> : <span className="grid size-full place-items-center text-muted"><Icon name="bag" filled className="size-7" /></span>}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[16px] font-semibold text-fg">{o.title}</span>
          <span className="mt-1 block"><Price cashKobo={o.cash_kobo} shishi={o.shishi_amount} size="md" /></span>
        </span>
      </div>

      <div className="rounded-[22px] bg-surface-subtle p-4">
        <div className="flex items-center justify-between gap-3">
          <StatusPill s={o.status} />
          <span className="text-[12px] text-muted">Placed {new Date(o.created_at).toLocaleDateString("en-NG")}</span>
        </div>
        <p className="mt-2.5 text-[14px] leading-[1.45] text-fg">{s.hint}</p>
        {o.tracking_ref && <p className="mt-2 text-[13px] text-muted">Tracking: <span className="font-semibold text-fg">{o.tracking_ref}</span></p>}
      </div>

      {needsPay && (
        <div className="rounded-[22px] bg-brand/15 p-4">
          <p className="text-[15px] font-extrabold text-fg">Pay {naira(o.cash_kobo)} to confirm your order</p>
          <p className="mt-1.5 whitespace-pre-line text-[13px] leading-[1.5] text-fg/85">
            {PAY_NOTE || `We will contact you on ${o.recipient_phone} with payment details.`}
            {"\n"}Use order number #{o.id} as your reference.
          </p>
          {process.env.NEXT_PUBLIC_PAYSTACK_ENABLED === "1" && (
            <button type="button" disabled={paying} onClick={() => void payOnline()} className={`${BTN} mt-3 w-full`}>
              {paying ? "Opening payment…" : `Pay ${naira(o.cash_kobo)} now`}
            </button>
          )}
        </div>
      )}

      <div className="ios-card p-4">
        <p className="text-[13px] font-semibold uppercase tracking-[0.02em] text-muted">Delivery</p>
        <p className="mt-2 text-[15px] font-semibold text-fg">{o.recipient_name} · {o.recipient_phone}</p>
        <p className="text-[14px] text-muted">{o.delivery_address}, {o.delivery_city}</p>
      </div>

      {o.timeline.length > 0 && (
        <div className="ios-card p-4">
          <p className="text-[13px] font-semibold uppercase tracking-[0.02em] text-muted">Progress</p>
          <div className="mt-2 space-y-1.5">
            {o.timeline.map((e, i) => (
              <p key={i} className="flex items-center justify-between gap-3 text-[14px] text-fg">
                <span className={i === o.timeline.length - 1 ? "font-bold" : ""}>{STATUS[e.to_status]?.label ?? e.to_status}</span>
                <span className="text-[12px] text-muted">{new Date(e.created_at).toLocaleString("en-NG", { dateStyle: "medium", timeStyle: "short" })}</span>
              </p>
            ))}
          </div>
        </div>
      )}

      {o.status === "awaiting_payment" && (
        <div>
          {err && <p className="mb-2 text-[13px] font-semibold text-danger">{err}</p>}
          {!confirm ? (
            <button type="button" onClick={() => setConfirm(true)} className={`${BTN_SOFT} w-full`}>Cancel order</button>
          ) : (
            <div className="flex gap-2">
              <button type="button" disabled={busy} onClick={() => void cancel()} className="inline-flex h-11 flex-1 items-center justify-center rounded-full bg-danger text-[14px] font-extrabold text-white disabled:opacity-40">
                {busy ? "Cancelling…" : o.shishi_amount > 0 ? "Yes, cancel and refund my Shishi" : "Yes, cancel"}
              </button>
              <button type="button" disabled={busy} onClick={() => setConfirm(false)} className={BTN_SOFT}>Keep</button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

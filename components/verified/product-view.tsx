/* eslint-disable @next/next/no-img-element */
"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/ui/icon";
import { Sk } from "@/components/ui/skeleton";
import { ApiError } from "@/lib/api/client";
import { verifiedApi, type VItem } from "@/lib/api/verified";
import { walletApi, type Wallet } from "@/lib/api/wallet";
import { useAuth } from "@/lib/auth/auth-context";
import { openAuth } from "@/lib/auth/auth-modal";
import { useCached } from "@/lib/cache/swr";
import { BTN, BTN_SOFT, FIELD, Msg, Price, naira } from "./verified-kit";

const LS = "anaija:delivery";
type Form = { name: string; phone: string; address: string; city: string };
const BLANK: Form = { name: "", phone: "", address: "", city: "" };

function loadForm(name: string): Form {
  try {
    const raw = window.localStorage.getItem(LS);
    if (raw) return { ...BLANK, name, ...(JSON.parse(raw) as Partial<Form>) };
  } catch {}
  return { ...BLANK, name };
}
function saveForm(f: Form) {
  try {
    window.localStorage.setItem(LS, JSON.stringify(f));
  } catch {}
}
const uuid = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `k${Date.now()}${Math.random().toString(36).slice(2)}`;

function Choice({ on, disabled, title, sub, onClick }: { on: boolean; disabled?: boolean; title: React.ReactNode; sub?: string; onClick: () => void }) {
  return (
    <button
      type="button"
      disabled={disabled}
      aria-pressed={on}
      onClick={onClick}
      className={`flex w-full items-center gap-3 rounded-[18px] px-4 py-3.5 text-left transition-colors disabled:opacity-45 ${on ? "bg-fg text-bg" : "bg-surface-subtle text-fg hover:bg-surface-interactive"}`}
    >
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-bold">{title}</span>
        {sub && <span className={`block text-[12px] ${on ? "opacity-70" : "text-muted"}`}>{sub}</span>}
      </span>
      {on && <Icon name="checkCircle" filled className="size-5 shrink-0" />}
    </button>
  );
}

export function ProductView() {
  const { id } = useParams<{ id: string }>();
  const pid = Number(id);
  const router = useRouter();
  const { status, user } = useAuth();
  const authed = status === "authed";
  const item = useCached<VItem>(`verified:product:${pid}`, () => verifiedApi.product(pid), { enabled: authed && pid > 0, staleMs: 10_000 });
  const p = item.data;
  const hasOffers = (p?.options.length ?? 0) > 0;
  const wallet = useCached<Wallet>("verified:wallet", () => walletApi.me(), { enabled: authed && hasOffers, staleMs: 10_000 });

  const [pic, setPic] = useState(0);
  const [choice, setChoice] = useState<number | null>(null);
  const [form, setForm] = useState<Form>(() => (typeof window === "undefined" ? BLANK : loadForm(user?.name ?? "")));
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const idem = useRef("");

  useEffect(() => {
    if (status === "guest") openAuth();
  }, [status]);

  if (!authed || (!p && !item.error)) {
    return (
      <div className="mx-auto w-full max-w-[900px] px-3 pt-6 md:px-4" aria-hidden="true">
        <Sk className="aspect-[4/3] w-full rounded-[22px]" />
        <Sk className="mt-4 h-7 w-2/3 rounded-full" />
        <Sk className="mt-3 h-6 w-1/3 rounded-full" />
      </div>
    );
  }
  if (!p) {
    return (
      <Msg title="Product not available" body={item.error ?? "It may have been removed."}>
        <Link href="/verified" className={`mt-6 ${BTN_SOFT}`}>Back to Verified</Link>
      </Msg>
    );
  }

  const offer = p.options.find((o) => o.id === choice) ?? null;
  const cash = offer ? offer.cash_kobo : p.price_kobo;
  const shishi = offer ? offer.shishi_amount : 0;
  const set = (k: keyof Form, v: string) => setForm((f) => ({ ...f, [k]: v }));
  const valid = form.name.trim().length >= 2 && form.phone.trim().length >= 7 && form.address.trim().length >= 5 && form.city.trim().length >= 2;

  async function place() {
    if (!p || !valid || busy) return;
    setBusy(true);
    setErr(null);
    try {
      if (!idem.current) idem.current = uuid();
      const r = await verifiedApi.place({ product_id: p.id, option_id: choice, idempotency_key: idem.current, ...form });
      saveForm(form);
      router.push(`/verified/orders/${r.order_id}`);
    } catch (e) {
      setErr(e instanceof ApiError ? e.message : "Something went wrong.");
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-[900px] px-3 pb-10 md:px-4">
      <div className="flex items-center gap-3 py-3" style={{ paddingTop: "calc(12px + env(safe-area-inset-top))" }}>
        <Link href="/verified" aria-label="Back" className="press grid size-11 place-items-center rounded-full bg-surface-subtle text-fg">
          <Icon name="back" className="size-6" />
        </Link>
        <span className="inline-flex items-center gap-1.5 text-[13px] font-bold text-muted">
          <Icon name="verifiedCheck" tone="violet" filled className="size-4" /> Anaija Verified
        </span>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <div>
          <div className="relative aspect-[4/3] w-full overflow-hidden rounded-[22px] bg-card-elevated">
            {p.images[pic] ? (
              <img src={p.images[pic]} alt="" decoding="async" draggable={false} className="absolute inset-0 size-full object-cover" />
            ) : (
              <span className="absolute inset-0 grid place-items-center text-muted"><Icon name="bag" filled className="size-10" /></span>
            )}
          </div>
          {p.images.length > 1 && (
            <div className="no-scrollbar mt-2.5 flex gap-2 overflow-x-auto">
              {p.images.map((src, i) => (
                <button key={src + i} type="button" aria-label={`Photo ${i + 1}`} onClick={() => setPic(i)} className={`relative size-16 shrink-0 overflow-hidden rounded-[14px] bg-card-elevated transition-opacity ${i === pic ? "opacity-100" : "opacity-55"}`}>
                  <img src={src} alt="" loading="lazy" decoding="async" draggable={false} className="size-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="min-w-0">
          <h1 className="t-title text-fg">{p.title}</h1>
          <p className="mt-1.5 text-[22px] font-extrabold tracking-tight text-fg"><span className="mr-px text-brand">₦</span>{naira(p.price_kobo).slice(1)}</p>
          {p.category && <p className="mt-1 text-[13px] text-muted">{p.category}</p>}
          {p.description && <p className="mt-4 whitespace-pre-line text-[15px] leading-[1.5] text-fg/90">{p.description}</p>}
        </div>
      </div>

      <div className="mt-8">
        {!p.in_stock ? (
          <Msg title="Out of stock" body="Check back soon." />
        ) : (
          <div className="mx-auto max-w-[560px] space-y-6">
            <section>
              <h2 className="mb-2.5 text-[17px] font-extrabold tracking-tight text-fg">How do you want to pay?</h2>
              <div className="space-y-2">
                <Choice on={choice === null} title={`Pay ${naira(p.price_kobo)}`} sub="Full price in naira" onClick={() => setChoice(null)} />
                {p.options.map((o) => {
                  const short = wallet.data ? Math.max(0, o.shishi_amount - wallet.data.available) : 0;
                  return (
                    <Choice
                      key={o.id}
                      on={choice === o.id}
                      disabled={short > 0}
                      title={o.label}
                      sub={`${o.shishi_amount.toLocaleString("en-NG")} Shishi${o.cash_kobo > 0 ? ` + ${naira(o.cash_kobo)}` : " only"}${short > 0 ? ` · you need ${short.toLocaleString("en-NG")} more Shishi` : ""}`}
                      onClick={() => setChoice(o.id)}
                    />
                  );
                })}
              </div>
              {offer && <p className="mt-2 px-1 text-[12px] text-muted">Your Shishi is deducted when you place the order. If you cancel before paying, it is returned.</p>}
            </section>

            <section>
              <h2 className="mb-2.5 text-[17px] font-extrabold tracking-tight text-fg">Delivery details</h2>
              <div className="space-y-2.5">
                <input className={FIELD} placeholder="Full name" autoComplete="name" value={form.name} onChange={(e) => set("name", e.target.value)} />
                <input className={FIELD} placeholder="Phone number" inputMode="tel" autoComplete="tel" value={form.phone} onChange={(e) => set("phone", e.target.value)} />
                <input className={FIELD} placeholder="Delivery address" autoComplete="street-address" value={form.address} onChange={(e) => set("address", e.target.value)} />
                <input className={FIELD} placeholder="City" autoComplete="address-level2" value={form.city} onChange={(e) => set("city", e.target.value)} />
              </div>
            </section>

            <section className="rounded-[22px] bg-surface-subtle p-4">
              <div className="flex items-center justify-between">
                <span className="text-[14px] font-semibold text-muted">You pay</span>
                <Price cashKobo={cash} shishi={shishi} size="md" />
              </div>
              {err && <p className="mt-3 text-[13px] font-semibold text-danger">{err}</p>}
              <button type="button" disabled={!valid || busy} onClick={() => void place()} className={`${BTN} mt-4 w-full`}>
                {busy ? "Placing order…" : "Place order"}
              </button>
            </section>
          </div>
        )}
      </div>
    </div>
  );
}

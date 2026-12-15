"use client";

import { notFound } from "next/navigation";
import { useState } from "react";
import { Footnote, Group, SectionLabel, SettingsPage, useToast } from "@/components/settings/settings-kit";
import { ShishiAmount } from "@/components/shishi/shishi-amount";
import { ApiError } from "@/lib/api/client";
import { PROMO_KINDS, promotionsAdminApi, type PromoProduct, type PromoRow } from "@/lib/api/platform-promotions";
import { useCached } from "@/lib/cache/swr";
import { useStaff } from "./staff-context";

const field = "h-11 w-full rounded-[18px] bg-surface-interactive px-4 text-[15px] text-fg outline-none placeholder:text-muted";
const btn = "h-10 rounded-full px-4 text-secondary font-extrabold disabled:opacity-40";
const blank = { key: "", label: "", kind: "feed_boost", price: "", duration_hours: "24", boost: "0.25", budget_total: "", max_active_per_user: "1", active: false };

export function PromotionsPanel() {
  const me = useStaff();
  if (!me.can("economy.view")) notFound();
  const { toast, show } = useToast();
  const products = useCached<PromoProduct[]>("admin:promo:products", () => promotionsAdminApi.products(), { staleMs: 10_000 });
  const rows = useCached<PromoRow[]>("admin:promo:rows", () => promotionsAdminApi.list(), { staleMs: 10_000 });
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState(blank);
  const [cancelId, setCancelId] = useState<number | null>(null);
  const [reason, setReason] = useState("");

  async function run(fn: () => Promise<unknown>, done: string) {
    setBusy(true);
    try {
      await fn();
      await Promise.all([products.refresh(), rows.refresh()]);
      show(done);
      return true;
    } catch (e) {
      show(e instanceof ApiError ? e.message : "Something went wrong.");
      return false;
    } finally {
      setBusy(false);
    }
  }

  const canEdit = me.can("economy.configure");
  const canCancel = me.can("rewards.review");
  const set = (k: keyof typeof blank, v: string | boolean) => setForm((f) => ({ ...f, [k]: v }));
  const edit = (p: PromoProduct) =>
    setForm({ key: p.key, label: p.label, kind: p.kind, price: String(p.price), duration_hours: String(p.duration_hours), boost: String(p.boost),
      budget_total: p.budget_total === null ? "" : String(p.budget_total), max_active_per_user: String(p.max_active_per_user), active: p.active });

  async function save() {
    const ok = await run(() => promotionsAdminApi.saveProduct({
      key: form.key.trim(), label: form.label.trim(), kind: form.kind, price: Number(form.price),
      duration_hours: Number(form.duration_hours), boost: Number(form.boost),
      budget_total: form.budget_total.trim() === "" ? null : Number(form.budget_total),
      max_active_per_user: Number(form.max_active_per_user), active: form.active,
    }), "Saved");
    if (ok) setForm(blank);
  }

  async function cancel() {
    if (cancelId === null || !reason.trim()) return;
    const ok = await run(() => promotionsAdminApi.cancel(cancelId, reason.trim()), "Cancelled and refunded");
    if (ok) { setCancelId(null); setReason(""); }
  }

  return (
    <SettingsPage title="Promotions" backHref="/admin">
      <SectionLabel>Catalogue</SectionLabel>
      <Group>
        {(products.data ?? []).length === 0 ? (
          <p className="px-4 py-5 text-body text-muted">No products yet. Nothing can be bought until one is active.</p>
        ) : (
          (products.data ?? []).map((p) => (
            <div key={p.key} className="flex items-center gap-3 px-4 py-3.5">
              <div className="min-w-0 flex-1">
                <p className="truncate text-[15px] font-semibold text-fg">{p.label}</p>
                <p className="text-[12px] text-muted">{p.kind} · {p.duration_hours}h · boost {p.boost} · max {p.max_active_per_user}/user{p.budget_total !== null ? ` · budget ${p.budget_total}` : ""}</p>
              </div>
              <ShishiAmount value={p.price} size="sm" />
              <span className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold ${p.active ? "bg-[#6652D8]/15 text-[#6652D8]" : "bg-surface-interactive text-muted"}`}>{p.active ? "Active" : "Off"}</span>
              {canEdit && <button type="button" onClick={() => edit(p)} className="press text-secondary font-bold text-fg">Edit</button>}
            </div>
          ))
        )}
      </Group>

      {canEdit && (
        <>
          <div className="h-6" />
          <SectionLabel>{form.key && (products.data ?? []).some((p) => p.key === form.key) ? "Edit product" : "New product"}</SectionLabel>
          <div className="ios-card space-y-2.5 p-4">
            <input className={field} placeholder="Key (e.g. feed_boost_24h)" value={form.key} onChange={(e) => set("key", e.target.value.toLowerCase())} />
            <input className={field} placeholder="Label shown to users" value={form.label} onChange={(e) => set("label", e.target.value)} />
            <select className={field} value={form.kind} onChange={(e) => set("kind", e.target.value)}>
              {PROMO_KINDS.map((k) => <option key={k} value={k}>{k}</option>)}
            </select>
            <div className="grid grid-cols-2 gap-2.5">
              <input className={field} inputMode="numeric" placeholder="Price (Shishi)" value={form.price} onChange={(e) => set("price", e.target.value)} />
              <input className={field} inputMode="numeric" placeholder="Duration (hours)" value={form.duration_hours} onChange={(e) => set("duration_hours", e.target.value)} />
              <input className={field} inputMode="decimal" placeholder="Boost 0 to 0.5" value={form.boost} onChange={(e) => set("boost", e.target.value)} />
              <input className={field} inputMode="numeric" placeholder="Max live per user" value={form.max_active_per_user} onChange={(e) => set("max_active_per_user", e.target.value)} />
            </div>
            <input className={field} inputMode="numeric" placeholder="Total budget in Shishi (blank = none)" value={form.budget_total} onChange={(e) => set("budget_total", e.target.value)} />
            <label className="flex items-center gap-2 text-[15px] text-fg">
              <input type="checkbox" checked={form.active} onChange={(e) => set("active", e.target.checked)} /> Active (buyable)
            </label>
            <div className="flex gap-2">
              <button type="button" disabled={busy || !form.key || !form.label || !form.price} onClick={() => void save()} className={`${btn} bg-[#6652D8] text-white`}>{busy ? "Saving…" : "Save product"}</button>
              <button type="button" onClick={() => setForm(blank)} className={`${btn} bg-surface-interactive text-fg`}>Clear</button>
            </div>
          </div>
          <Footnote>Boost is capped at 0.5 by the server. Nothing is buyable until a product is active and the economy switch is on.</Footnote>
        </>
      )}

      <div className="h-6" />
      <SectionLabel>Promotions</SectionLabel>
      <Group>
        {(rows.data ?? []).length === 0 ? (
          <p className="px-4 py-5 text-body text-muted">No promotions yet.</p>
        ) : (
          (rows.data ?? []).map((r) => (
            <div key={r.id} className="px-4 py-3.5">
              <div className="flex items-center gap-3">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[15px] font-semibold text-fg">{r.product_key} · {r.target_type} #{r.target_id}</p>
                  <p className="text-[12px] text-muted">@{r.user?.username ?? r.user_id} · until {new Date(r.ends_at).toLocaleString("en-NG")}</p>
                  <p className="text-[12px] text-muted">{r.impressions} impressions · {r.views} views · {r.likes} likes{r.cancel_reason ? ` · ${r.cancel_reason}` : ""}</p>
                </div>
                <ShishiAmount value={r.price_paid} size="sm" />
                <span className="shrink-0 rounded-full bg-surface-interactive px-2.5 py-1 text-[11px] font-bold text-muted">{r.live ? "Live" : r.status}</span>
                {canCancel && r.live && cancelId !== r.id && (
                  <button type="button" onClick={() => { setCancelId(r.id); setReason(""); }} className="press text-secondary font-bold text-danger">Cancel</button>
                )}
              </div>
              {cancelId === r.id && (
                <div className="mt-2.5 space-y-2">
                  <input className={field} placeholder="Reason (required). The full price is refunded." value={reason} onChange={(e) => setReason(e.target.value)} />
                  <div className="flex gap-2">
                    <button type="button" disabled={busy || !reason.trim()} onClick={() => void cancel()} className={`${btn} bg-danger text-white`}>{busy ? "Cancelling…" : "Cancel and refund"}</button>
                    <button type="button" onClick={() => setCancelId(null)} className={`${btn} bg-surface-interactive text-fg`}>Keep running</button>
                  </div>
                </div>
              )}
            </div>
          ))
        )}
      </Group>
      <Footnote>Results count from when each promotion started. Cancelling refunds the full price once and is recorded in the audit log.</Footnote>
      {toast}
    </SettingsPage>
  );
}

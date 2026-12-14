"use client";

import { notFound } from "next/navigation";
import { useState } from "react";
import { Footnote, Group, SectionLabel, SettingsPage, useToast } from "@/components/settings/settings-kit";
import { ShishiAmount } from "@/components/shishi/shishi-amount";
import { errMsg } from "@/lib/api/platform";
import {
  CATEGORIES, SOURCES, economyApi, type EconomyOverview, type Hold, type RewardRule,
} from "@/lib/api/platform-economy";
import { useCached } from "@/lib/cache/swr";
import { confirmDialog } from "@/lib/ui/dialog";
import { useStaff } from "./staff-context";

const field = "h-11 w-full rounded-[18px] bg-surface-interactive px-4 text-[15px] text-fg outline-none placeholder:text-muted";
const btn = "h-10 rounded-full px-4 text-secondary font-extrabold disabled:opacity-40";
const blank = { key: "", label: "", category: "participation", amount: "", source: "contribution", active: false, requires_review: false,
  daily_cap: "", weekly_cap: "", user_cap: "", budget_total: "" };
type Form = typeof blank;

const num = (v: string) => (v.trim() === "" ? null : Number(v));

export function EconomyView() {
  const me = useStaff();
  if (!me.can("economy.view")) notFound();
  const { toast, show } = useToast();
  const ov = useCached<EconomyOverview>("admin:eco:ov", () => economyApi.overview(), { staleMs: 10_000 });
  const rules = useCached<RewardRule[]>("admin:eco:rules", () => economyApi.rules(), { staleMs: 10_000 });
  const holds = useCached<Hold[]>("admin:eco:holds", () => economyApi.holds(), { staleMs: 10_000 });
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState<Form>(blank);
  const [reason, setReason] = useState("");
  const [adj, setAdj] = useState({ user_id: "", amount: "", reason: "" });

  async function run(fn: () => Promise<unknown>, done: string) {
    setBusy(true);
    try {
      await fn();
      await Promise.all([ov.refresh(), rules.refresh(), holds.refresh()]);
      show(done);
    } catch (e) {
      show(errMsg(e));
    } finally {
      setBusy(false);
    }
  }

  const enabled = ov.data?.config.economy_enabled === true;
  const needReason = () => { if (!reason.trim()) { show("Enter a reason first."); return false; } return true; };

  async function toggle() {
    const turningOn = !enabled;
    const ok = await confirmDialog({
      title: turningOn ? "Switch the Shishi economy ON?" : "Switch the Shishi economy OFF?",
      message: turningOn ? "Active reward rules will start issuing Shishi immediately." : "No new Shishi will be issued or spent.",
      confirmLabel: turningOn ? "Switch on" : "Switch off",
      danger: turningOn,
    });
    if (ok) await run(() => economyApi.setEnabled(turningOn), turningOn ? "Economy on" : "Economy off");
  }

  const set = (k: keyof Form, v: string | boolean) => setForm((f) => ({ ...f, [k]: v }));

  return (
    <SettingsPage title="Shishi economy" backHref="/admin/accounts">
      <SectionLabel>Status</SectionLabel>
      <Group>
        <div className="flex items-center gap-3 px-4 py-3">
          <div className="min-w-0 flex-1">
            <p className="text-[15px] font-semibold text-fg">Economy {enabled ? "ON" : "OFF"}</p>
            <p className="text-supporting text-muted">
              {ov.data ? `${ov.data.rules} rules · ${ov.data.wallet_mismatches === 0 ? "wallets reconcile" : `${ov.data.wallet_mismatches} wallet mismatches`}` : "Loading…"}
            </p>
          </div>
          {(enabled ? me.can("economy.configure") : me.can("economy.adjust")) && (
            <button type="button" disabled={busy || !ov.data} onClick={() => void toggle()}
              className={`${btn} ${enabled ? "bg-surface-interactive text-danger" : "bg-fg text-bg"}`}>
              {enabled ? "Switch off" : "Switch on"}
            </button>
          )}
        </div>
      </Group>

      <div className="h-6" />
      <SectionLabel>Reward rules</SectionLabel>
      <Group>
        {(rules.data ?? []).length === 0 ? <p className="px-4 py-5 text-body text-muted">No rules yet.</p> :
          rules.data!.map((r) => (
            <button key={r.key} type="button" disabled={!me.can("economy.configure")}
              onClick={() => setForm({ key: r.key, label: r.label, category: r.category, amount: String(r.amount), source: r.source,
                active: r.active, requires_review: r.requires_review, daily_cap: r.daily_cap?.toString() ?? "",
                weekly_cap: r.weekly_cap?.toString() ?? "", user_cap: r.user_cap?.toString() ?? "", budget_total: r.budget_total?.toString() ?? "" })}
              className="flex w-full items-center gap-3 px-4 py-3 text-left">
              <div className="min-w-0 flex-1">
                <p className="truncate text-[15px] font-semibold text-fg">{r.label}</p>
                <p className="truncate text-supporting text-muted">{r.key} · {r.category} · {r.active ? "active" : "inactive"}{r.requires_review ? " · review" : ""}</p>
              </div>
              <ShishiAmount value={r.amount} size="sm" />
            </button>
          ))}
      </Group>

      {me.can("economy.configure") && (
        <>
          <div className="h-6" />
          <SectionLabel>{form.key && (rules.data ?? []).some((r) => r.key === form.key) ? "Edit rule" : "New rule"}</SectionLabel>
          <Group>
            <div className="space-y-3 p-4">
              <input aria-label="Key" placeholder="key (e.g. participation.daily)" className={field} value={form.key} onChange={(e) => set("key", e.target.value)} />
              <input aria-label="Label" placeholder="Label" className={field} value={form.label} onChange={(e) => set("label", e.target.value)} />
              <select aria-label="Category" className={field} value={form.category} onChange={(e) => set("category", e.target.value)}>
                {CATEGORIES.map((c) => <option key={c} value={c} className="bg-card-elevated">{c}</option>)}
              </select>
              <select aria-label="Source" className={field} value={form.source} onChange={(e) => set("source", e.target.value)}>
                {SOURCES.map((c) => <option key={c} value={c} className="bg-card-elevated">{c}</option>)}
              </select>
              <input aria-label="Amount" inputMode="numeric" placeholder="Amount (Shishi)" className={field} value={form.amount} onChange={(e) => set("amount", e.target.value)} />
              <div className="grid grid-cols-2 gap-3">
                {([["daily_cap", "Daily cap"], ["weekly_cap", "Weekly cap"], ["user_cap", "Per-user cap"], ["budget_total", "Total budget"]] as const).map(([k, l]) => (
                  <input key={k} aria-label={l} inputMode="numeric" placeholder={l} className={field} value={form[k]} onChange={(e) => set(k, e.target.value)} />
                ))}
              </div>
              <label className="flex items-center gap-2 text-body text-fg"><input type="checkbox" checked={form.active} onChange={(e) => set("active", e.target.checked)} /> Active</label>
              <label className="flex items-center gap-2 text-body text-fg"><input type="checkbox" checked={form.requires_review} onChange={(e) => set("requires_review", e.target.checked)} /> Hold for review</label>
              <div className="flex gap-3">
                <button type="button" disabled={busy || !form.key || !form.label || !form.amount}
                  onClick={() => void run(async () => {
                    await economyApi.saveRule({ key: form.key.trim(), label: form.label.trim(), category: form.category, source: form.source,
                      amount: Number(form.amount), active: form.active, requires_review: form.requires_review,
                      daily_cap: num(form.daily_cap), weekly_cap: num(form.weekly_cap), user_cap: num(form.user_cap), budget_total: num(form.budget_total) });
                    setForm(blank);
                  }, "Rule saved")}
                  className={`${btn} flex-1 bg-fg text-bg`}>Save rule</button>
                <button type="button" onClick={() => setForm(blank)} className={`${btn} bg-surface-interactive text-fg`}>Clear</button>
              </div>
            </div>
          </Group>
        </>
      )}

      <div className="h-6" />
      <SectionLabel>Pending rewards</SectionLabel>
      <Group>
        {(holds.data ?? []).length === 0 ? <p className="px-4 py-5 text-body text-muted">Nothing awaiting review.</p> :
          holds.data!.map((h) => (
            <div key={h.id} className="flex items-center gap-3 px-4 py-3">
              <div className="min-w-0 flex-1">
                <p className="truncate text-[15px] font-semibold text-fg">{h.user?.name ?? h.user?.username ?? `User ${h.user_id}`}</p>
                <p className="truncate text-supporting text-muted">{h.rule_key ?? h.source}</p>
              </div>
              <ShishiAmount value={h.amount} size="sm" />
              {me.can("rewards.review") && (
                <>
                  <button type="button" disabled={busy} onClick={() => void run(() => economyApi.release(h.id), "Approved")} className={`${btn} bg-fg text-bg`}>Approve</button>
                  <button type="button" disabled={busy} onClick={() => { if (needReason()) void run(() => economyApi.reject(h.id, reason.trim()), "Declined"); }} className={`${btn} bg-surface-interactive text-danger`}>Decline</button>
                </>
              )}
            </div>
          ))}
        {me.can("rewards.review") && (
          <div className="p-4 pt-0"><input aria-label="Reason" placeholder="Reason (required to decline or reverse)" className={field} value={reason} onChange={(e) => setReason(e.target.value)} /></div>
        )}
      </Group>

      {me.can("economy.adjust") && (
        <>
          <div className="h-6" />
          <SectionLabel>Manual adjustment</SectionLabel>
          <Group>
            <div className="space-y-3 p-4">
              <input aria-label="User id" inputMode="numeric" placeholder="User id" className={field} value={adj.user_id} onChange={(e) => setAdj({ ...adj, user_id: e.target.value })} />
              <input aria-label="Amount" inputMode="numeric" placeholder="Amount (negative to deduct)" className={field} value={adj.amount} onChange={(e) => setAdj({ ...adj, amount: e.target.value })} />
              <input aria-label="Reason" placeholder="Reason" className={field} value={adj.reason} onChange={(e) => setAdj({ ...adj, reason: e.target.value })} />
              <button type="button" disabled={busy || !adj.user_id || !adj.amount || !adj.reason.trim()}
                onClick={() => void run(async () => {
                  await economyApi.adjust({ user_id: Number(adj.user_id), amount: Number(adj.amount), reason: adj.reason.trim(), idempotency_key: crypto.randomUUID() });
                  setAdj({ user_id: "", amount: "", reason: "" });
                }, "Adjustment posted")}
                className={`${btn} w-full bg-fg text-bg`}>Post adjustment</button>
            </div>
          </Group>
        </>
      )}
      <Footnote>Every change here is written to the audit log. Rules stay inactive until you switch them on.</Footnote>
      {toast}
    </SettingsPage>
  );
}

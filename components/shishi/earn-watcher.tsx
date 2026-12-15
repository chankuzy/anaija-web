"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { ShishiAmount } from "@/components/shishi/shishi-amount";
import { ShishiIcon } from "@/components/shishi/shishi-icon";
import { walletApi, type WalletEntry } from "@/lib/api/wallet";
import { useAuth } from "@/lib/auth/auth-context";

const SHOW_MS = 6000;
const MILESTONE_MS = 9000;
const POLL_MS = 45_000;
const GOOD = new Set(["credit", "hold", "release"]);
const MILESTONE = /^referral\.milestone_(\d+)$/;

type Toast = { key: number; title: string; sub: string; amount: number; pending: boolean; milestone: boolean; ms: number };

function describe(rows: WalletEntry[]): Toast {
  const key = rows[0].id;
  const m = rows.find((r) => r.rule_key && MILESTONE.test(r.rule_key) && GOOD.has(r.kind));
  if (m) {
    const n = MILESTONE.exec(m.rule_key!)![1];
    const pending = m.kind === "hold";
    const approved = m.kind === "release";
    return {
      key,
      title: approved ? "Milestone bonus approved" : "Milestone reached",
      sub: pending
        ? `${n} friends stayed active. Your bonus is being checked first.`
        : approved
          ? `${n} friends stayed active. Bonus moved to Available.`
          : `${n} friends stayed active. Bonus added.`,
      amount: pending ? m.pending_change : m.available_change,
      pending,
      milestone: true,
      ms: MILESTONE_MS,
    };
  }
  if (rows.length === 1) {
    const e = rows[0];
    const pending = e.kind === "hold";
    const amount = pending ? e.pending_change : e.available_change;
    const base = { key, amount, milestone: false, ms: SHOW_MS };
    if (e.kind === "release") return { ...base, title: "Reward approved", sub: e.label ?? "Moved to your available balance", pending: false };
    if (pending) return { ...base, title: "Reward pending review", sub: e.label ?? "It will move to Available once approved", pending: true };
    return { ...base, title: "You earned Shishi", sub: e.label ?? "For your contribution on Anaija", pending: false };
  }
  const amount = rows.reduce((s, e) => s + (e.kind === "hold" ? e.pending_change : e.available_change), 0);
  return { key, title: "New Shishi rewards", sub: `${rows.length} updates on your wallet`, amount, pending: rows.every((e) => e.kind === "hold"), milestone: false, ms: SHOW_MS };
}

// Read-only: watches the backend ledger and celebrates new rewards. It never changes a balance.
export function EarnWatcher() {
  const { user } = useAuth();
  const who = user?.username ?? null;
  const [toast, setToast] = useState<Toast | null>(null);
  const [shrink, setShrink] = useState(false);
  const sig = useRef<string | null>(null);
  const busy = useRef(false);
  const timer = useRef<number | null>(null);

  const dismiss = useCallback(() => {
    setToast(null);
    setShrink(false);
    if (timer.current !== null) window.clearTimeout(timer.current);
  }, []);

  const check = useCallback(async () => {
    if (!who || busy.current) return;
    busy.current = true;
    try {
      const w = await walletApi.me();
      if (!w.economy_enabled) return;
      const s = `${w.lifetime_earned}:${w.pending}:${w.available}`;
      if (s === sig.current) return;
      sig.current = s;
      const l = await walletApi.ledger();
      const rows = l.data;
      if (rows.length === 0) return;
      const maxId = Math.max(...rows.map((r) => r.id));
      const k = `anaija:earn:last:${who}`;
      let last: number | null = null;
      try { const raw = localStorage.getItem(k); last = raw === null ? null : Number(raw); } catch { /* private mode */ }
      try { localStorage.setItem(k, String(maxId)); } catch { /* private mode */ }
      if (last === null || !Number.isFinite(last)) return; // first run: baseline only
      const fresh = rows.filter((r) => r.id > last! && GOOD.has(r.kind) && (r.available_change > 0 || r.pending_change > 0));
      if (fresh.length === 0) return;
      const t = describe(fresh);
      setToast(t);
      setShrink(false);
      requestAnimationFrame(() => requestAnimationFrame(() => setShrink(true)));
      try { navigator.vibrate?.(t.milestone ? [12, 60, 18] : 12); } catch { /* unsupported */ }
      if (timer.current !== null) window.clearTimeout(timer.current);
      timer.current = window.setTimeout(dismiss, t.ms);
    } catch {
      /* quiet: the next poll retries */
    } finally {
      busy.current = false;
    }
  }, [who, dismiss]);

  useEffect(() => {
    if (!who) return;
    void check();
    const poll = window.setInterval(() => { if (document.visibilityState === "visible") void check(); }, POLL_MS);
    const vis = () => { if (document.visibilityState === "visible") void check(); };
    const ping = () => void check();
    document.addEventListener("visibilitychange", vis);
    window.addEventListener("anaija:wallet-check", ping);
    return () => {
      window.clearInterval(poll);
      document.removeEventListener("visibilitychange", vis);
      window.removeEventListener("anaija:wallet-check", ping);
      if (timer.current !== null) window.clearTimeout(timer.current);
    };
  }, [who, check]);

  if (!toast) return null;
  const ms = toast.milestone;
  return (
    <div className="pointer-events-none fixed inset-x-0 top-0 z-[75] flex justify-center px-3" style={{ paddingTop: "calc(env(safe-area-inset-top) + 10px)" }}>
      <Link
        key={toast.key}
        href={ms ? "/invite" : "/wallet"}
        onClick={dismiss}
        role="status"
        className={`rise pointer-events-auto relative block w-full max-w-md overflow-hidden rounded-[22px] shadow-[var(--sh-float)] ${ms ? "shishi-surface" : "bg-surface-elevated"}`}
      >
        <div className="flex items-center gap-3 p-3.5">
          <span className={`relative grid size-11 shrink-0 place-items-center rounded-full ${ms ? "bg-white/20 text-white" : ""}`}>
            {!toast.pending && <span className={`absolute inset-0 animate-ping rounded-full motion-reduce:hidden ${ms ? "bg-white/30" : "bg-[#8A78FF]/40"}`} />}
            <ShishiIcon mono={ms} className={ms ? "relative size-7" : "relative size-11"} />
          </span>
          <span className="min-w-0 flex-1">
            <span className={`block text-[12px] font-extrabold uppercase tracking-[0.16em] ${ms ? "text-white/80" : "text-muted"}`}>{toast.title}</span>
            <span className={`mt-0.5 block text-[15px] font-semibold leading-snug ${ms ? "text-white" : "truncate text-fg"}`}>{toast.sub}</span>
          </span>
          <span className={`${toast.pending ? "opacity-70" : ""} ${ms ? "text-white [&_span]:text-white" : ""}`}>
            <ShishiAmount value={toast.amount} signed size="lg" mono={ms} />
          </span>
        </div>
        <span className={`block h-[3px] w-full ${ms ? "bg-white/25" : "bg-fg/10"}`}>
          <span
            className={`block h-full ${ms ? "bg-white" : "bg-[#6652D8]"}`}
            style={{ width: shrink ? "0%" : "100%", transition: `width ${toast.ms}ms linear` }}
          />
        </span>
      </Link>
    </div>
  );
}

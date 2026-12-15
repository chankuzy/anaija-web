"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { ShishiAmount } from "@/components/shishi/shishi-amount";
import { ShishiIcon } from "@/components/shishi/shishi-icon";
import { walletApi, type WalletEntry } from "@/lib/api/wallet";
import { useAuth } from "@/lib/auth/auth-context";

const SHOW_MS = 6000;
const POLL_MS = 45_000;
const GOOD = new Set(["credit", "hold", "release"]);

type Toast = { key: number; title: string; sub: string; amount: number; pending: boolean };

function describe(rows: WalletEntry[]): Toast {
  const key = rows[0].id;
  if (rows.length === 1) {
    const e = rows[0];
    const pending = e.kind === "hold";
    const amount = pending ? e.pending_change : e.available_change;
    if (e.kind === "release") return { key, title: "Reward approved", sub: e.label ?? "Moved to your available balance", amount, pending: false };
    if (pending) return { key, title: "Reward pending review", sub: e.label ?? "It will move to Available once approved", amount, pending: true };
    return { key, title: "You earned Shishi", sub: e.label ?? "For your contribution on Anaija", amount, pending: false };
  }
  const amount = rows.reduce((s, e) => s + (e.kind === "hold" ? e.pending_change : e.available_change), 0);
  return { key, title: "New Shishi rewards", sub: `${rows.length} updates on your wallet`, amount, pending: rows.every((e) => e.kind === "hold") };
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
      setToast(describe(fresh));
      setShrink(false);
      requestAnimationFrame(() => requestAnimationFrame(() => setShrink(true)));
      try { navigator.vibrate?.(12); } catch { /* unsupported */ }
      if (timer.current !== null) window.clearTimeout(timer.current);
      timer.current = window.setTimeout(dismiss, SHOW_MS);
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
  return (
    <div className="pointer-events-none fixed inset-x-0 top-0 z-[75] flex justify-center px-3" style={{ paddingTop: "calc(env(safe-area-inset-top) + 10px)" }}>
      <Link
        key={toast.key}
        href="/wallet"
        onClick={dismiss}
        role="status"
        className="rise pointer-events-auto relative block w-full max-w-md overflow-hidden rounded-[22px] bg-surface-elevated shadow-[var(--sh-float)]"
      >
        <div className="flex items-center gap-3 p-3.5">
          <span className="relative grid size-11 shrink-0 place-items-center">
            {!toast.pending && <span className="absolute inset-0 animate-ping rounded-full bg-[#8A78FF]/40 motion-reduce:hidden" />}
            <ShishiIcon className="relative size-11" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[12px] font-extrabold uppercase tracking-[0.16em] text-muted">{toast.title}</span>
            <span className="mt-0.5 block truncate text-[15px] font-semibold text-fg">{toast.sub}</span>
          </span>
          <span className={toast.pending ? "opacity-70" : ""}>
            <ShishiAmount value={toast.amount} signed size="lg" />
          </span>
        </div>
        <span className="block h-[3px] w-full bg-fg/10">
          <span
            className="block h-full bg-[#6652D8]"
            style={{ width: shrink ? "0%" : "100%", transition: `width ${SHOW_MS}ms linear` }}
          />
        </span>
      </Link>
    </div>
  );
}

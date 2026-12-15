"use client";

import { useState } from "react";
import { ApiError } from "@/lib/api/client";
import { walletApi } from "@/lib/api/wallet";

// Adds a friend's invite code to a brand-new account. The backend decides eligibility; this only submits the code.
export function InviteCodeField({ onDone }: { onDone?: () => void }) {
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  async function submit() {
    if (busy || code.length < 4) return;
    setBusy(true);
    setErr(null);
    try {
      await walletApi.claimInvite(code);
      setDone(true);
      onDone?.();
    } catch (e) {
      setErr(e instanceof ApiError ? e.message : "Couldn't add that code. Try again.");
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return <p role="status" className="text-[15px] font-semibold text-fg">Code added. Thanks for joining through a friend.</p>;
  }
  return (
    <div>
      <div className="flex gap-2">
        <input
          value={code}
          onChange={(e) => { setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 16)); setErr(null); }}
          onKeyDown={(e) => { if (e.key === "Enter") void submit(); }}
          placeholder="Invite code"
          aria-label="Invite code"
          autoCapitalize="characters"
          autoComplete="off"
          spellCheck={false}
          className="h-12 min-w-0 flex-1 rounded-[14px] bg-surface-subtle px-4 text-[16px] font-semibold tracking-[0.12em] text-fg outline-none placeholder:font-normal placeholder:tracking-normal placeholder:text-muted"
        />
        <button
          type="button"
          onClick={() => void submit()}
          disabled={busy || code.length < 4}
          className="press h-12 shrink-0 rounded-full bg-fg px-5 text-[15px] font-extrabold text-bg disabled:opacity-40"
        >
          {busy ? "Adding…" : "Add"}
        </button>
      </div>
      {err && <p role="alert" className="mt-2 text-secondary text-danger">{err}</p>}
    </div>
  );
}

"use client";

import { useState } from "react";
import QRCode from "qrcode";

type Mode = "login" | "change" | "totp";

const field = "h-12 w-full rounded-[18px] bg-surface-interactive px-4 text-[15px] text-fg outline-none placeholder:text-muted";
const primary = "h-12 w-full rounded-full bg-fg text-[15px] font-extrabold text-bg disabled:opacity-40";
const link = "text-secondary font-semibold text-muted";

async function post(url: string, body: unknown): Promise<{ status: number; data: any }> {
  try {
    const r = await fetch(url, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body), credentials: "same-origin",
    });
    return { status: r.status, data: await r.json().catch(() => ({})) };
  } catch {
    return { status: 0, data: { message: "No internet connection." } };
  }
}

export function AdminLogin() {
  const [mode, setMode] = useState<Mode>("login");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [needCode, setNeedCode] = useState(false);
  const [newPw, setNewPw] = useState("");
  const [newPw2, setNewPw2] = useState("");
  const [qr, setQr] = useState("");
  const [secret, setSecret] = useState("");
  const [showSecret, setShowSecret] = useState(false);
  const [err, setErr] = useState("");
  const [info, setInfo] = useState("");
  const [busy, setBusy] = useState(false);

  const clean = () => { setErr(""); setInfo(""); };

  async function startTotp() {
    const r = await post("/api/fn/platform/admin/totp/setup", { username, password });
    if (r.status !== 200) return setErr(r.data.message ?? "Couldn't start setup.");
    setQr(await QRCode.toDataURL(r.data.uri, { margin: 1, width: 240 }));
    setSecret(r.data.secret);
    setShowSecret(false);
    setCode("");
    setMode("totp");
    setInfo("Scan this with your authenticator app, then enter the 6-digit code.");
  }

  async function signIn(e: React.FormEvent) {
    e.preventDefault();
    clean();
    setBusy(true);
    const r = await post("/api/admin-auth/login", { username, password, code });
    if (r.status === 200) return void window.location.assign("/admin");
    const c = r.data.code;
    if (c === "must_change") { setMode("change"); setInfo("Choose a new password to continue."); }
    else if (c === "needs_totp_setup") await startTotp();
    else if (c === "totp_required") { setNeedCode(true); setInfo("Enter the code from your authenticator app."); }
    else setErr(r.data.message ?? "Sign in failed.");
    setBusy(false);
  }

  async function changePassword(e: React.FormEvent) {
    e.preventDefault();
    clean();
    if (newPw.length < 12) return setErr("Use at least 12 characters.");
    if (newPw !== newPw2) return setErr("The two new passwords don't match.");
    setBusy(true);
    const r = await post("/api/fn/platform/admin/password", { username, password, new_password: newPw, code });
    setBusy(false);
    if (r.status !== 200) {
      if (r.data.code === "totp_required") setNeedCode(true);
      return setErr(r.data.message ?? "Couldn't change the password.");
    }
    setPassword(newPw); setNewPw(""); setNewPw2(""); setCode("");
    setMode("login");
    setInfo("Password changed. Sign in with the new one.");
  }

  async function enableTotp(e: React.FormEvent) {
    e.preventDefault();
    clean();
    setBusy(true);
    const r = await post("/api/fn/platform/admin/totp/enable", { username, password, code });
    setBusy(false);
    if (r.status !== 200) return setErr(r.data.message ?? "That code didn't work. Try the next one.");
    setQr(""); setSecret(""); setCode("");
    setNeedCode(true);
    setMode("login");
    setInfo("Authenticator enabled. Wait for the next code, then sign in.");
  }

  const subtitle = mode === "change" ? "Change password" : mode === "totp" ? "Set up two-step sign-in" : "Staff sign-in";

  return (
    <main className="grid min-h-dvh place-items-center bg-bg px-5">
      <div className="w-full max-w-sm space-y-4">
        <div className="mb-2 text-center">
          <h1 className="text-[22px] font-bold text-fg">Anaija control room</h1>
          <p className="mt-1 text-body text-muted">{subtitle}</p>
        </div>

        {info && <p className="rounded-[18px] bg-surface-interactive px-4 py-3 text-body text-fg">{info}</p>}
        {err && <p className="rounded-[18px] bg-surface-interactive px-4 py-3 text-body text-danger">{err}</p>}

        {mode === "login" && (
          <form onSubmit={signIn} className="space-y-3">
            <input className={field} placeholder="Username" autoComplete="username" value={username} onChange={(e) => setUsername(e.target.value)} />
            <input className={field} type="password" placeholder="Password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
            {needCode && <input className={field} inputMode="numeric" placeholder="6-digit code" autoComplete="one-time-code" maxLength={7} value={code} onChange={(e) => setCode(e.target.value)} />}
            <button className={primary} disabled={busy || !username || !password}>{busy ? "Signing in…" : "Sign in"}</button>
            <button type="button" className={link} onClick={() => { clean(); setMode("change"); }}>Change password</button>
          </form>
        )}

        {mode === "change" && (
          <form onSubmit={changePassword} className="space-y-3">
            <input className={field} placeholder="Username" autoComplete="username" value={username} onChange={(e) => setUsername(e.target.value)} />
            <input className={field} type="password" placeholder="Current password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
            {needCode && <input className={field} inputMode="numeric" placeholder="6-digit code" autoComplete="one-time-code" maxLength={7} value={code} onChange={(e) => setCode(e.target.value)} />}
            <input className={field} type="password" placeholder="New password (12+ characters)" autoComplete="new-password" value={newPw} onChange={(e) => setNewPw(e.target.value)} />
            <input className={field} type="password" placeholder="Repeat new password" autoComplete="new-password" value={newPw2} onChange={(e) => setNewPw2(e.target.value)} />
            <button className={primary} disabled={busy || !username || !password || !newPw}>{busy ? "Saving…" : "Change password"}</button>
            <button type="button" className={link} onClick={() => { clean(); setMode("login"); }}>Back to sign in</button>
          </form>
        )}

        {mode === "totp" && (
          <form onSubmit={enableTotp} className="space-y-3">
            {qr && <img src={qr} alt="Authenticator QR code" className="mx-auto size-60 rounded-[18px] bg-white p-2" />}
            <button type="button" className={link} onClick={() => setShowSecret((v) => !v)}>{showSecret ? "Hide key" : "Can't scan? Show the key"}</button>
            {showSecret && <p className="selectable break-all rounded-[18px] bg-surface-interactive px-4 py-3 font-mono text-secondary text-fg">{secret}</p>}
            <input className={field} inputMode="numeric" placeholder="6-digit code" autoComplete="one-time-code" maxLength={7} value={code} onChange={(e) => setCode(e.target.value)} />
            <button className={primary} disabled={busy || code.replace(/\s/g, "").length !== 6}>{busy ? "Checking…" : "Turn on"}</button>
          </form>
        )}
      </div>
    </main>
  );
}

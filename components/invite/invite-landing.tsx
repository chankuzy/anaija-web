"use client";

import { useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import { walletApi } from "@/lib/api/wallet";

// Invite landing: remembers the code for 30 days (cookie, read server-side at sign-up) and sends the visitor Home.
// Runs in the browser only, so link-preview crawlers never count as opens.
export function InviteLanding() {
  const { code } = useParams<{ code: string }>();
  const router = useRouter();
  useEffect(() => {
    const c = String(code ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 16);
    if (c.length >= 4) {
      try { document.cookie = `anaija_ref=${c}; path=/; max-age=${60 * 60 * 24 * 30}; SameSite=Lax`; } catch { /* blocked */ }
      walletApi.inviteOpen(c).catch(() => {});
    }
    router.replace("/");
  }, [code, router]);
  return <div className="min-h-dvh" />;
}

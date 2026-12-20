"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { authApi } from "@/lib/api/auth";
import type { AuthUser } from "@/lib/api/types";
import { useAuth } from "@/lib/auth/auth-context";

type TokenResponse = { access_token?: string; error?: string };
type TokenClient = { requestAccessToken: (o?: { prompt?: string }) => void };

declare global {
  interface Window {
    google?: {
      accounts: {
        oauth2: {
          initTokenClient: (c: {
            client_id: string;
            scope: string;
            callback: (r: TokenResponse) => void;
            error_callback?: (e: { type: string }) => void;
          }) => TokenClient;
        };
      };
    };
  }
}

export const GOOGLE_SCRIPT = "https://accounts.google.com/gsi/client";
const CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ?? "";

// Loads Google's script once per page, whoever asks first.
let loading: Promise<void> | null = null;
function loadGsi(): Promise<void> {
  if (window.google?.accounts?.oauth2) return Promise.resolve();
  if (!loading) {
    loading = new Promise<void>((resolve, reject) => {
      const s = document.createElement("script");
      s.src = GOOGLE_SCRIPT;
      s.async = true;
      s.onload = () => resolve();
      s.onerror = () => {
        loading = null;
        s.remove();
        reject(new Error("load failed"));
      };
      document.head.appendChild(s);
    });
  }
  return loading;
}

// The one Google sign-in implementation, now with our own button: signIn() opens Google's popup straight from the tap,
// no iframe to wait for. The token goes to the same server path as before. theme/maxWidth are accepted and ignored so
// callers written for the old iframe button still compile.
export function useGoogleSignIn(o: { theme?: string; maxWidth?: number; onSuccess?: (user: AuthUser) => void } = {}) {
  const { refresh } = useAuth();
  const [busy, setBusy] = useState(false);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(
    CLIENT_ID ? null : "Google sign-in isn't configured (missing NEXT_PUBLIC_GOOGLE_CLIENT_ID).",
  );
  const client = useRef<TokenClient | null>(null);

  // Kept in refs so the Google callbacks (registered once) never go stale.
  const onSuccessRef = useRef(o.onSuccess);
  useEffect(() => {
    onSuccessRef.current = o.onSuccess;
  });
  const onToken = useRef<(t: string) => void>(() => {});
  useEffect(() => {
    onToken.current = (token: string) => {
      setBusy(true);
      setError(null);
      authApi
        .socialLogin(token, "access")
        .then(async (r) => {
          if (!(await refresh())) throw new Error("Signed in, but we couldn't load your account. Please try again.");
          onSuccessRef.current?.(r.user);
        })
        .catch((e: unknown) => setError(e instanceof Error ? e.message : "Something went wrong."))
        .finally(() => setBusy(false));
    };
  });

  // Start loading Google's script and build the token client as soon as the screen mounts.
  useEffect(() => {
    if (!CLIENT_ID) return;
    let alive = true;
    loadGsi()
      .then(() => {
        if (!alive || !window.google) return;
        client.current = window.google.accounts.oauth2.initTokenClient({
          client_id: CLIENT_ID,
          scope: "openid email profile",
          callback: (r) => {
            if (r.access_token) onToken.current(r.access_token);
            else if (r.error && r.error !== "access_denied") setError("Google sign-in didn't complete. Please try again.");
          },
          error_callback: (e) => {
            if (e.type === "popup_failed_to_open") setError("Your browser blocked the Google window. Allow pop-ups and try again.");
          },
        });
        setReady(true);
      })
      .catch(() => alive && setError("Couldn't reach Google. Check your connection and try again."));
    return () => {
      alive = false;
    };
  }, []);

  // Must run synchronously inside the tap, or browsers block the popup.
  const signIn = useCallback(() => {
    if (!CLIENT_ID || busy) return;
    setError(null);
    if (client.current) client.current.requestAccessToken({ prompt: "select_account" });
    else setError("Google is still loading. Tap again in a moment.");
  }, [busy]);

  const init = useCallback(() => {}, []);
  return { signIn, busy, ready, error, init };
}

"use client";

import { useCallback, useEffect, useState } from "react";

// "Seen" flags for first-time introductions. Device-local for now; syncing them to the account is a later step.
const KEY = "anaija:hints:v1";

function read(): Record<string, number> {
  try { return JSON.parse(localStorage.getItem(KEY) ?? "{}"); } catch { return {}; }
}

export function useHint(id: string) {
  const [state, setState] = useState<"unknown" | "show" | "seen">("unknown");
  useEffect(() => { setState(read()[id] ? "seen" : "show"); }, [id]);
  const dismiss = useCallback(() => {
    try { const r = read(); r[id] = Date.now(); localStorage.setItem(KEY, JSON.stringify(r)); } catch { /* private mode */ }
    setState("seen");
  }, [id]);
  return { show: state === "show", dismiss };
}

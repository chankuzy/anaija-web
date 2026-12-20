"use client";

import { useEffect, useState } from "react";
import { AppLoader } from "@/components/ui/app-loader";
import { useCacheReady, warmCache } from "@/lib/cache/swr";

// A cover over the app until the persisted cache is in memory (normally a few ms), so nobody sees a skeleton
// frame for data we already have. It is a sibling, not a wrapper: the page tree and its server HTML are untouched.
// Capped so a broken IndexedDB can never block the app.
export function CacheCurtain() {
  const ready = useCacheReady();
  const [late, setLate] = useState(false);

  useEffect(() => {
    void warmCache();
    const t = window.setTimeout(() => setLate(true), 400);
    return () => window.clearTimeout(t);
  }, []);

  if (ready || late) return null;
  return <AppLoader />;
}

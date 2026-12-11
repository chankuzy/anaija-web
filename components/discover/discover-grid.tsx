"use client";

import { useRouter } from "next/navigation";
import { useCallback, useMemo, useRef, useState } from "react";
import type { DiscoverItem } from "@/lib/api/discover";
import { aspectOf } from "@/lib/discover/tile";
import { isReelEligible } from "@/lib/feed/content";
import { postHref } from "@/lib/feed/href";
import { DiscoverCard, type VideoBadge } from "./discover-card";

// Instagram Explore is a fixed 3-column wall inside a centred column; so is this.
const COLS = 3;

// Each tile goes to the currently shortest column (heights known from aspect ratios), so appending a
// page never moves tiles already placed. Same rule as DiscoverMasonryGrid.
//
// Opening: Media-eligible tiles (video, or images with audio) call onOpen(index) for the immersive viewer;
// every other tile opens its standalone page (/p/{id}, listings /l/{id}). With routeAll (the profile), EVERY tile
// calls onOpen(index) and the host decides where it goes.
//
// Playback: one random on-screen video plays; hovering a video tile hands playback to it, and
// leaving hands it back. State is only ever changed from observer/pointer handlers.
export function DiscoverGrid({
  items,
  onOpen,
  videoBadge = "play",
  routeAll = false,
  airy = false,
}: {
  items: DiscoverItem[];
  onOpen: (index: number) => void;
  videoBadge?: VideoBadge;
  routeAll?: boolean;
  airy?: boolean; // Discover: wider gutters + rounded tiles. Profile keeps the tight Instagram grid.
}) {
  const router = useRouter();
  const [hover, setHover] = useState<string | null>(null);
  const [random, setRandom] = useState<string | null>(null);
  const visible = useRef(new Set<string>());
  const randomRef = useRef<string | null>(null);

  const pick = () => {
    const ids = [...visible.current];
    return ids.length ? ids[Math.floor(Math.random() * ids.length)] : null;
  };

  const onVisible = useCallback((id: string, isVisible: boolean) => {
    if (isVisible) visible.current.add(id);
    else visible.current.delete(id);
    const cur = randomRef.current;
    const next = cur && visible.current.has(cur) ? cur : pick();
    if (next !== cur) {
      randomRef.current = next;
      setRandom(next);
    }
  }, []);

  const playingId = hover ?? random;

  const columns = useMemo(() => {
    const cols: { item: DiscoverItem; index: number }[][] = Array.from({ length: COLS }, () => []);
    const h = new Array<number>(COLS).fill(0);
    items.forEach((item, index) => {
      let k = 0;
      for (let j = 1; j < COLS; j++) if (h[j] < h[k] - 1e-4) k = j;
      cols[k].push({ item, index });
      h[k] += 1 / aspectOf(item);
    });
    return cols;
  }, [items]);

  const open = (item: DiscoverItem, index: number) => {
    if (routeAll || (item.kind !== "listing" && isReelEligible(item.post))) onOpen(index);
    else router.push(postHref(item.post));
  };

  return (
    <div className={`flex overflow-hidden ${airy ? "gap-2.5" : "gap-[3px]"}`}>
      {columns.map((col, c) => (
        <div key={c} className={`flex min-w-0 flex-1 flex-col ${airy ? "gap-2.5" : "gap-[3px]"}`}>
          {col.map(({ item, index }) => (
            <DiscoverCard
              key={item.id}
              airy={airy}
              item={item}
              onOpen={() => open(item, index)}
              videoBadge={videoBadge}
              playing={playingId === item.id}
              onVisible={onVisible}
              onHover={setHover}
            />
          ))}
        </div>
      ))}
    </div>
  );
}

const RATIOS = [0.78, 1.05, 0.7, 0.95, 0.72, 0.88, 1.0, 0.75, 0.9];

export function DiscoverSkeleton({ airy = false }: { airy?: boolean }) {
  const gap = airy ? "gap-2.5" : "gap-[3px]";
  return (
    <div role="status" aria-busy="true" aria-label="Loading" className={`flex overflow-hidden ${gap}`}>
      {Array.from({ length: COLS }, (_, c) => (
        <div key={c} className={`flex min-w-0 flex-1 flex-col ${gap}`}>
          {Array.from({ length: 5 }, (_, i) => (
            <span
              key={i}
              aria-hidden="true"
              className={`sk-block block ${airy ? "rounded-[20px]" : ""}`}
              style={{ aspectRatio: String(RATIOS[(c * 5 + i) % RATIOS.length]) }}
            />
          ))}
        </div>
      ))}
    </div>
  );
}

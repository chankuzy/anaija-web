"use client";

import { Spinner } from "@/components/ui/spinner";

// iOS-style: a small frosted disc drops in while you pull. Ticks fill in with the pull, then it spins on release.
export function PullIndicator({ pull, refreshing }: { pull: number; refreshing: boolean }) {
  if (pull <= 0 && !refreshing) return null;
  const p = Math.min(1, pull / 64);
  const lit = Math.round(p * 12);
  return (
    <div
      className="pointer-events-none fixed inset-x-0 z-40 flex justify-center"
      style={{
        top: "calc(env(safe-area-inset-top) + 64px)",
        transform: `translateY(${pull - 40}px)`,
        opacity: Math.max(0.15, p),
        transition: refreshing ? "transform 260ms cubic-bezier(0.32,0.72,0,1), opacity 200ms ease" : "none",
      }}
    >
      <span className="material ios-float grid size-10 place-items-center rounded-full text-fg">
        {refreshing ? (
          <Spinner className="size-[20px]" />
        ) : (
          <svg viewBox="0 0 24 24" className="size-[20px]" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            {Array.from({ length: 12 }, (_, i) => (
              <line key={i} x1="12" y1="2.5" x2="12" y2="6.5" opacity={i < lit ? 0.9 : 0.18} transform={`rotate(${i * 30} 12 12)`} />
            ))}
          </svg>
        )}
      </span>
    </div>
  );
}

"use client";

import { useState, type CSSProperties, type ReactNode } from "react";
import { formatCount } from "@/lib/format";

// Bumps every time `on` changes, so the first paint never animates.
export function useFlips(on: boolean) {
  const [seen, setSeen] = useState(on);
  const [n, setN] = useState(0);
  if (on !== seen) {
    setSeen(on);
    setN(n + 1);
  }
  return n;
}

// A number that rolls up or down to its new value instead of swapping.
export function Roll({ value, render = formatCount }: { value: number; render?: (n: number) => ReactNode }) {
  const [seen, setSeen] = useState(value);
  const [n, setN] = useState(0);
  const [dir, setDir] = useState(1);
  if (value !== seen) {
    setDir(value > seen ? 1 : -1);
    setSeen(value);
    setN(n + 1);
  }
  return (
    <span key={n} className={`inline-block tabular-nums ${n > 0 ? (dir > 0 ? "ix-up" : "ix-down") : ""}`}>
      {render(value)}
    </span>

  );
}

// Plays a pop (or bounce) when `on` turns true; `burst` adds the ring of particles. Never plays on first paint.
export function Pop({ on, kind = "ix-pop", burst = false, children }: { on: boolean; kind?: string; burst?: boolean; children: ReactNode }) {
  const n = useFlips(on);
  const play = n > 0 && on;
  return (
    <span className="relative grid place-items-center">
      <span key={n} className={play ? kind : ""}>
        {children}
      </span>
      {burst && play && (
        <span key={`b${n}`} aria-hidden="true" className="pointer-events-none absolute inset-0">
          {[0, 60, 120, 180, 240, 300].map((a) => (
            <span key={a} className="ix-dot" style={{ "--a": `${a}deg` } as CSSProperties} />
          ))}
        </span>
      )}
    </span>
  );
}

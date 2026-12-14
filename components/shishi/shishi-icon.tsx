import { useId } from "react";

/** Double-flow S: two offset strokes = exchange / circulation. `mono` renders in currentColor only. */
export function ShishiIcon({ className = "size-5", mono = false }: { className?: string; mono?: boolean }) {
  const id = useId();
  const s = "M15.4 8.3c-.7-1-1.9-1.6-3.4-1.6-1.9 0-3.2 1-3.2 2.4 0 3.2 6.6 1.5 6.6 4.9 0 1.5-1.4 2.6-3.4 2.6-1.6 0-2.9-.6-3.7-1.7";
  return (
    <svg viewBox="0 0 24 24" className={`shrink-0 ${className}`} aria-hidden="true">
      {!mono && (
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#6652D8" />
            <stop offset="1" stopColor="#8A78FF" />
          </linearGradient>
        </defs>
      )}
      {!mono && <circle cx="12" cy="12" r="12" fill={`url(#${id})`} />}
      <g fill="none" strokeLinecap="round" strokeWidth="1.9" stroke={mono ? "currentColor" : "#fff"}>
        <path d={s} transform="translate(-0.9 -0.6)" opacity={mono ? 0.55 : 0.6} />
        <path d={s} transform="translate(0.9 0.6)" />
      </g>
    </svg>
  );
}

"use client";

import { useEffect, useRef, type Ref } from "react";

// Google's own button is an iframe we can't style. So we draw ours, and lay Google's real (invisible) button over it,
// stretched to the same size. The tap lands on Google's iframe; the ID-token flow is unchanged.
// Google's "large" button is 40px tall and at most 400px wide, so the overlay is scaled to fit.
const GW = 400;
const GH = 40;

const GMark = () => (
  <svg viewBox="0 0 48 48" className="size-[18px]" aria-hidden>
    <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
    <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
    <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
    <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
  </svg>
);

export function GoogleButton({ btnRef, busy, label = "Continue with Google" }: { btnRef: Ref<HTMLDivElement>; busy: boolean; label?: string }) {
  const box = useRef<HTMLDivElement>(null);
  const layer = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = box.current;
    const ly = layer.current;
    if (!el || !ly) return;
    const fit = () => {
      const r = el.getBoundingClientRect();
      ly.style.transform = `scale(${r.width / GW}, ${r.height / GH})`;
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  return (
    <div
      ref={box}
      aria-busy={busy}
      className={`group relative h-14 w-full overflow-hidden rounded-full transition-opacity duration-200 ${busy ? "pointer-events-none opacity-60" : ""}`}
    >
      {/* what people see */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 flex items-center justify-center gap-3 rounded-full bg-fg text-[16px] font-extrabold text-bg transition-transform duration-150 group-hover:brightness-95 group-active:scale-[0.97]"
        style={{ boxShadow: "0 14px 40px -14px rgba(0,0,0,0.55)" }}
      >
        <span className="grid size-8 place-items-center rounded-full bg-white shadow-[0_1px_3px_rgba(0,0,0,0.25)]">
          <GMark />
        </span>
        {busy ? "Signing you in…" : label}
      </div>
      {/* what actually receives the tap: Google's real button, invisible, scaled to cover the pill */}
      <div ref={layer} className="absolute left-0 top-0 origin-top-left opacity-[0.01]" style={{ width: GW, height: GH }}>
        <div ref={btnRef} style={{ colorScheme: "light" }} className="flex h-full w-full justify-center" />
      </div>
    </div>
  );
}

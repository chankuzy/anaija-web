"use client";

import { useEffect, useState } from "react";

export type IntroSlide = { kicker: string; title: string; body: string };

const GRADIENT = "linear-gradient(135deg, #6652D8 0%, #8A78FF 60%, #299DCE 100%)";

export function FeatureIntro({ open, onClose, slides }: { open: boolean; onClose: () => void; slides: IntroSlide[] }) {
  const [i, setI] = useState(0);

  useEffect(() => { if (open) setI(0); }, [open]);
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = prev; };
  }, [open]);

  if (!open || slides.length === 0) return null;
  const s = slides[i];
  const last = i === slides.length - 1;

  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center sm:items-center" role="dialog" aria-modal="true" aria-label={s.title}>
      <button type="button" aria-label="Close" onClick={onClose} className="absolute inset-0 bg-black/50" />
      <div className="relative w-full max-w-md overflow-hidden rounded-t-[28px] bg-bg sm:rounded-[28px]" style={{ paddingBottom: "env(safe-area-inset-bottom)" }}>
        <div className="relative grid h-44 place-items-center overflow-hidden" style={{ background: GRADIENT }}>
          <span className="absolute -left-10 -top-12 size-44 rounded-full bg-white/10" />
          <span className="absolute -bottom-16 right-[-24px] size-52 rounded-full bg-white/10" />
          <p className="relative text-[13px] font-extrabold uppercase tracking-[0.22em] text-white/90">{s.kicker}</p>
        </div>
        <div className="px-6 pb-5 pt-6">
          <h2 className="text-[22px] font-extrabold leading-tight tracking-tight text-fg">{s.title}</h2>
          <p className="mt-2 text-[15px] leading-[1.55] text-muted">{s.body}</p>
          <div className="mt-5 flex items-center justify-center gap-1.5" aria-hidden>
            {slides.map((_, n) => (
              <span key={n} className={`h-1.5 rounded-full transition-all ${n === i ? "w-5 bg-fg" : "w-1.5 bg-fg/20"}`} />
            ))}
          </div>
          <button type="button" onClick={() => (last ? onClose() : setI(i + 1))} className="mt-5 h-12 w-full rounded-full bg-fg text-[15px] font-extrabold text-bg">
            {last ? "Got it" : "Next"}
          </button>
          {!last && (
            <button type="button" onClick={onClose} className="mt-2 h-10 w-full text-secondary font-semibold text-muted">Skip</button>
          )}
        </div>
      </div>
    </div>
  );
}

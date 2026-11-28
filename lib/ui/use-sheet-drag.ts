"use client";

import { useRef, type PointerEvent as RPointerEvent } from "react";

// Drag a bottom sheet down by its header to dismiss it. Phones only; desktop sheets are centred dialogs.
export function useSheetDrag(onClose: () => void) {
  const panel = useRef<HTMLDivElement>(null);
  const st = useRef<{ y: number; t: number; dy: number } | null>(null);

  const move = (dy: number, animate: boolean) => {
    const el = panel.current;
    if (!el) return;
    el.style.transition = animate ? "transform 260ms cubic-bezier(0.32,0.72,0,1)" : "none";
    el.style.transform = dy > 0 ? `translate3d(0,${dy}px,0)` : "";
  };
  const end = () => {
    const s = st.current;
    st.current = null;
    if (!s) return;
    const v = s.dy / Math.max(1, Date.now() - s.t);
    if (s.dy > 110 || (v > 0.6 && s.dy > 30)) {
      move(panel.current?.offsetHeight ?? 600, true);
      window.setTimeout(onClose, 200);
    } else move(0, true);
  };

  const handle = {
    onPointerDown: (e: RPointerEvent<HTMLElement>) => {
      if (window.matchMedia("(min-width: 768px)").matches) return;
      e.currentTarget.setPointerCapture(e.pointerId);
      st.current = { y: e.clientY, t: Date.now(), dy: 0 };
    },
    onPointerMove: (e: RPointerEvent<HTMLElement>) => {
      const s = st.current;
      if (!s) return;
      s.dy = Math.max(0, e.clientY - s.y);
      move(s.dy, false);
    },
    onPointerUp: end,
    onPointerCancel: end,
  };
  return { panel, handle };
}

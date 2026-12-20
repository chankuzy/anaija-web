/* eslint-disable @next/next/no-img-element */
"use client";

import { useState } from "react";
import { Icon } from "@/components/ui/icon";
import type { LinkPreview } from "@/lib/content/link-preview";

const stop = (e: React.MouseEvent) => e.stopPropagation(); // opening a link must not trigger the post's own tap

// One card for every provider. YouTube gets a video frame, everything else a compact row; `hero` turns a link with an
// image into a large image-on-top card (the first link of a publication). No borders: fills only.
// Broken images and favicons disappear instead of showing a broken icon; the card still works without them.
export function LinkPreviewCard({ p, compact = false, hero = false, onRemove }: { p: LinkPreview; compact?: boolean; hero?: boolean; onRemove?: () => void }) {
  const [badImg, setBadImg] = useState(false);
  const [badIcon, setBadIcon] = useState(false);
  const img = badImg ? null : p.image;
  const restricted = p.status === "restricted";
  const title = p.title ?? (restricted ? (p.label ?? p.site ?? p.domain) : p.domain);
  const desc = restricted ? "Open to view. Access follows the file's Google sharing settings." : p.description;
  const site = p.provider === "youtube" ? "YouTube" : (p.site ?? p.domain);

  const remove = onRemove && (
    <button
      type="button"
      aria-label="Remove preview"
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        onRemove();
      }}
      className="press absolute right-2 top-2 z-10 grid size-7 place-items-center rounded-full bg-black/65 text-white backdrop-blur-md"
    >
      <svg viewBox="0 0 24 24" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden>
        <path d="M6 6l12 12M18 6L6 18" />
      </svg>
    </button>
  );

  if (p.provider === "youtube") {
    return (
      <div className="relative">
        <a href={p.url} target="_blank" rel="noopener noreferrer nofollow ugc" onClick={stop} className="press block overflow-hidden rounded-2xl bg-white/[0.05]">
          <span className="relative block aspect-video w-full bg-black/50">
            {img && <img src={img} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" draggable={false} onError={() => setBadImg(true)} className="absolute inset-0 size-full object-cover" />}
            <span className="absolute inset-0 grid place-items-center">
              <span className="grid size-14 place-items-center rounded-full bg-black/55 text-white backdrop-blur-md">
                <svg viewBox="0 0 24 24" className="ml-0.5 size-6" fill="currentColor" aria-hidden>
                  <path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.5-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5Z" />
                </svg>
              </span>
            </span>
          </span>
          <span className="block px-3.5 py-3">
            <span className="line-clamp-2 block text-[15px] font-bold leading-[1.3] text-fg">{title}</span>
            <span className="mt-1 block text-supporting font-semibold text-muted">{p.channel ? `${p.channel} · YouTube` : "YouTube"}</span>
          </span>
        </a>
        {remove}
      </div>
    );
  }

  if (hero && img) {
    return (
      <div className="relative">
        <a href={p.url} target="_blank" rel="noopener noreferrer nofollow ugc" onClick={stop} className="press block overflow-hidden rounded-2xl bg-white/[0.05]">
          <span className="block aspect-[1.91/1] w-full bg-white/[0.06]">
            <img src={img} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" draggable={false} onError={() => setBadImg(true)} className="size-full object-cover" />
          </span>
          <span className="block px-4 py-3.5">
            <span className="flex items-center gap-1.5 text-micro font-semibold uppercase tracking-[0.06em] text-muted">
              {p.favicon && !badIcon && (
                <img src={p.favicon} alt="" loading="lazy" referrerPolicy="no-referrer" draggable={false} onError={() => setBadIcon(true)} className="size-3.5 rounded-[3px]" />
              )}
              <span className="truncate">{site}</span>
            </span>
            <span className="mt-1 line-clamp-2 block text-[17px] font-bold leading-[1.3] text-fg">{title}</span>
            {desc && <span className="mt-1 line-clamp-3 block text-secondary leading-[1.4] text-muted">{desc}</span>}
          </span>
        </a>
        {remove}
      </div>
    );
  }

  const side = compact ? "size-16" : "size-[88px]";
  return (
    <div className="relative">
      <a
        href={p.url}
        target="_blank"
        rel="noopener noreferrer nofollow ugc"
        onClick={stop}
        className={`press flex items-stretch gap-3 overflow-hidden rounded-2xl bg-white/[0.05] p-2.5 ${onRemove ? "pr-11" : "pr-3.5"}`}
      >
        <span className={`relative grid ${side} shrink-0 place-items-center overflow-hidden rounded-xl bg-white/[0.06] text-muted`}>
          {img ? (
            <img src={img} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" draggable={false} onError={() => setBadImg(true)} className="size-full object-cover" />
          ) : (
            <Icon name={p.provider === "drive" ? "copy" : "earth"} filled className="size-6" />
          )}
        </span>
        <span className="min-w-0 flex-1 self-center">
          <span className="flex items-center gap-1.5 text-micro font-semibold uppercase tracking-[0.06em] text-muted">
            {p.favicon && !badIcon && (
              <img src={p.favicon} alt="" loading="lazy" referrerPolicy="no-referrer" draggable={false} onError={() => setBadIcon(true)} className="size-3.5 rounded-[3px]" />
            )}
            <span className="truncate">{site}</span>
          </span>
          <span className="mt-0.5 line-clamp-2 block text-[15px] font-bold leading-[1.3] text-fg">{title}</span>
          {!compact && desc && <span className="mt-0.5 line-clamp-2 block text-secondary leading-[1.35] text-muted">{desc}</span>}
        </span>
      </a>
      {remove}
    </div>
  );
}

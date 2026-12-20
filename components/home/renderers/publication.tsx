/* eslint-disable @next/next/no-img-element */
"use client";

import { LinkPreviewCard } from "@/components/content/previews/link-preview-card";
import { previewsOf } from "@/lib/content/link-preview";
import { isImageMedia, sortedMedia } from "@/lib/feed/content";
import { structuredOf } from "@/lib/feed/structured";
import { TapSurface } from "./tap-surface";
import type { BodyProps } from "./types";

// Feed teaser only: the full publication is read on /p/[id]. Lead visual = first image, else the first link's image.
// Old publications that were published with a banner keep rendering (the banner is just their first image).
export function PublicationBody({ post, onOpen, onLike }: BodyProps) {
  const c = structuredOf(post);
  if (!c || c.kind !== "article") return null;
  const images = sortedMedia(post).filter(isImageMedia);
  const previews = previewsOf(c);
  const lead = images[0]?.url ?? previews.find((p) => p.image)?.image ?? null;
  return (
    <TapSurface onOpen={onOpen} onLike={onLike} label="Read publication" className="block overflow-hidden rounded-image bg-surface-subtle">
      {lead && (
        <span className="relative block">
          <img src={lead} alt="" draggable={false} referrerPolicy="no-referrer" className="aspect-[16/10] w-full object-cover" />
          {images.length > 1 && (
            <span className="absolute right-3 top-3 rounded-pill bg-black/60 px-2.5 py-1 text-micro font-bold text-white backdrop-blur-md">1/{images.length}</span>
          )}
        </span>
      )}
      <span className="block px-5 pb-5 pt-4">
        <span className="block text-micro font-semibold uppercase tracking-[0.08em] text-muted">Publication · {c.read_minutes} min read</span>
        <span className="mt-1.5 block text-[22px] font-extrabold leading-[1.2] tracking-tight text-fg">{c.headline}</span>
        {c.subtitle && <span className="mt-1.5 line-clamp-2 block text-body leading-[1.45] text-muted">{c.subtitle}</span>}
        {!lead && previews[0] && (
          <span className="mt-3 block">
            <LinkPreviewCard p={previews[0]} compact />
          </span>
        )}
        <span className="mt-3.5 block text-secondary font-bold text-brand-ink">Read publication</span>
      </span>
    </TapSurface>
  );
}

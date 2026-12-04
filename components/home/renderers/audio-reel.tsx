"use client";

import { frameAspect } from "@/lib/feed/content";
import { ImageCarousel, slidesOf } from "./image-carousel";
import type { BodyProps } from "./types";

// An image reel (images + playable audio). In Home it is a silent, sliding gallery; the sound name is shown
// in the post header, so there is no overlay badge on the image. Tapping opens the Immersive reels surface,
// where the audio plays.
export function AudioReelBody({ post, index, active, paused, onOpen, onLike }: BodyProps) {
  const interval = post.slideshow?.enabled ? Math.max(1800, post.slideshow.interval_ms || 3600) : 3600;
  return (
    <ImageCarousel
      slides={slidesOf(post)}
      aspect={frameAspect("gallery", post)}
      index={index}
      active={active}
      paused={paused}
      intervalMs={interval}
      onOpen={onOpen}
      onLike={onLike}
      label="Open reel"
    />
  );
}

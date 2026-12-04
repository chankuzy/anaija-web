"use client";

import { useEffect, useRef } from "react";
import { usePlayback } from "@/components/feed/playback-context";
import { Icon } from "@/components/ui/icon";
import { frameAspect } from "@/lib/feed/content";
import { setHomeMuted, useHomeMuted } from "@/lib/feed/home-sound";
import { ImageCarousel, slidesOf } from "./image-carousel";
import type { BodyProps } from "./types";

const notAllowed = (e: unknown) => (e as DOMException | undefined)?.name === "NotAllowedError";

// An image post with a sound. In Home the images slide by themselves and, while this post is the one being watched,
// its sound plays (looped inside the window the author picked). Mute is the same Home-wide switch the reels use:
// Home starts muted, and once the viewer unmutes it stays unmuted for the session. The <audio> element only exists
// for the active post, so nothing downloads for posts that are off screen. Sheets, panels and lost focus pause it.
export function AudioReelBody({ post, index, active, paused, onOpen, onLike }: BodyProps) {
  const interval = post.slideshow?.enabled ? Math.max(1800, post.slideshow.interval_ms || 3600) : 3600;
  const audio = post.audio?.enabled && post.audio.url ? post.audio : null;
  const { focused } = usePlayback();
  const muted = useHomeMuted();
  const ref = useRef<HTMLAudioElement>(null);
  const mounted = !!audio && active;
  const play = mounted && !paused && focused;
  const start = (audio?.start_ms ?? 0) / 1000;
  const windowMs = audio?.playback_duration_ms ?? audio?.duration_ms ?? 0;
  const end = windowMs > 0 ? start + windowMs / 1000 : null;

  useEffect(() => {
    const el = ref.current;
    if (el) el.muted = muted;
  }, [muted, mounted]);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (!play) {
      el.pause();
      return;
    }
    const seek = () => {
      try {
        if (el.currentTime < start || (end !== null && el.currentTime >= end)) el.currentTime = start;
      } catch {
        /* metadata not ready */
      }
    };
    if (el.readyState >= 1) seek();
    else el.addEventListener("loadedmetadata", seek, { once: true });
    const p = el.play();
    if (p)
      p.catch((e: unknown) => {
        // Only an autoplay-policy rejection means "stay silent"; an AbortError from our own pause is not one.
        if (!notAllowed(e) || el.muted) return;
        el.muted = true;
        setHomeMuted(true);
        el.play().catch(() => {});
      });
    const onTime = () => {
      if (end !== null && el.currentTime >= end) el.currentTime = start;
    };
    el.addEventListener("timeupdate", onTime);
    return () => {
      el.removeEventListener("timeupdate", onTime);
      el.removeEventListener("loadedmetadata", seek);
      el.pause();
    };
  }, [play, mounted, start, end]);

  // Real unmount: abort the download (isConnected is still true during strict-mode re-runs).
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    return () => {
      el.pause();
      if (!el.isConnected) {
        el.removeAttribute("src");
        el.load();
      }
    };
  }, [mounted]);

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
    >
      {audio && (
        <>
          {mounted && <audio ref={ref} src={audio.url ?? undefined} preload="auto" loop muted />}
          <button
            type="button"
            aria-label={muted ? "Unmute" : "Mute"}
            aria-pressed={!muted}
            onClick={() => setHomeMuted(!muted)}
            className="hit-area absolute bottom-3 right-3 grid size-9 place-items-center rounded-full bg-black/55 text-white transition-transform active:scale-90 motion-reduce:active:scale-100"
          >
            <Icon name={muted ? "volumeOff" : "volumeOn"} className="size-[18px]" />
          </button>
        </>
      )}
    </ImageCarousel>
  );
}

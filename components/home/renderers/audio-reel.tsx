"use client";

import { useEffect, useRef, useState } from "react";
import { usePlayback } from "@/components/feed/playback-context";
import { Icon } from "@/components/ui/icon";
import { frameAspect } from "@/lib/feed/content";
import { acquireWarm, releaseWarm } from "@/lib/feed/audio-preload";
import { setHomeMuted, useHomeMuted } from "@/lib/feed/home-sound";
import { useNetProfile } from "@/lib/feed/net";
import { ImageCarousel, slidesOf } from "./image-carousel";
import type { BodyProps } from "./types";

const notAllowed = (e: unknown) => (e as DOMException | undefined)?.name === "NotAllowedError";

// How far ahead of the viewport a post's sound starts buffering (both directions, so scrolling back is instant too).
const WARM_MARGIN = "150% 0px";

// An image post with a sound. In Home the images slide by themselves and, while this post is the one being watched,
// its sound plays (looped inside the window the author picked). Mute is the same Home-wide switch the reels use.
// Preloading: once the post is within about a screen and a half of the viewport, its <audio> mounts and buffers from
// the author's start point (limited to a few at once, never on data-saver), so by the time the post becomes active the
// sound is ready and playback is instant. Posts further away download nothing.
export function AudioReelBody({ post, index, active, paused, onOpen, onLike }: BodyProps) {
  const interval = post.slideshow?.enabled ? Math.max(1800, post.slideshow.interval_ms || 3600) : 3600;
  const audio = post.audio?.enabled && post.audio.url ? post.audio : null;
  const { focused } = usePlayback();
  const muted = useHomeMuted();
  const profile = useNetProfile();
  const ref = useRef<HTMLAudioElement>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  const id = post.id;
  const hasAudio = !!audio;
  const warm = near && profile !== "lite";
  const mounted = hasAudio && (active || warm);
  const play = hasAudio && active && !paused && focused;
  const start = (audio?.start_ms ?? 0) / 1000;
  const windowMs = audio?.playback_duration_ms ?? audio?.duration_ms ?? 0;
  const end = windowMs > 0 ? start + windowMs / 1000 : null;

  // Is the post near the viewport? Takes a warm slot while it is, gives it back when it leaves.
  useEffect(() => {
    const el = wrap.current;
    if (!el || !hasAudio) return;
    const io = new IntersectionObserver(
      (es) => {
        const e = es[es.length - 1];
        if (!e) return;
        if (e.isIntersecting) setNear(acquireWarm(id));
        else {
          releaseWarm(id);
          setNear(false);
        }
      },
      { rootMargin: WARM_MARGIN },
    );
    io.observe(el);
    return () => {
      io.disconnect();
      releaseWarm(id);
    };
  }, [id, hasAudio]);

  useEffect(() => {
    const el = ref.current;
    if (el) el.muted = muted;
  }, [muted, mounted]);

  // Buffer from the start point, so the first bytes fetched are the ones that will play first.
  useEffect(() => {
    const el = ref.current;
    if (!el || !mounted) return;
    const seek = () => {
      try {
        if (el.currentTime < start) el.currentTime = start;
      } catch {
        /* metadata not ready */
      }
    };
    if (el.readyState >= 1) seek();
    else el.addEventListener("loadedmetadata", seek, { once: true });
    return () => el.removeEventListener("loadedmetadata", seek);
  }, [mounted, start]);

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
    <div ref={wrap}>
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
    </div>
  );
}

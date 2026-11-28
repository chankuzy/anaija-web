/* eslint-disable @next/next/no-img-element */
"use client";

import Link from "next/link";
import { useState } from "react";
import { Avatar } from "@/components/ui/avatar";
import { Icon } from "@/components/ui/icon";
import { MULTI_MIN } from "@/components/ui/multi-badge";
import type { SharedPost } from "@/lib/api/messaging";

// Overlays on top of the media are pinned to white: they sit on photos, so theme colours (text-fg) could vanish.
const GLYPH_SHADOW = "drop-shadow-[0_1px_4px_rgba(0,0,0,0.7)]";
const DEFAULT_CORNERS = "rounded-[20px]";

// Previous sizes were 151x235 (video) and 184x230 (image); now 10% wider and 20% taller.
const VIDEO_SIZE = "w-[166px] h-[282px]";
const IMAGE_SIZE = "w-[202px] h-[276px]";

function clock(sec: number) {
  const s = Math.max(0, Math.round(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

function Unavailable({ corners }: { corners: string }) {
  return (
    <div className={`flex w-[202px] max-w-full flex-col items-center gap-2 bg-card px-4 py-6 text-center ${corners}`}>
      <Icon name="eyeClosed" className="size-5 text-fg/60" />
      <p className="text-secondary font-semibold text-fg">Post unavailable</p>
      <p className="text-supporting text-muted">It may have been deleted or made private.</p>
    </div>
  );
}

function Card({ post, corners }: { post: SharedPost; corners: string }) {
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);

  const href = post.type === "listing" ? `/l/${post.id}` : `/p/${post.id}`;
  const video = post.is_video;
  const multi = !video && post.image_count >= MULTI_MIN;
  const showImage = !!post.image && !failed;

  return (
    <div
      className={`group/card relative flex ${video ? VIDEO_SIZE : IMAGE_SIZE} max-w-full flex-col overflow-hidden bg-card shadow-[0_8px_22px_rgba(0,0,0,0.18)] transition-shadow duration-300 hover:shadow-[0_18px_44px_rgba(0,0,0,0.65)] ${corners}`}
    >
      {/* Header: avatar + username */}
      {post.author && (
        <Link
          href={`/u/${post.author}`}
          className="flex shrink-0 items-center gap-2 px-2.5 py-2 transition-opacity hover:opacity-80"
        >
          <Avatar url={post.author_avatar} name={post.author_name ?? post.author} size={26} />
          <span className="min-w-0 truncate text-[12.5px] font-bold leading-none text-fg">{post.author}</span>
          {post.author_verified && <Icon name="verifiedCheck" filled className="size-3.5 shrink-0 text-sky-400" />}
        </Link>
      )}

      {/* Media */}
      <div className="relative min-h-0 flex-1 overflow-hidden bg-card-elevated">
        {showImage ? (
          <>
            {!loaded && <span aria-hidden="true" className="sk-block absolute inset-0" />}
            <img
              ref={(el) => {
                if (el?.complete && el.naturalWidth > 0) setLoaded(true);
              }}
              src={post.image ?? undefined}
              alt=""
              loading="lazy"
              decoding="async"
              draggable={false}
              onLoad={() => setLoaded(true)}
              onError={() => setFailed(true)}
              className={`absolute inset-0 size-full object-cover transition-[opacity,transform] duration-500 ease-out group-hover/card:scale-[1.03] ${
                loaded ? "opacity-100" : "opacity-0"
              }`}
            />
          </>
        ) : (
          <div
            className="absolute inset-0 grid place-items-center"
            style={{ background: "linear-gradient(160deg,#1d1d24 0%,#0b0b0f 100%)" }}
          >
            <Icon name={video ? "videocamera" : "gallery"} className="size-[30px] text-white/25" />
          </div>
        )}

        {/* Tap target for the media */}
        <Link
          href={href}
          aria-label={post.caption ? `Open post: ${post.caption}` : "Open post"}
          className="absolute inset-0 z-[1] outline-offset-[-3px] focus-visible:outline-2 focus-visible:outline-white"
        />

        {/* Top-right: clapperboard for video/reels, copy only for multi-image posts */}
        {(video || multi) && (
          <span className="pointer-events-none absolute right-2.5 top-2.5 z-[3] text-white">
            <Icon name={video ? "clapperboard" : "copy"} filled className={`${video ? "size-[16px]" : "size-[18px]"} ${GLYPH_SHADOW}`} />
          </span>
        )}

        {/* Top-left: price on listings */}
        {post.price && (
          <span className="pointer-events-none absolute left-2.5 top-2.5 z-[3] rounded-full bg-brand px-2 py-[2px] text-[10.5px] font-extrabold text-brand-fg">
            ₦{post.price}
          </span>
        )}

        {/* Centre: play for video/reels */}
        {video && (
          <span className="pointer-events-none absolute inset-0 z-[3] grid place-items-center text-white">
            <Icon
              name="play"
              filled
              className={`size-9 transition-transform duration-200 group-hover/card:scale-110 ${GLYPH_SHADOW}`}
            />
          </span>
        )}

        {/* Bottom-right: duration */}
        {video && post.duration !== null && (
          <span className="text-shadow pointer-events-none absolute bottom-2 right-2 z-[3] text-[9px] font-bold leading-none tabular-nums text-white">
            {clock(post.duration)}
          </span>
        )}
      </div>

      {/* Footer: bold username + caption */}
      {post.caption && (
        <Link
          href={href}
          className="line-clamp-2 shrink-0 px-2.5 py-2 text-[11px] leading-snug text-fg/90"
        >
          {post.author && <span className="font-bold text-fg">{post.author} </span>}
          {post.caption}
        </Link>
      )}
    </div>
  );
}

// `corners` comes from the chat bubble grouping (lone = fully round, stacked = sharp inner edge); other callers get round.
export function SharedPostCard({ post, corners = DEFAULT_CORNERS }: { post: SharedPost; corners?: string }) {
  return post.unavailable ? <Unavailable corners={corners} /> : <Card post={post} corners={corners} />;
}

"use client";

import { useState, type ReactNode } from "react";
import { Icon } from "@/components/ui/icon";
import { formatCount } from "@/lib/format";
import type { Post } from "@/lib/api/feed-types";
import { usePlayback } from "./playback-context";

// Flip counter: bumps every time `on` changes, so the first paint never animates.
function useFlips(on: boolean) {
  const [seen, setSeen] = useState(on);
  const [n, setN] = useState(0);
  if (on !== seen) {
    setSeen(on);
    setN(n + 1);
  }
  return n;
}

// Counts roll up or down to the new value instead of just swapping.
function Roll({ value }: { value: number }) {
  const [seen, setSeen] = useState(value);
  const [n, setN] = useState(0);
  const [dir, setDir] = useState(1);
  if (value !== seen) {
    setDir(value > seen ? 1 : -1);
    setSeen(value);
    setN(n + 1);
  }
  return (
    <span key={n} className={`inline-block tabular-nums ${n > 0 ? (dir > 0 ? "ix-up" : "ix-down") : ""}`}>
      {formatCount(value)}
    </span>
  );
}
const count = (n: number) => (formatCount(n) ? <Roll value={n} /> : undefined);

function Pop({ on, kind = "ix-pop", burst = false, children }: { on: boolean; kind?: string; burst?: boolean; children: ReactNode }) {
  const n = useFlips(on);
  const play = n > 0 && on;
  return (
    <span className="relative grid place-items-center">
      <span key={n} className={play ? kind : ""}>
        {children}
      </span>
      {burst && play && (
        <span key={`b${n}`} aria-hidden="true" className="pointer-events-none absolute inset-0">
          {[0, 60, 120, 180, 240, 300].map((a) => (
            <span key={a} className="ix-dot" style={{ "--a": `${a}deg` } as React.CSSProperties} />
          ))}
        </span>
      )}
    </span>
  );
}

function RailButton({
  aria,
  label,
  onClick,
  pressed,
  side,
  children,
}: {
  aria: string;
  label?: ReactNode;
  onClick: () => void;
  pressed?: boolean;
  side?: boolean;
  children: ReactNode;
}) {
  if (side) {
    return (
      <button
        type="button"
        aria-label={aria}
        aria-pressed={pressed}
        onClick={onClick}
        className="flex flex-col items-center gap-1 text-white transition-transform duration-150 active:scale-[0.82]"
      >
        <span className="grid size-12 place-items-center rounded-full bg-surface-interactive transition-colors hover:bg-surface-elevated">
          {children}
        </span>
        {label ? <span className="text-supporting font-semibold text-white/80">{label}</span> : null}
      </button>
    );
  }
  return (
    <button
      type="button"
      aria-label={aria}
      aria-pressed={pressed}
      onClick={onClick}
      className="flex flex-col items-center gap-[3px] text-white transition-transform duration-150 active:scale-[0.82]"
    >
      <span className="icon-shadow">{children}</span>
      {label ? <span className="text-shadow text-supporting font-bold">{label}</span> : null}
    </button>
  );
}

// Order: mute, like, comment, bookmark, share, options (repost lives in the share sheet).
// side = desktop variant: round dark buttons that sit outside the card, TikTok-web style.
export function ActionRail({
  post,
  hasMute,
  side = false,
  onLike,
  onComment,
  onBookmark,
  onShare,
  onOptions,
}: {
  post: Post;
  hasMute: boolean;
  side?: boolean;
  onLike: () => void;
  onComment: () => void;
  onBookmark: () => void;
  onShare: () => void;
  onOptions: () => void;
}) {
  const { muted, toggleMute } = usePlayback();
  const big = side ? "size-7" : "size-[34px]";
  return (
    <div className={`flex flex-col items-center ${side ? "gap-3" : "gap-3.5"}`}>
      {hasMute &&
        (side ? (
          <button
            type="button"
            aria-label={muted ? "Unmute" : "Mute"}
            onClick={toggleMute}
            className="mb-1 grid size-12 place-items-center rounded-full bg-surface-interactive text-white transition-colors hover:bg-surface-elevated"
          >
            <Icon name={muted ? "volumeOff" : "volumeOn"} className="size-6" />
          </button>
        ) : (
          <button
            type="button"
            aria-label={muted ? "Unmute" : "Mute"}
            onClick={toggleMute}
            className="mb-1 grid size-[38px] place-items-center rounded-full bg-black/45 text-white"
          >
            <Icon name={muted ? "volumeOff" : "volumeOn"} className="size-[19px]" />
          </button>
        ))}
      <RailButton aria="Like" side={side} pressed={post.is_liked} label={count(post.likes_count)} onClick={onLike}>
        <Pop on={post.is_liked} burst>
          <Icon name="heart" filled className={`${big} transition-colors duration-200 ${post.is_liked ? "text-like" : "text-white"}`} />
        </Pop>
      </RailButton>
      <RailButton aria="Comments" side={side} label={count(post.comments_count)} onClick={onComment}>
        <Icon name="comment" filled className={big} />
      </RailButton>
      <RailButton
        aria="Bookmark"
        side={side}
        pressed={post.is_bookmarked}
        label={count(post.bookmarks_count)}
        onClick={onBookmark}
      >
        <Pop on={post.is_bookmarked} kind="ix-bounce">
          <Icon name="bookmark" filled tone={post.is_bookmarked ? "amber" : "none"} className={`${big} text-white`} />
        </Pop>
      </RailButton>
      <RailButton aria="Share" side={side} label={count(post.shares_count)} onClick={onShare}>
        <Icon name="share" filled className={big} />
      </RailButton>
      <RailButton aria="More options" side={side} onClick={onOptions}>
        <Icon name="dots" filled className={side ? "size-7" : "size-[30px]"} />
      </RailButton>
    </div>
  );
}

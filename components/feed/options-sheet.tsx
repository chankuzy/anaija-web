"use client";

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { Icon, type IconName } from "@/components/ui/icon";
import { downloadOriginal } from "@/lib/documents/download";
import { formatCount } from "@/lib/format";
import type { Post } from "@/lib/api/feed-types";
import { structuredOf } from "@/lib/feed/structured";

/** Extra rows a host surface (a community, say) can add to the post menu. */
export interface SheetAction {
  icon: IconName;
  label: string;
  onClick: () => void;
  destructive?: boolean;
}

const DownloadGlyph = (
  <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="M12 4v11m0 0-4-4m4 4 4-4M5 19h14" />
  </svg>
);

function Tile({
  icon,
  glyph,
  label,
  onClick,
  href,
  destructive,
  disabled,
}: {
  icon?: IconName;
  glyph?: ReactNode;
  label: string;
  onClick?: () => void;
  href?: string;
  destructive?: boolean;
  disabled?: boolean;
}) {
  const cls = `press flex w-full items-center gap-3.5 rounded-2xl px-4 py-3.5 text-left text-[16px] font-normal tracking-[-0.011em] transition-colors hover:bg-fg/[0.05] disabled:opacity-50 ${
    destructive ? "text-danger" : "text-fg"
  }`;
  const inner = (
    <>
      {glyph ?? (icon ? <Icon name={icon} row className="size-5" /> : null)}
      {label}
    </>
  );
  return href ? (
    <Link href={href} className={cls}>
      {inner}
    </Link>
  ) : (
    <button type="button" onClick={onClick} disabled={disabled} className={cls}>
      {inner}
    </button>
  );
}

function Insights({ post }: { post: Post }) {
  const stats: [string, number][] = [
    ["Views", post.views_count],
    ["Likes", post.likes_count],
    ["Comments", post.comments_count],
    ["Saves", post.bookmarks_count],
    ["Shares", post.shares_count],
  ];
  return (
    <div className="mx-2 mb-2 mt-1 flex justify-evenly rounded-2xl bg-surface-interactive py-3">
      {stats.map(([label, n]) => (
        <div key={label} className="flex flex-col items-center">
          <span className="text-sm font-bold text-fg">{formatCount(n)}</span>
          <span className="text-micro text-muted">{label}</span>
        </div>
      ))}
    </div>
  );
}

export function OptionsSheet({
  post,
  isOwn,
  following,
  extra = [],
  onClose,
  onFollow,
  onNotInterested,
  onDelete,
}: {
  post: Post;
  isOwn: boolean;
  following: boolean;
  extra?: SheetAction[];
  onClose: () => void;
  onFollow: () => Promise<unknown>;
  onNotInterested: () => void;
  onDelete: () => Promise<unknown>;
}) {
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const username = post.author?.username ?? "";
  const isListing = post.type === "listing" || !!post.listing;

  const structured = structuredOf(post);
  const docUrl = structured?.kind === "document" ? post.media?.find((m) => (m.type ?? "").toLowerCase() === "document")?.url : null;
  const docName = structured?.kind === "document" ? structured.file.name || "document" : "document";

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  async function run(fn: () => Promise<unknown>) {
    setBusy(true);
    try {
      await fn();
    } finally {
      onClose();
    }
  }

  const download = docUrl ? <Tile glyph={DownloadGlyph} label={busy ? "Downloading…" : "Download original"} disabled={busy} onClick={() => void run(() => downloadOriginal(docUrl, docName))} /> : null;
  const extras = extra.map((x) => (
    <Tile key={x.label} icon={x.icon} label={x.label} destructive={x.destructive} onClick={() => { onClose(); x.onClick(); }} />
  ));

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center md:items-center" role="dialog" aria-modal="true">
      <button type="button" aria-label="Close" onClick={onClose} className="sv-overlay absolute inset-0 cursor-default bg-black/60" />
      <div
        className="sheet-up relative max-h-[85dvh] w-full max-w-[480px] overflow-y-auto rounded-t-[28px] bg-[var(--sheet-bg)] px-2 pt-2.5 shadow-[var(--sh-float)] md:rounded-[28px]"
        style={{ paddingBottom: "calc(12px + env(safe-area-inset-bottom))" }}
      >
        <span className="mx-auto mb-2 block h-1 w-10 rounded-full bg-fg/20" />
        {confirming ? (
          <div className="p-4">
            <p className="text-base font-bold text-fg">Delete this {isListing ? "listing" : "post"}?</p>
            <p className="mt-1 text-sm text-muted">This can&apos;t be undone.</p>
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" onClick={() => setConfirming(false)} className="h-10 rounded-full px-4 text-sm font-semibold text-fg hover:bg-fg/8">
                Cancel
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void run(onDelete)}
                className="h-10 rounded-full px-4 text-sm font-semibold text-danger hover:bg-fg/8 disabled:opacity-50"
              >
                {busy ? "Deleting…" : "Delete"}
              </button>
            </div>
          </div>
        ) : isOwn ? (
          <>
            <Insights post={post} />
            {download}
            {isListing && <Tile icon="bag" label="View listing" href={`/l/${post.id}`} />}
            <Tile icon="star" label="Promote with Shishi" href={`/promote/${post.id}`} />
            {extras}
            <Tile icon="trash" label={isListing ? "Delete listing" : "Delete post"} destructive onClick={() => setConfirming(true)} />
          </>
        ) : (
          <>
            {download}
            {isListing && <Tile icon="bag" label="View product" href={`/l/${post.id}`} />}
            {username && (
              <Tile
                icon={following ? "check" : "plus"}
                label={following ? `Unfollow @${username}` : `Follow @${username}`}
                disabled={busy}
                onClick={() => void run(onFollow)}
              />
            )}
            {extras}
            <Tile icon="close" label="Not interested" onClick={onNotInterested} />
          </>
        )}
      </div>
    </div>
  );
}

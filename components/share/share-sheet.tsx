"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useMessages } from "@/components/messaging/messages-context";
import { Avatar } from "@/components/ui/avatar";
import { Icon, type IconName } from "@/components/ui/icon";
import { ApiError } from "@/lib/api/client";
import type { Post } from "@/lib/api/feed-types";
import { asUtc, isPending } from "@/lib/api/messaging";
import { shareApi, type ShareTarget } from "@/lib/api/share";
import { socialApi } from "@/lib/api/social";
import { useAuth } from "@/lib/auth/auth-context";
import { usePaged, type Page } from "@/lib/paged/use-paged";
import { copyLink as copyPostLink, nativeShare, openWhatsapp } from "@/lib/share/external";
import { WhatsappGlyph } from "@/components/share/whatsapp-glyph";
import { Spinner } from "@/components/ui/spinner";
import { useSheetDrag } from "@/lib/ui/use-sheet-drag";
import { addPostToStory, sendToUser, useSentTo } from "@/lib/share/send";

// Round tonal action with a label underneath. Default is a flex-1 cell (guest sheet); the tray passes a fixed width.
export function Quick({
  icon,
  glyph,
  label,
  busy,
  active,
  className = "flex-1",
  onClick,
}: {
  icon?: IconName;
  glyph?: React.ReactNode;
  label: string;
  busy?: boolean;
  active?: boolean;
  className?: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      disabled={busy}
      onClick={onClick}
      aria-busy={busy}
      className={`flex flex-col items-center gap-2 text-fg transition-transform duration-150 active:scale-90 ${className}`}
    >
      <span className="grid size-14 place-items-center rounded-full bg-surface-interactive transition-colors hover:bg-surface-elevated">
        {busy ? <Spinner /> : (glyph ?? (icon && <Icon name={icon} row={!active} className={`size-[22px] ${active ? "text-brand" : ""}`} />))}
      </span>
      <span className="text-supporting font-semibold text-fg/85">{label}</span>
    </button>
  );
}

const TRAY_ITEM = "w-[76px] shrink-0 snap-start";

function Person({ t, selected, sent, onToggle }: { t: ShareTarget; selected: boolean; sent: boolean; onToggle: () => void }) {
  const name = t.name || t.username;
  return (
    <button
      type="button"
      disabled={sent}
      onClick={onToggle}
      aria-pressed={selected}
      className={`${TRAY_ITEM} flex flex-col items-center gap-1.5 transition-transform active:scale-95 ${sent ? "opacity-60" : ""}`}
    >
      <span className="relative">
        <span
          className={`block rounded-full p-[3px] transition-all duration-200 ${selected ? "scale-[0.94] bg-brand" : "bg-transparent"}`}
        >
          <Avatar url={t.avatar} name={name} size={58} className={selected ? "ring-2 ring-bg" : ""} />
        </span>
        <span
          className={`absolute -bottom-0.5 -right-0.5 grid size-[22px] place-items-center rounded-full bg-brand text-brand-fg ring-2 ring-bg transition-all duration-200 ${
            selected || sent ? "scale-100 opacity-100" : "scale-50 opacity-0"
          }`}
        >
          <Icon name="check" weight="strong" className="size-3" />
        </span>
      </span>
      <span className={`w-full truncate text-center text-supporting ${selected ? "font-bold text-fg" : "font-medium text-fg/75"}`}>
        {sent ? "Sent" : name}
      </span>
    </button>
  );
}

function SearchCircle({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} aria-label="Search people" className={`${TRAY_ITEM} flex flex-col items-center gap-1.5 transition-transform active:scale-95`}>
      <span className="grid size-16 place-items-center rounded-full bg-surface-interactive">
        <Icon name="search" className="size-6 text-fg" />
      </span>
      <span className="text-supporting font-medium text-fg/75">Search</span>
    </button>
  );
}

function SkeletonTray() {
  return (
    <>
      {Array.from({ length: 6 }, (_, i) => (
        <span key={i} className={`${TRAY_ITEM} flex flex-col items-center gap-2`} aria-hidden="true">
          <span className="sk-block size-16 rounded-full" />
          <span className="sk-block h-2.5 w-12 rounded" />
        </span>
      ))}
    </>
  );
}

export function ShareSheet({
  post,
  onShared,
  onReposted,
  onClose,
  flash,
}: {
  post: Post;
  onShared?: (delta: number, serverCount?: number) => void;
  onReposted?: (p: Partial<Post>) => void;
  onClose: () => void;
  flash: (text: string) => void;
}) {
  const { user } = useAuth();
  const { conversations, reloadStories } = useMessages();
  const sentTo = useSentTo(post.id);
  const [query, setQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [selected, setSelected] = useState<ReadonlySet<number>>(new Set());
  const [storyBusy, setStoryBusy] = useState(false);
  const [reposted, setReposted] = useState(post.is_reposted);
  const [repostBusy, setRepostBusy] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const searchInput = useRef<HTMLInputElement>(null);

  const username = user?.username ?? null;
  const { panel, handle } = useSheetDrag(onClose);
  const isOwn = !!user && user.id === post.author?.id;
  // The author's setting (or this post's own switch) decides this; null follows the account default (allowed).
  const canStory = post.type !== "story" && (isOwn || post.allow_story_sharing !== false);

  // Focus lands inside the sheet so typing / arrow keys never reach the feed behind it.
  useEffect(() => {
    root.current?.focus({ preventScroll: true });
  }, []);

  useEffect(() => {
    if (searchOpen) searchInput.current?.focus();
  }, [searchOpen]);

  // Page-level scroll hijackers (feed paging) must not see gestures made inside the sheet.
  useEffect(() => {
    const isolate = (e: Event) => {
      if ((e.target as Element | null)?.closest?.("[data-share-sheet]")) e.stopPropagation();
    };
    const opts = { capture: true, passive: true } as const;
    window.addEventListener("wheel", isolate, opts);
    window.addEventListener("touchmove", isolate, opts);
    return () => {
      window.removeEventListener("wheel", isolate, opts);
      window.removeEventListener("touchmove", isolate, opts);
    };
  }, []);

  const load = useCallback(
    async (cursor: number | null, signal?: AbortSignal): Promise<Page<ShareTarget, number>> => {
      const page = cursor ?? 1;
      const r = await shareApi.following(username as string, page, signal);
      return { items: r.items, cursor: r.hasMore ? page + 1 : null, hasMore: r.hasMore };
    },
    [username],
  );
  const { data, loading, loadMore, reload } = usePaged<ShareTarget, number>({
    id: `share-following:${username ?? ""}`,
    enabled: !!username,
    load,
    staleMs: 120_000,
  });

  // People you've actually talked to, most recent conversation first; then everyone you follow (deduplicated).
  const all = useMemo(() => {
    const ts = (c: { last_message_at?: string | null }) => Date.parse(asUtc(c.last_message_at ?? "1970-01-01T00:00:00Z"));
    const recent: ShareTarget[] = [...(conversations ?? [])]
      .filter((c) => !isPending(c))
      .sort((a, b) => ts(b) - ts(a))
      .flatMap((c) =>
        c.other_user
          ? [{ id: c.other_user.id, name: c.other_user.name, username: c.other_user.username, avatar: c.other_user.avatar, conversationId: c.id }]
          : [],
      );
    const seen = new Set<number>();
    const out: ShareTarget[] = [];
    for (const t of [...recent, ...(data?.items ?? [])]) {
      if (seen.has(t.id)) continue;
      seen.add(t.id);
      out.push(t);
    }
    return out;
  }, [conversations, data]);

  const q = query.trim().toLowerCase();
  const people = useMemo(
    () => (q ? all.filter((t) => t.name.toLowerCase().includes(q) || t.username.toLowerCase().includes(q)) : all),
    [all, q],
  );

  // Searching should find people beyond the pages loaded so far.
  const hasMore = data?.hasMore ?? false;
  const loadingMore = data?.loadingMore ?? false;
  const searching = q.length > 0;
  useEffect(() => {
    if (searching && people.length < 8 && hasMore && !loadingMore) loadMore();
  }, [searching, people.length, hasMore, loadingMore, loadMore]);

  const onTrayScroll = (e: React.UIEvent<HTMLDivElement>) => {
    const el = e.currentTarget;
    if (el.scrollWidth - el.scrollLeft - el.clientWidth < 320) loadMore();
  };
  const onGridScroll = (e: React.UIEvent<HTMLDivElement>) => {
    const el = e.currentTarget;
    if (el.scrollHeight - el.scrollTop - el.clientHeight < 320) loadMore();
  };

  const toggle = (id: number) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const closeSearch = () => {
    setSearchOpen(false);
    setQuery("");
  };

  const sendSelected = () => {
    const targets = all.filter((t) => selected.has(t.id) && !sentTo.has(t.id));
    if (targets.length === 0) return;
    for (const t of targets) {
      sendToUser(post.id, t.id, t.conversationId, { name: t.name || t.username, onShared, onError: flash });
    }
    setSelected(new Set());
    flash(targets.length === 1 ? `Sent to ${targets[0].name || targets[0].username}` : `Sent to ${targets.length} people`);
  };

  const canRepost = post.type === "post" && !!onReposted;
  const toRepost = async () => {
    if (repostBusy) return;
    setRepostBusy(true);
    const want = !reposted;
    try {
      let r = await socialApi.toggleRepost(post.id);
      // The server toggles: if our view was stale it landed on the opposite, so flip back once.
      if ((r.reposted ?? want) !== want) r = await socialApi.toggleRepost(post.id);
      const done = r.reposted ?? want;
      setReposted(done);
      onReposted?.({
        is_reposted: done,
        reposts_count: typeof r.reposts_count === "number" ? r.reposts_count : Math.max(0, post.reposts_count + (done ? 1 : -1)),
      });
      flash(done ? "Reposted" : "Repost removed");
    } catch (e) {
      flash(e instanceof ApiError ? e.message : "Couldn't repost");
    } finally {
      setRepostBusy(false);
    }
  };

  const copyLink = async () => {
    flash((await copyPostLink(post)) ? "Link copied" : "Couldn't copy the link");
  };

  // A dismissed OS sheet is not a share and shows nothing. No OS sheet (most desktops) falls back to copying.
  const more = async () => {
    const r = await nativeShare(post);
    if (r === "failed") flash("Couldn't open sharing");
    else if (r === "unsupported") await copyLink();
  };

  const whatsapp = () => {
    openWhatsapp(post);
  };

  const toStory = async () => {
    if (storyBusy) return;
    setStoryBusy(true);
    try {
      const r = await addPostToStory(post.id);
      if (r === "busy") {
        setStoryBusy(false);
        return;
      }
      reloadStories();
      flash(r === "duplicate" ? "Already in your story" : "Added to your story");
      onClose();
    } catch (e) {
      setStoryBusy(false);
      flash(e instanceof ApiError ? e.message : "Couldn't add to your story");
    }
  };

  const firstLoad = loading && all.length === 0;
  const failed = !!data?.error && all.length === 0;
  const count = selected.size;

  const person = (t: ShareTarget) => (
    <Person key={t.id} t={t} selected={selected.has(t.id)} sent={sentTo.has(t.id)} onToggle={() => toggle(t.id)} />
  );

  return (
    <div
      ref={root}
      tabIndex={-1}
      data-share-sheet
      role="dialog"
      aria-modal="true"
      aria-label="Share"
      onKeyDown={(e) => {
        if (e.key === "Escape") onClose();
        e.stopPropagation();
      }}
      className="fixed inset-0 z-50 flex items-end justify-center outline-none md:items-center"
    >
      <button type="button" aria-label="Close" onClick={onClose} className="sv-overlay absolute inset-0 cursor-default bg-black/50" />
      <div
        ref={panel}
        className="glass sheet-up relative flex max-h-[86dvh] w-full max-w-md flex-col overflow-hidden rounded-t-sheet md:rounded-sheet"
        style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
      >
        <div {...handle} className="relative flex h-12 shrink-0 touch-none items-center justify-center">
          <span className="absolute top-2 h-1 w-9 rounded-full bg-fg/20 md:hidden" />
          <h2 className="mt-1.5 text-[16px] font-bold tracking-tight text-fg md:mt-0">Share</h2>
          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            className="absolute right-2 hidden size-9 place-items-center rounded-full text-fg hover:bg-fg/8 md:grid"
          >
            <Icon name="close" weight="regular" className="size-5" />
          </button>
        </div>

        {/* Row 1: people you talk to. Search opens from the first circle. */}
        <section className="shrink-0 pt-2">
          {searchOpen && (
            <div className="px-4 pb-3">
              <label className="flex h-11 items-center gap-2.5 rounded-full bg-surface-interactive px-3.5">
                <Icon name="search" className="size-[18px] shrink-0 text-muted" />
                <input
                  ref={searchInput}
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search people"
                  enterKeyHint="search"
                  autoComplete="off"
                  className="min-w-0 flex-1 bg-transparent text-[14px] text-fg outline-none placeholder:text-muted"
                />
                <button type="button" aria-label="Close search" onClick={closeSearch} className="grid size-6 place-items-center rounded-full bg-fg/15 text-fg">
                  <Icon name="close" weight="strong" className="size-3" />
                </button>
              </label>
            </div>
          )}

          {searchOpen && searching ? (
            <div data-share-scroll onScroll={onGridScroll} className="max-h-[34dvh] overflow-y-auto overscroll-contain px-3 pb-2">
              {people.length === 0 && !loadingMore ? (
                <p className="px-3 py-8 text-center text-secondary text-muted">No one matches &quot;{query.trim()}&quot;</p>
              ) : (
                <div className="flex flex-wrap gap-y-3">{people.map(person)}</div>
              )}
            </div>
          ) : failed ? (
            <div className="flex items-center justify-center gap-3 px-6 py-6">
              <p className="text-secondary text-muted">Couldn&apos;t load your people.</p>
              <button type="button" onClick={reload} className="h-8 rounded-full bg-brand px-4 text-[13px] font-extrabold text-brand-fg">
                Retry
              </button>
            </div>
          ) : (
            <div
              data-share-scroll
              onScroll={onTrayScroll}
              className="no-scrollbar flex snap-x gap-1 overflow-x-auto overscroll-x-contain px-3 pb-1"
            >
              {firstLoad ? (
                <SkeletonTray />
              ) : (
                <>
                  {!searchOpen && <SearchCircle onClick={() => setSearchOpen(true)} />}
                  {people.map(person)}
                  {loadingMore && <SkeletonTray />}
                </>
              )}
            </div>
          )}
        </section>

        {/* Send bar: slides in once someone is picked. */}
        <div className={`grid shrink-0 transition-[grid-template-rows] duration-300 ease-out ${count > 0 ? "grid-rows-[1fr]" : "grid-rows-[0fr]"}`}>
          <div className="overflow-hidden">
            <div className="px-4 pb-3 pt-2">
              <button
                type="button"
                onClick={sendSelected}
                tabIndex={count > 0 ? 0 : -1}
                className="flex h-11 w-full items-center justify-center gap-2 rounded-full bg-brand text-[15px] font-bold text-brand-fg transition hover:bg-brand-hover active:scale-[0.98]"
              >
                <Icon name="shareArrow" weight="strong" className="size-[18px]" />
                {count > 1 ? `Send to ${count} people` : "Send"}
              </button>
            </div>
          </div>
        </div>

        <div className="mx-4 shrink-0 border-t border-fg/[0.08]" />

        {/* Row 2: outside Anaija and quick actions. */}
        <section className="no-scrollbar flex shrink-0 snap-x gap-1 overflow-x-auto overscroll-x-contain px-3 pb-5 pt-4">
          {canStory && <Quick className={TRAY_ITEM} icon="plus" label="Your story" busy={storyBusy} onClick={() => void toStory()} />}
          {canRepost && (
            <Quick className={TRAY_ITEM} icon="repeat" label={reposted ? "Undo" : "Repost"} active={reposted} busy={repostBusy} onClick={() => void toRepost()} />
          )}
          <Quick className={TRAY_ITEM} glyph={<WhatsappGlyph className="size-[22px]" />} label="WhatsApp" onClick={whatsapp} />
          <Quick className={TRAY_ITEM} icon="copy" label="Copy link" onClick={() => void copyLink()} />
          <Quick className={TRAY_ITEM} icon="shareArrow" label="More" onClick={() => void more()} />
        </section>
      </div>
    </div>
  );
}

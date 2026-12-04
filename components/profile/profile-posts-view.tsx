"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { HomePost } from "@/components/home/home-post";
import { HomeMessage, HomeSkeleton, QUIET } from "@/components/home/home-states";
import { Icon } from "@/components/ui/icon";
import { MoreSkeleton } from "@/components/ui/skeleton";
import type { Post } from "@/lib/api/feed-types";
import { useAuth } from "@/lib/auth/auth-context";
import { usePaged } from "@/lib/paged/use-paged";
import { isTile, loadLiked, loadPosts, loadReposts, loadSaved, postsView, type PostsCursor } from "@/lib/profile/feeds";

export type PostsSource = "posts" | "reposts" | "liked" | "saved";

interface PagedLike {
  data: { items: Post[]; hasMore: boolean; loadingMore: boolean; moreError: boolean; error: string | null } | null;
  loading: boolean;
  reload: () => void;
  loadMore: (force?: boolean) => void;
  patch: (id: number, p: Partial<Post>) => void;
  remove: (id: number) => void;
}

const EMPTY: Post[] = [];
const RM = "(prefers-reduced-motion: reduce)";
const MIN_CURRENT = 0.4; // share of a post's media on screen before it counts as "being looked at"
const MIN_PLAYING = 0.6; // ... and before a reel may play / images may slide / a sound may play
const HEADER_H = "calc(48px + env(safe-area-inset-top))";
const MAX_AUTO_PAGES = 8; // direct links: pages fetched while looking for the tapped post

// Instagram's "Posts" page: the profile's posts as normal feed cards, scrolled so the tapped one sits at the top.
// It reads the SAME cached lists the profile grid uses (same usePaged ids), so opening it reloads nothing, and a like,
// bookmark or delete here is already reflected in the grid. Newer posts are above, older ones load as you scroll down.
export function ProfilePostsView({ username, postId, source }: { username: string; postId: number | null; source: PostsSource }) {
  const router = useRouter();
  const { status, user } = useAuth();
  const authed = status === "authed";
  const own = user?.username === username;
  const blocked = (source === "liked" || source === "saved") && !own;
  const wrap = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const profileHref = `/u/${encodeURIComponent(username)}`;

  useEffect(() => {
    if (status === "guest") router.replace(profileHref);
  }, [status, router, profileHref]);

  const loadPostsCb = useCallback((c: PostsCursor | null, s?: AbortSignal) => loadPosts(username, c, s), [username]);
  const loadRepostsCb = useCallback((c: number | null, s?: AbortSignal) => loadReposts(username, c, s), [username]);
  const posts = usePaged<Post, PostsCursor>({ id: `posts:${username}`, enabled: authed && source === "posts", load: loadPostsCb });
  const reposts = usePaged<Post, number>({ id: `reposts:${username}`, enabled: authed && source === "reposts", load: loadRepostsCb });
  const liked = usePaged<Post, string>({ id: `liked:${username}`, enabled: authed && own && source === "liked", load: loadLiked });
  const saved = usePaged<Post, number>({ id: `saved:${username}`, enabled: authed && own && source === "saved", load: loadSaved });

  const src: PagedLike = source === "reposts" ? reposts : source === "liked" ? liked : source === "saved" ? saved : posts;
  const d = src.data;
  const raw = d?.items ?? EMPTY;
  const cursorP = posts.data?.cursor ?? null;
  // Same list, same order as the grid: pinned first, newest next, tiles only on the Posts tab.
  const items = useMemo(() => (source === "posts" ? postsView(raw, cursorP).filter(isTile) : raw), [raw, cursorP, source]);

  const found = postId !== null && items.some((p) => p.id === postId);
  const startIdx = postId === null ? 0 : Math.max(0, items.findIndex((p) => p.id === postId));
  const loadMore = src.loadMore;
  const hasMore = !blocked && (d?.hasMore ?? false);
  const loadingMore = d?.loadingMore ?? false;
  const moreError = d?.moreError ?? false;

  // Slide in from the right (a push, not a popup).
  useLayoutEffect(() => {
    const el = wrap.current;
    if (!el || typeof el.animate !== "function" || window.matchMedia(RM).matches) return;
    const a = el.animate(
      [
        { transform: "translateX(28px)", opacity: 0 },
        { transform: "translateX(0)", opacity: 1 },
      ],
      { duration: 260, easing: "cubic-bezier(0.22, 1, 0.36, 1)" },
    );
    return () => a.cancel();
  }, []);

  // Direct link / cold start: the tapped post may not be in the first page yet, so page on until it is.
  const autoPages = useRef(0);
  useEffect(() => {
    if (postId === null || found || blocked || !d || !d.hasMore || d.loadingMore || d.moreError) return;
    if (autoPages.current >= MAX_AUTO_PAGES) return;
    autoPages.current += 1;
    loadMore();
  }, [postId, found, blocked, d, loadMore]);

  // Put the tapped post at the top. Images above it settle after mount and would push it down, so the alignment is
  // re-applied whenever the list changes size, until the viewer touches the page (or 1.5s pass).
  useLayoutEffect(() => {
    const list = listRef.current;
    if (!found || !list) return;
    const align = () => list.querySelector<HTMLElement>(`[data-pp="${postId}"]`)?.scrollIntoView({ block: "start" });
    align();
    let live = true;
    const ro = new ResizeObserver(() => {
      if (live) align();
    });
    ro.observe(list);
    const events = ["wheel", "touchstart", "keydown", "pointerdown"] as const;
    const t = window.setTimeout(stop, 1500);
    let r2 = 0;
    const r1 = requestAnimationFrame(() => {
      align();
      r2 = requestAnimationFrame(align);
    });
    events.forEach((e) => window.addEventListener(e, stop, { passive: true }));
    function stop() {
      live = false;
      ro.disconnect();
      window.clearTimeout(t);
      events.forEach((e) => window.removeEventListener(e, stop));
    }
    return () => {
      stop();
      cancelAnimationFrame(r1);
      cancelAnimationFrame(r2);
    };
  }, [found, postId]);

  // Which post is "current": the one with the most media on screen (same rule as Home).
  const ratios = useRef(new Map<number, number>());
  const [cur, setCur] = useState<{ id: number | null; strong: boolean }>({ id: null, strong: false });
  const onVisible = useCallback((id: number, ratio: number) => {
    if (ratio <= 0) ratios.current.delete(id);
    else ratios.current.set(id, ratio);
    let best: number | null = null;
    let bestR = 0;
    for (const [k, r] of ratios.current) {
      if (r > bestR) {
        best = k;
        bestR = r;
      }
    }
    const next = { id: bestR >= MIN_CURRENT ? best : null, strong: bestR >= MIN_PLAYING };
    setCur((p) => (p.id === next.id && p.strong === next.strong ? p : next));
  }, []);

  // Older posts: a sentinel near the end asks the store for the next page.
  const sentinel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = sentinel.current;
    if (!el || !hasMore) return;
    const io = new IntersectionObserver((es) => es[0]?.isIntersecting && loadMore(), { rootMargin: "900px 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, [items.length, hasMore, loadingMore, moreError, loadMore]);

  const back = () => (window.history.length > 1 ? router.back() : router.replace(profileHref));
  const toProfile = (
    <button type="button" onClick={() => router.replace(profileHref)} className={QUIET}>
      Back to profile
    </button>
  );

  let body: ReactNode;
  if (blocked) {
    body = <HomeMessage title={source === "liked" ? "Likes are private" : "Favorites are private"} sub="Only the owner can see this." action={toProfile} />;
  } else if (!d) {
    body = <HomeSkeleton />;
  } else if (d.error && items.length === 0) {
    body = (
      <HomeMessage
        title="Couldn't load posts"
        sub={d.error}
        action={
          <button type="button" onClick={src.reload} className={QUIET}>
            Try again
          </button>
        }
      />
    );
  } else if (items.length === 0 && !d.hasMore) {
    body = <HomeMessage title="No posts yet" sub="Everything shared shows up here" action={toProfile} />;
  } else {
    body = (
      <>
        <div ref={listRef}>
          {items.map((p, i) => (
            <div key={p.id} data-pp={p.id} style={{ scrollMarginTop: HEADER_H }}>
              <HomePost
                post={p}
                index={i >= startIdx ? i - startIdx : 99}
                active={cur.strong && cur.id === p.id}
                onVisible={onVisible}
                patch={src.patch}
                onRemove={src.remove}
              />
            </div>
          ))}
        </div>
        <div ref={sentinel} aria-hidden className="h-px" />
        {loadingMore && <MoreSkeleton />}
        {moreError && (
          <button type="button" onClick={() => loadMore(true)} className="mx-auto block py-4 text-xs font-semibold text-muted">
            Couldn&apos;t load more · tap to retry
          </button>
        )}
      </>
    );
  }

  return (
    <div
      ref={wrap}
      className="mx-auto w-full max-w-[470px]"
      style={{ paddingBottom: "calc(var(--nav-h) + env(safe-area-inset-bottom) + 32px)" }}
    >
      <header className="sticky top-0 z-20 bg-bg" style={{ paddingTop: "env(safe-area-inset-top)" }}>
        <div className="relative flex h-12 items-center justify-center">
          <button
            type="button"
            aria-label="Back"
            onClick={back}
            className="absolute left-1 grid size-11 place-items-center text-fg transition-transform active:scale-90 motion-reduce:active:scale-100"
          >
            <Icon name="back" weight="strong" className="size-[26px]" />
          </button>
          <div className="min-w-0 max-w-[60%] text-center">
            <p className="text-micro font-semibold uppercase leading-none tracking-[0.1em] text-muted">Posts</p>
            <p className="mt-0.5 truncate text-[17px] font-extrabold leading-tight tracking-tight text-fg">{username}</p>
          </div>
        </div>
      </header>
      {body}
    </div>
  );
}

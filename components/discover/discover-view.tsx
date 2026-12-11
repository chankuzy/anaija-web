"use client";
import { openAuth } from "@/lib/auth/auth-modal";
import { MoreSkeleton } from "@/components/ui/skeleton";

import Link from "next/link";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { DiscoverFilter, DiscoverItem } from "@/lib/api/discover";
import { useAuth } from "@/lib/auth/auth-context";
import { useDiscover } from "@/lib/discover/use-discover";
import { usePullRefresh } from "@/lib/ui/use-pull-refresh";
import { PullIndicator } from "@/components/ui/pull-indicator";
import { DiscoverGrid, DiscoverSkeleton } from "./discover-grid";
import { ChevronDownGlyph, RefreshGlyph, SearchGlyph } from "./glyphs";
import { PostViewer } from "./post-viewer";

const FILTERS: { id: DiscoverFilter; label: string }[] = [
  { id: "for_you", label: "For You" },
  { id: "marketplace", label: "Marketplace" },
];

// Survives leaving Discover and coming back: the chosen filter and where the viewer was scrolled to.
let rememberedFilter: DiscoverFilter = "for_you";
const scrollPos = new Map<string, number>();

const EASE = "ease-[cubic-bezier(0.32,0.72,0,1)]";

// iOS-style segmented control with a sliding thumb.
function Segmented({ value, onChange }: { value: DiscoverFilter; onChange: (f: DiscoverFilter) => void }) {
  const idx = Math.max(0, FILTERS.findIndex((f) => f.id === value));
  return (
    <div role="tablist" className="relative grid grid-cols-2 rounded-full bg-fg/[0.07] p-[3px]">
      <span
        aria-hidden="true"
        className={`absolute inset-y-[3px] left-[3px] w-[calc(50%-3px)] rounded-full bg-fg/[0.16] shadow-[0_2px_10px_rgba(0,0,0,0.35)] transition-transform duration-300 ${EASE}`}
        style={{ transform: `translateX(${idx * 100}%)` }}
      />
      {FILTERS.map((f) => (
        <button
          key={f.id}
          type="button"
          role="tab"
          aria-selected={f.id === value}
          onClick={() => onChange(f.id)}
          className={`relative z-10 h-8 rounded-full text-secondary font-bold transition-colors duration-200 ${
            f.id === value ? "text-fg" : "text-muted hover:text-fg"
          }`}
        >
          {f.label}
        </button>
      ))}
    </div>
  );
}

function SparkleGlyph({ className = "size-5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
      <path d="M12 2l1.9 5.6a3 3 0 001.9 1.9L21.4 11.4a.7.7 0 010 1.3l-5.6 1.9a3 3 0 00-1.9 1.9L12 22a.7.7 0 01-1.3 0l-1.9-5.6a3 3 0 00-1.9-1.9L1.3 12.7a.7.7 0 010-1.3l5.6-1.9a3 3 0 001.9-1.9L10.7 2a.7.7 0 011.3 0z" />
    </svg>
  );
}

function Message({ title, body, action }: { title: string; body: string; action?: { label: string; onClick: () => void } }) {
  return (
    <div className="grid place-items-center px-6 py-24 text-center">
      <div className="flex flex-col items-center">
        <span className="mb-5 grid size-16 place-items-center rounded-[22px] bg-fg/[0.07] text-muted ring-1 ring-white/10">
          <SearchGlyph className="size-7" />
        </span>
        <p className="text-[17px] font-extrabold tracking-tight text-fg">{title}</p>
        <p className="mt-1 text-secondary text-muted">{body}</p>
        {action && (
          <button
            type="button"
            onClick={action.onClick}
            className="mt-6 h-11 rounded-full bg-brand px-6 text-secondary font-extrabold text-brand-fg shadow-[0_8px_24px_rgba(76,195,138,0.25)] transition-transform active:scale-95"
          >
            {action.label}
          </button>
        )}
      </div>
    </div>
  );
}

export function DiscoverView() {
  const router = useRouter();
  const { status, user } = useAuth();
  const authed = status === "authed";
  const [filter, setFilterState] = useState<DiscoverFilter>(() => rememberedFilter);
  const [viewer, setViewer] = useState<{ items: DiscoverItem[]; index: number } | null>(null);
  const [scrolled, setScrolled] = useState(false);
  const { view, loading, refreshing, reload, maybeLoadMore, patchPost, removePost } = useDiscover({
    enabled: authed,
    userId: user?.id ?? 0,
    filter,
  });

  const pr = usePullRefresh({ onRefresh: reload, enabled: authed && !viewer });

  // Discover needs a signed-in user (the backend requires it), same as Flutter's tab rule.
  useEffect(() => {
    if (status === "guest") openAuth();
  }, [status, router]);

  const items = view?.items ?? [];
  const hasMore = view?.hasMore ?? false;
  const loadingMore = view?.loadingMore ?? false;

  // Remember where the viewer was, per account + filter. Also drives the frosted header.
  const scrollKey = `${user?.id ?? 0}:${filter}`;
  useEffect(() => {
    const onScroll = () => {
      scrollPos.set(scrollKey, window.scrollY);
      setScrolled(window.scrollY > 8);
    };
    setScrolled(window.scrollY > 8);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [scrollKey]);

  // Coming back: jump (before paint) to where they left off.
  const restoredFor = useRef<string | null>(null);
  const hasItems = items.length > 0;
  useLayoutEffect(() => {
    if (!hasItems || restoredFor.current === scrollKey) return;
    restoredFor.current = scrollKey;
    const y = scrollPos.get(scrollKey) ?? 0;
    if (y > 0) window.scrollTo({ top: y });
  }, [hasItems, scrollKey]);

  // Load the next page well before the fold. Re-observing after each page re-fires if the sentinel is still near.
  const sentinel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = sentinel.current;
    if (!el || !hasMore) return;
    const io = new IntersectionObserver((es) => es[0]?.isIntersecting && maybeLoadMore(), { rootMargin: "900px 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, [items.length, hasMore, loadingMore, maybeLoadMore]);

  function selectFilter(f: DiscoverFilter) {
    if (f === filter) return;
    rememberedFilter = f;
    setFilterState(f);
  }

  function refreshNow() {
    window.scrollTo({ top: 0, behavior: "smooth" });
    reload();
  }

  let body: React.ReactNode;
  if (status !== "authed" || (loading && !view)) {
    body = (
      <div className="px-3 md:px-0">
        <DiscoverSkeleton airy />
      </div>
    );
  } else if (view && view.error && items.length === 0) {
    body = <Message title="Couldn't load Discover" body={view.error} action={{ label: "Try again", onClick: reload }} />;
  } else if (items.length === 0) {
    body = (
      <Message
        title={filter === "marketplace" ? "No listings yet" : "Nothing to discover yet"}
        body="Check back soon"
        action={{ label: "Refresh", onClick: reload }}
      />
    );
  } else {
    body = (
      <>
        <div className="px-3 md:px-0">
          <DiscoverGrid airy items={items} onOpen={(i) => setViewer({ items, index: i })} />
        </div>
        <div ref={sentinel} className="h-px" />
        {loadingMore && <MoreSkeleton />}
        {!hasMore && !loading && !view?.fromCache && (
          <div className="px-6 pb-4 pt-8 text-center text-secondary text-muted">
            You&apos;re all caught up.
            <button type="button" onClick={refreshNow} className="ml-1 font-semibold text-fg underline-offset-2 hover:underline">
              Refresh
            </button>
          </div>
        )}
      </>
    );
  }

  return (
    <div className="mx-auto w-full max-w-[935px] px-0 pb-6 md:px-4">
      <PullIndicator pull={pr.pull} refreshing={pr.refreshing} />

      {/* Frosted cover behind the status bar once content scrolls under it */}
      <div
        aria-hidden="true"
        className={`pointer-events-none fixed inset-x-0 top-0 z-30 backdrop-blur-2xl transition-opacity duration-300 ${
          scrolled ? "bg-bg/70 opacity-100" : "opacity-0"
        }`}
        style={{ height: "env(safe-area-inset-top)" }}
      />

      {/* Large title */}
      <div className="px-4 pb-2 md:px-0 md:pt-6" style={{ paddingTop: "calc(env(safe-area-inset-top) + 14px)" }}>
        <h1 className="text-[34px] font-extrabold leading-none tracking-[-0.03em] text-fg">Discover</h1>
        <p className="mt-1.5 text-secondary text-muted">Fresh from people and campuses around you</p>
      </div>

      <header
        className={`sticky z-30 transition-[background-color,box-shadow] duration-300 ${
          scrolled
            ? "bg-bg/70 shadow-[0_0.5px_0_rgba(255,255,255,0.1)] backdrop-blur-2xl backdrop-saturate-150"
            : "bg-transparent"
        }`}
        style={{ top: "env(safe-area-inset-top)" }}
      >
        <div className="flex flex-col gap-2.5 px-3 pb-3 pt-2 md:px-0">
          <div className="flex items-center gap-2">
            <Link
              href="/search"
              className="flex h-11 min-w-0 flex-1 items-center gap-2.5 rounded-full bg-fg/[0.07] px-4 text-muted ring-1 ring-white/[0.06] transition-colors hover:bg-fg/[0.1] active:scale-[0.99]"
            >
              <SearchGlyph className="size-[18px] shrink-0" />
              <span className="truncate text-body">Search people, posts, listings</span>
            </Link>
            <button
              type="button"
              onClick={refreshNow}
              aria-label="Refresh"
              className="grid size-11 shrink-0 place-items-center rounded-full bg-fg/[0.07] text-fg ring-1 ring-white/[0.06] transition hover:bg-fg/[0.1] active:scale-90"
            >
              <RefreshGlyph className={`size-[18px] ${refreshing ? "animate-spin" : ""}`} />
            </button>
          </div>
          <div className="md:max-w-[340px]">
            <Segmented value={filter} onChange={selectFilter} />
          </div>
        </div>
        {/* Silent background reconcile: a hairline, never a spinner over the content. */}
        <div className={`h-[2px] w-full bg-brand/40 transition-opacity duration-300 ${refreshing ? "animate-pulse opacity-100" : "opacity-0"}`} />
      </header>

      {view?.notice && (
        <p className="px-3 pb-2 pt-2 text-center text-xs font-semibold text-muted">{view.notice}</p>
      )}

      {authed && (
        <Link
          href="/discoveries"
          className="group relative mx-3 mb-4 mt-1 flex items-center gap-3.5 overflow-hidden rounded-[22px] bg-[linear-gradient(135deg,rgba(76,195,138,0.22),rgba(76,141,255,0.16)_55%,rgba(255,179,64,0.14))] p-4 ring-1 ring-white/10 transition-transform duration-300 active:scale-[0.98] md:mx-0"
        >
          <span className="pointer-events-none absolute -right-8 -top-10 size-32 rounded-full bg-accent/20 blur-3xl" />
          <span className="relative grid size-11 shrink-0 place-items-center rounded-[14px] bg-white/15 text-white backdrop-blur-md ring-1 ring-white/20">
            <SparkleGlyph className="size-5" />
          </span>
          <span className="relative min-w-0 flex-1">
            <span className="block text-[16px] font-extrabold tracking-tight text-fg">Discoveries</span>
            <span className="block truncate text-secondary text-fg/60">Opportunities, people and communities matched to you</span>
          </span>
          <ChevronDownGlyph className="relative size-5 shrink-0 -rotate-90 text-fg/50 transition-transform group-hover:translate-x-0.5" />
        </Link>
      )}

      {body}

      {viewer && (
        <PostViewer
          items={viewer.items}
          startIndex={viewer.index}
          onClose={() => setViewer(null)}
          onPatch={patchPost}
          onRemove={removePost}
        />
      )}
    </div>
  );
}

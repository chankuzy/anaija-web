/* eslint-disable @next/next/no-img-element */
"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { memo, useCallback, useEffect, useRef, useState, type SyntheticEvent } from "react";
import { Icon, type IconName, type IconTone } from "@/components/ui/icon";
import { MoreSkeleton, Sk } from "@/components/ui/skeleton";
import { api, ApiError } from "@/lib/api/client";
import { normPost } from "@/lib/api/feed";
import type { Post } from "@/lib/api/feed-types";
import { postsApi } from "@/lib/api/posts";
import { useAuth } from "@/lib/auth/auth-context";
import { openAuth } from "@/lib/auth/auth-modal";
import { useRenders } from "@/lib/dev/perf";
import { coverOf } from "@/lib/discover/tile";
import { setIx, useIx, withIx } from "@/lib/feed/interactions";
import { formatCount } from "@/lib/format";
import { formatCompactLocation } from "@/lib/location/types";

// Each category icon gets its own tone from the app's TONES palette:
// bag = orange (shopping), suitcase = sky (professional), home = mint (fresh / key), shop = violet, wanted = rose.
const TYPES: { id: string; label: string; icon: IconName | null; tone: IconTone }[] = [
  { id: "", label: "All", icon: null, tone: "none" },
  { id: "product", label: "Products", icon: "bag", tone: "orange" },
  { id: "service", label: "Services", icon: "suitcase", tone: "sky" },
  { id: "rental", label: "Rentals", icon: "home", tone: "mint" },
  { id: "business", label: "Businesses", icon: "shop", tone: "violet" },
  { id: "wanted", label: "Wanted", icon: "search", tone: "rose" },
];
const SORTS = [
  { id: "relevance", label: "Trending" },
  { id: "newest", label: "Newest" },
  { id: "price_asc", label: "Lowest price" },
  { id: "price_desc", label: "Highest price" },
] as const;
type SortId = (typeof SORTS)[number]["id"];

const PREFIX: Record<string, string> = { service: "From", business: "From", wanted: "Budget" };
const COND: Record<string, string> = { new: "New", like_new: "Like new", good: "Good", fair: "Fair", poor: "Poor" };

// Brand palette: yellow for primary actions and highlights, white for selection and secondary actions.
const BTN_YELLOW = "bg-brand text-brand-fg hover:bg-brand-hover";
const BTN_WHITE = "bg-fg text-bg hover:bg-fg";
const TEXT_YELLOW = "text-brand";

// Header icon buttons: bare glyphs, no pill, no border.
const HDR_ICON =
  "grid size-11 shrink-0 place-items-center rounded-[14px] bg-surface-subtle text-fg transition-[background-color,transform] hover:bg-surface-interactive active:scale-90 motion-reduce:active:scale-100";

// Card geometry is fixed so every card is identical whatever it contains:
// image 5:4 + body 92px (10 pad + 18 title + 4 gap + 22 price + 8 gap + 20 meta + 10 pad).
const CARD_BODY = "h-[92px]";

const RM = "(prefers-reduced-motion: reduce)";

interface Raw {
  listings?: Post[];
  next_cursor?: string | null;
  has_more?: boolean;
  no_campus?: boolean;
}
interface Page {
  key: string;
  items: Post[];
  cursor: string | null;
  hasMore: boolean;
  noCampus: boolean;
  loadingMore: boolean;
  error: string | null;
}
interface HomeData {
  trending: Post[];
  fresh: Post[];
  noCampus: boolean;
  error: string | null;
}

// The server scopes every page to the viewer's own campus; nothing campus-related is sent from here.
async function fetchPage(type: string, sort: SortId, cursor: string | null, signal: AbortSignal) {
  const res = await api.get<Raw>(
    "marketplace-index",
    { listing_type: type || undefined, sort, cursor: cursor ?? undefined },
    signal,
  );
  return {
    items: (res.listings ?? []).map((p) => normPost(p)),
    cursor: res.next_cursor ?? null,
    hasMore: res.has_more === true,
    noCampus: res.no_campus === true,
  };
}

/* ───────────────────────────── Image ───────────────────────────── */

// Fades an image in once it is loaded AND decoded, so it never pops in mid-scroll. An image that is already in the
// browser's memory cache shows at once with no fade. The parent owns the box and its background colour.
const T_FADE = "[transition:opacity_300ms_ease-out,transform_500ms_ease-out] motion-reduce:[transition:none]";
const T_NOFADE = "[transition:transform_500ms_ease-out] motion-reduce:[transition:none]";

function FadeImg({
  src,
  className = "",
  priority = false,
  width,
  height,
  onError,
}: {
  src: string;
  className?: string;
  priority?: boolean;
  width?: number;
  height?: number;
  onError?: () => void;
}) {
  const [st, setSt] = useState<0 | 1 | 2>(0); // 0 loading, 1 revealed with fade, 2 was already cached
  const attach = useCallback((el: HTMLImageElement | null) => {
    if (el && el.complete && el.naturalWidth > 0) setSt((s) => (s === 0 ? 2 : s));
  }, []);
  const onLoad = (e: SyntheticEvent<HTMLImageElement>) => {
    const el = e.currentTarget;
    const done = () => setSt((s) => (s === 0 ? 1 : s));
    if (typeof el.decode === "function") el.decode().then(done, done);
    else done();
  };
  return (
    <img
      ref={attach}
      src={src}
      alt=""
      width={width}
      height={height}
      loading={priority ? "eager" : "lazy"}
      fetchPriority={priority ? "high" : "auto"}
      decoding="async"
      draggable={false}
      onLoad={onLoad}
      onError={onError}
      className={`${className} ${st === 0 ? "opacity-0" : "opacity-100"} ${st === 2 ? T_NOFADE : T_FADE}`}
    />
  );
}

/* ───────────────────────────── Cards ───────────────────────────── */

// Same store and endpoint as the feed's like (interactions + postsApi), so a like here is a like everywhere.
export function useLike(raw: Post) {
  const { status } = useAuth();
  const ix = useIx(raw.id);
  const post = withIx(raw, ix);
  const busy = useRef(false);

  async function toggle() {
    if (status !== "authed") return openAuth({ reason: "Sign in to like listings." });
    if (busy.current) return;
    busy.current = true;
    const target = !post.is_liked;
    const prev = { is_liked: post.is_liked, likes_count: post.likes_count };
    setIx(post.id, { is_liked: target, likes_count: Math.max(0, post.likes_count + (target ? 1 : -1)) });
    try {
      let r = await postsApi.toggleLike(post.id);
      if (r.liked !== target) r = await postsApi.toggleLike(post.id); // server toggles: flip back once if our view was stale
      setIx(post.id, { is_liked: r.liked, ...(typeof r.likes_count === "number" ? { likes_count: r.likes_count } : {}) });
    } catch (e) {
      setIx(post.id, prev);
      if (e instanceof ApiError && e.status === 401) openAuth({ reason: "Your session ended. Sign in again to continue." });
    } finally {
      busy.current = false;
    }
  }
  return { post, liked: post.is_liked, toggle };
}

// Every row below always renders at a fixed height and never wraps, so content can't change the card's size.
// Memoised: a list update (next page, loading flag) must not re-render cards whose post did not change.
export const MarketCard = memo(function MarketCard({ post: raw, priority = false }: { post: Post; priority?: boolean }) {
  useRenders("MarketCard");
  const [failed, setFailed] = useState(false);
  const { post, liked, toggle } = useLike(raw);
  const d = post.listing;
  const type = post.listing_type ?? "product";
  const cover = coverOf(post);
  const title = ((type === "business" ? d?.business_name : null) || post.caption || "").trim().split("\n")[0];
  const where = d?.location_info ? formatCompactLocation(d.location_info) : d?.pickup_info || post.location || "";
  const prefix = PREFIX[type];
  const views = post.views_count ?? (d as unknown as { views_count?: number } | null)?.views_count ?? 0;
  // Listing condition (New, Like new, ...). Rentals and services carry no condition, so rentals say so instead.
  const badge = d?.condition ? (COND[d.condition] ?? null) : type === "rental" ? "For Rent" : null;

  return (
    <div className="group relative flex h-full min-w-0 flex-col overflow-hidden rounded-[22px] bg-card shadow-[var(--sh-card)] transition-[transform,box-shadow] duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] has-[a:active]:scale-[0.97] motion-reduce:transition-none motion-reduce:has-[a:active]:scale-100">
      <Link href={`/l/${post.id}`} className="flex h-full min-w-0 flex-col">
        <div
          className="relative aspect-[5/4] w-full shrink-0 overflow-hidden bg-card-elevated"
          style={{ backgroundColor: cover.color ?? undefined }}
        >
          {cover.url && !failed ? (
            <FadeImg
              src={cover.url}
              priority={priority}
              onError={() => setFailed(true)}
              className="absolute inset-0 size-full object-cover group-hover:scale-[1.04] motion-reduce:group-hover:scale-100"
            />
          ) : (
            <span className="absolute inset-0 grid place-items-center bg-card-elevated text-muted">
              <Icon name="bag" filled className="size-8" />
            </span>
          )}
          {badge && (
            <span className="absolute left-2 top-2 max-w-[70%] truncate rounded-full bg-black/40 px-2.5 py-1 text-[10px] font-semibold leading-4 text-white backdrop-blur-xl">
              {badge}
            </span>
          )}
        </div>
        <div className={`${CARD_BODY} shrink-0 overflow-hidden p-2.5`}>
          <p className="h-[18px] truncate text-[13px] font-semibold leading-[18px] text-fg">{title || "Listing"}</p>
          <p className="mt-1 flex h-[22px] items-baseline gap-1 overflow-hidden whitespace-nowrap text-[16px] font-extrabold leading-[22px] tracking-tight text-fg">
            {d ? (
              <>
                {prefix && <span className="shrink-0 text-[11px] font-medium text-muted">{prefix}</span>}
                <span className="min-w-0 truncate">
                  <span className="mr-px text-brand">₦</span>
                  {d.formatted_price}
                </span>
              </>
            ) : null}
          </p>
          <div className="mt-2 flex h-5 items-center justify-between gap-1.5">
            <span className="min-w-0 flex-1 truncate text-[11px] leading-5 text-muted">{where}</span>
            {views > 0 && (
              <span className="inline-flex h-5 shrink-0 items-center gap-1 rounded-full bg-surface-interactive px-1.5 text-[10px] font-semibold text-fg/80">
                <Icon name="eye" className="size-3" />
                {formatCount(views).toLowerCase()}
              </span>
            )}
          </div>
        </div>
      </Link>
      <button
        type="button"
        aria-label={liked ? "Remove like" : "Like"}
        aria-pressed={liked}
        onClick={toggle}
        className="hit-area absolute right-2 top-2 grid size-8 place-items-center rounded-full bg-black/40 backdrop-blur-xl transition-transform active:scale-90 motion-reduce:active:scale-100"
      >
        <Icon name="heart" filled={liked} className={`size-[18px] transition-colors duration-150 ${liked ? "text-like" : "text-white"}`} />
      </button>
    </div>
  );
});

// Same outer dimensions as MarketCard so nothing shifts when data arrives.
function CardSkeleton() {
  return (
    <div className="flex h-full min-w-0 flex-col overflow-hidden rounded-[22px] bg-card shadow-[var(--sh-card)]">
      <Sk className="aspect-[5/4] w-full shrink-0 rounded-none" />
      <div className={`${CARD_BODY} shrink-0 p-2.5`}>
        <Sk className="h-[18px] w-[75%] rounded-full" />
        <Sk className="mt-1 h-[22px] w-[45%] rounded-full" />
        <Sk className="mt-2 h-5 w-[60%] rounded-full" />
      </div>
    </div>
  );
}

function SectionHead({ icon, title, onSeeAll }: { icon: IconName; title: string; onSeeAll: () => void }) {
  return (
    <div className="mb-3 flex items-center justify-between">
      <h2 className="flex items-center gap-2.5 t-title text-fg">
        <span className="grid size-9 place-items-center rounded-[12px] bg-brand/15 text-brand"><Icon name={icon} filled className="size-5" /></span>
        {title}
      </h2>
      <button type="button" onClick={onSeeAll} className="text-[14px] font-bold text-brand transition-opacity hover:opacity-80 active:opacity-60">
        See all <span aria-hidden>→</span>
      </button>
    </div>
  );
}

function VerifiedStrip() {
  return (
    <Link href="/verified" className="press-card ios-card flex w-full items-center gap-3.5 p-4 text-left">
      <span className="grid size-12 shrink-0 place-items-center rounded-[16px] bg-[#6652D8]/15">
        <Icon name="verifiedCheck" tone="violet" filled className="size-6" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[16px] font-extrabold tracking-tight text-fg">Anaija Verified</span>
        <span className="block truncate text-[12px] text-muted">Curated products, delivered by Anaija. Pay with naira or Shishi.</span>
      </span>
      <span className={`inline-flex h-10 shrink-0 items-center gap-1 rounded-full px-4 text-[13px] font-bold ${BTN_WHITE}`}>
        Shop <span aria-hidden>→</span>
      </span>
    </Link>
  );
}

function ServicesStrip({ onExplore }: { onExplore: () => void }) {
  return (
    <button
      type="button"
      onClick={onExplore}
      className="press-card ios-card flex w-full items-center gap-3.5 p-4 text-left"
    >
      <span className="grid size-12 shrink-0 place-items-center rounded-[16px] bg-brand/15 text-brand-ink">
        <Icon name="caseMinimalistic" filled className="size-6" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[16px] font-extrabold tracking-tight text-fg">Services You Might Need</span>
        <span className="block truncate text-[12px] text-muted">From tutoring to repairs, find trusted services nearby.</span>
      </span>
      <span className={`inline-flex h-10 shrink-0 items-center gap-1 rounded-full px-4 text-[13px] font-bold ${BTN_WHITE}`}>
        Explore <span aria-hidden>→</span>
      </span>
    </button>
  );
}

/* ───────────────────────────── States ───────────────────────────── */

function GridSkeleton() {
  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4" aria-hidden="true">
      {Array.from({ length: 8 }, (_, i) => (
        <CardSkeleton key={i} />
      ))}
    </div>
  );
}

function HomeSkeleton() {
  return (
    <div className="space-y-7" aria-hidden="true">
      {[0, 1].map((r) => (
        <div key={r}>
          <Sk className="mb-3 h-6 w-48 rounded-full" />
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-6">
            {Array.from({ length: 6 }, (_, i) => (
              <div key={i} className={`min-w-0 ${i >= 4 ? "hidden md:block" : ""}`}>
                <CardSkeleton />
              </div>
            ))}
          </div>
        </div>
      ))}
      <Sk className="h-[82px] w-full rounded-[26px]" />
    </div>
  );
}

function Message({ title, body, action }: { title: string; body: string; action?: { label: string; onClick: () => void } }) {
  return (
    <div className="grid place-items-center px-6 py-24 text-center">
      <div>
        <p className="text-[17px] font-extrabold tracking-tight text-fg">{title}</p>
        <p className="mt-1 text-secondary text-muted">{body}</p>
        {action && (
          <button type="button" onClick={action.onClick} className={`mt-6 h-11 rounded-full px-6 text-secondary font-extrabold shadow-[0_10px_28px_-10px_rgba(0,0,0,0.6)] transition-transform active:scale-95 ${BTN_YELLOW}`}>
            {action.label}
          </button>
        )}
      </div>
    </div>
  );
}

/* ───────────────────────────── Screen ───────────────────────────── */

// Remembered across leaving and coming back to the screen. Changed only through remember(), which lives outside
// the component, so no render-time code ever reassigns module state.
interface Remembered {
  type: string;
  sort: SortId;
  grid: boolean;
  home: HomeData | null;
}
const mem: Remembered = { type: "", sort: "relevance", grid: false, home: null };
function remember(patch: Partial<Remembered>) {
  Object.assign(mem, patch);
}

export function MarketView() {
  useRenders("MarketView");
  const router = useRouter();
  const { status } = useAuth();
  const authed = status === "authed";
  const [type, setTypeState] = useState(() => mem.type);
  const [sort, setSortState] = useState<SortId>(() => mem.sort);
  const [gridMode, setGridMode] = useState(() => mem.grid);
  const [reloadTick, setReloadTick] = useState(0);
  const [page, setPage] = useState<Page | null>(null);
  const [home, setHome] = useState<HomeData | null>(() => mem.home);
  const [sortOpen, setSortOpen] = useState(false);
  const sortRef = useRef<HTMLDivElement>(null);
  const chipsRef = useRef<HTMLDivElement>(null);
  const moreBusy = useRef(false);
  const moreAc = useRef<AbortController | null>(null);
  const pageRef = useRef<Page | null>(null);
  const isHome = !gridMode && type === "";
  const key = `${type}|${sort}|${reloadTick}`;
  const cur = page && page.key === key ? page : null;

  useEffect(() => {
    pageRef.current = page;
  });

  // The marketplace needs a signed-in user (the backend requires it), same as Discover.
  useEffect(() => {
    if (status === "guest") {
      remember({ home: null });
      openAuth();
    }
  }, [status]);

  // Home: trending + fresh. Cached copy renders instantly, the refresh reconciles silently.
  useEffect(() => {
    if (!authed || !isHome) return;
    const ac = new AbortController();
    Promise.all([fetchPage("", "relevance", null, ac.signal), fetchPage("", "newest", null, ac.signal)])
      .then(([t, f]) => {
        if (ac.signal.aborted) return;
        const trending = t.items.slice(0, 6);
        const seen = new Set(trending.map((p) => p.id));
        const fresh = f.items.filter((p) => !seen.has(p.id)).slice(0, 6);
        const next: HomeData = { trending, fresh, noCampus: t.noCampus || f.noCampus, error: null };
        remember({ home: next });
        setHome(next);
      })
      .catch((e: unknown) => {
        if (ac.signal.aborted) return;
        const msg = e instanceof ApiError ? e.message : "Something went wrong.";
        setHome((prev) => (prev && prev.trending.length > 0 ? prev : { trending: [], fresh: [], noCampus: false, error: msg }));
      });
    return () => ac.abort();
  }, [authed, isHome, reloadTick]);

  // Grid: full list for a type / sort, paged.
  useEffect(() => {
    if (!authed || isHome) return;
    const ac = new AbortController();
    moreBusy.current = false;
    fetchPage(type, sort, null, ac.signal)
      .then((r) => !ac.signal.aborted && setPage({ key, ...r, loadingMore: false, error: null }))
      .catch((e: unknown) => {
        if (ac.signal.aborted) return;
        setPage({ key, items: [], cursor: null, hasMore: false, noCampus: false, loadingMore: false, error: e instanceof ApiError ? e.message : "Something went wrong." });
      });
    return () => {
      ac.abort();
      moreAc.current?.abort(); // a late "next page" must never land on a different type / sort
      moreBusy.current = false;
    };
  }, [authed, isHome, type, sort, key]);

  // Next page. Results are applied only if the page is still the one the request was made for.
  const loadMore = useCallback(() => {
    if (moreBusy.current) return;
    const c = pageRef.current;
    if (!c || c.key !== key || !c.cursor) return;
    moreBusy.current = true;
    setPage((p) => (p && p.key === key ? { ...p, loadingMore: true, error: null } : p));
    const ac = new AbortController();
    moreAc.current = ac;
    fetchPage(type, sort, c.cursor, ac.signal)
      .then((r) => {
        if (ac.signal.aborted) return;
        // Trending ranks on live engagement, so a row can drift between pages; never show one twice.
        setPage((p) => {
          if (!p || p.key !== key) return p;
          const seen = new Set(p.items.map((x) => x.id));
          return { ...p, items: [...p.items, ...r.items.filter((x) => !seen.has(x.id))], cursor: r.cursor, hasMore: r.hasMore, loadingMore: false };
        });
      })
      .catch(() => {
        if (!ac.signal.aborted) setPage((p) => (p && p.key === key ? { ...p, loadingMore: false, error: "more" } : p));
      })
      .finally(() => {
        if (moreAc.current === ac) moreBusy.current = false;
      });
  }, [key, type, sort]);

  // Observe the sentinel well before the fold. A failed load does not recreate the observer, so it cannot loop.
  const sentinel = useRef<HTMLDivElement>(null);
  const hasMore = cur?.hasMore ?? false;
  const cursor = cur?.cursor ?? null;
  useEffect(() => {
    const el = sentinel.current;
    if (!el || !hasMore) return;
    const io = new IntersectionObserver(
      (es) => {
        if (es[0]?.isIntersecting) loadMore();
      },
      { rootMargin: "900px 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [hasMore, cursor, loadMore]);

  // Close the sort menu on outside tap.
  useEffect(() => {
    if (!sortOpen) return;
    const onDown = (e: PointerEvent) => {
      if (sortRef.current && !sortRef.current.contains(e.target as Node)) setSortOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [sortOpen]);

  // Bring the tapped chip to the middle of the row.
  function centerChip(btn: HTMLElement) {
    const row = chipsRef.current;
    if (!row) return;
    const b = btn.getBoundingClientRect();
    const r = row.getBoundingClientRect();
    row.scrollBy({ left: b.left + b.width / 2 - (r.left + r.width / 2), behavior: window.matchMedia(RM).matches ? "auto" : "smooth" });
  }

  function pickType(t: string) {
    remember({ type: t });
    setTypeState(t);
    if (t === "") {
      // "All" returns to the home layout.
      remember({ grid: false, sort: "relevance" });
      setGridMode(false);
      setSortState("relevance");
    }
  }
  function showAll(s: SortId) {
    remember({ type: "", sort: s, grid: true });
    setTypeState("");
    setSortState(s);
    setGridMode(true);
  }
  function pickSort(s: SortId) {
    setSortOpen(false);
    if (isHome) return showAll(s);
    remember({ sort: s });
    setSortState(s);
  }
  function sell() {
    if (!authed) return openAuth();
    router.push("/create/new?mode=listing");
  }

  let body: React.ReactNode;
  let bodyKey = "sk";
  if (isHome) {
    if (!authed || !home) {
      body = <HomeSkeleton />;
    } else if (home.noCampus) {
      bodyKey = "msg";
      body = (
        <Message
          title="Set your campus to shop"
          body="The marketplace shows listings from people on your campus."
          action={{ label: "Set my campus", onClick: () => router.push("/settings/campus") }}
        />
      );
    } else if (home.error && home.trending.length === 0) {
      bodyKey = "msg";
      body = <Message title="Couldn't load the marketplace" body={home.error} action={{ label: "Try again", onClick: () => setReloadTick((n) => n + 1) }} />;
    } else {
      bodyKey = "home";
      body = (
        <div className="space-y-7">
          <VerifiedStrip />
          {home.trending.length === 0 ? (
            <Message title="No listings on your campus yet" body="Be the first to sell something." action={{ label: "Sell something", onClick: sell }} />
          ) : (
            <section>
              <SectionHead icon="fire" title="Trending around Campus" onSeeAll={() => showAll("relevance")} />
              <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-6">
                {home.trending.map((p, i) => (
                  <div key={p.id} className={`min-w-0 ${i >= 4 ? "hidden md:block" : ""}`}>
                    <MarketCard post={p} priority={i < 2} />
                  </div>
                ))}
              </div>
            </section>
          )}
          {home.fresh.length > 0 && (
            <section>
              <SectionHead icon="bag2" title="Fresh on Anaija" onSeeAll={() => showAll("newest")} />
              <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-6">
                {home.fresh.map((p, i) => (
                  <div key={p.id} className={`min-w-0 ${i >= 4 ? "hidden md:block" : ""}`}>
                    <MarketCard post={p} />
                  </div>
                ))}
              </div>
            </section>
          )}
          <ServicesStrip onExplore={() => pickType("service")} />
        </div>
      );
    }
  } else if (!authed || !cur) {
    body = <GridSkeleton />;
  } else if (cur.noCampus) {
    bodyKey = "msg";
    body = (
      <Message
        title="Set your campus to shop"
        body="The marketplace shows listings from people on your campus."
        action={{ label: "Set my campus", onClick: () => router.push("/settings/campus") }}
      />
    );
  } else if (cur.error && cur.items.length === 0) {
    bodyKey = "msg";
    body = <Message title="Couldn't load the marketplace" body={cur.error} action={{ label: "Try again", onClick: () => setReloadTick((n) => n + 1) }} />;
  } else if (cur.items.length === 0) {
    bodyKey = "msg";
    body = (
      <Message
        title="No listings on your campus yet"
        body={type ? "Nothing in this category yet. Try All." : "Be the first to sell something."}
        action={type ? { label: "Show all", onClick: () => pickType("") } : { label: "Sell something", onClick: sell }}
      />
    );
  } else {
    bodyKey = `grid|${type}|${sort}`;
    const typeLabel = TYPES.find((t) => t.id === type)?.label ?? "All listings";
    const sortLabel = SORTS.find((s) => s.id === sort)?.label ?? "";
    body = (
      <>
        <div className="flex items-center justify-between pb-3">
          <h2 className="t-title text-fg">{typeLabel}</h2>
          <span className="text-[12px] font-semibold text-muted">{sortLabel}</span>
        </div>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">
          {cur.items.map((p, i) => (
            <MarketCard key={p.id} post={p} priority={i < 4} />
          ))}
        </div>
        <div ref={sentinel} className="h-px" />
        {cur.loadingMore ? (
          <MoreSkeleton />
        ) : cur.error ? (
          <div className="grid h-14 place-items-center">
            <button
              type="button"
              onClick={loadMore}
              className="h-9 rounded-full bg-surface-subtle px-4 text-[13px] font-semibold text-fg transition-colors active:bg-surface-interactive"
            >
              Retry loading more
            </button>
          </div>
        ) : null}
      </>
    );
  }

  return (
    <div className="mx-auto w-full max-w-[1100px] px-3 pb-8 md:px-4">
      <>
      <div className="flex items-end gap-3 px-1 pb-3" style={{ paddingTop: "calc(14px + env(safe-area-inset-top))" }}>
        <div className="min-w-0 flex-1">
          <h1 className="t-hero truncate text-fg">Marketplace</h1>
          <p className="mt-2 text-[15px] text-muted">Buy and sell on your campus</p>
        </div>
        <button
          type="button"
          onClick={sell}
          className="inline-flex h-11 shrink-0 items-center gap-1.5 rounded-full bg-brand px-5 text-[14px] font-extrabold text-brand-fg shadow-[0_10px_28px_-10px_rgba(0,0,0,0.6)] transition-transform active:scale-95"
        >
          <Icon name="plus" weight="strong" className="size-[18px]" />
          Sell
        </button>
      </div>
      <header
        className="material sticky z-30 -mx-3 px-3 pb-3 pt-2 md:mx-0 md:px-0"
        style={{ top: "env(safe-area-inset-top)" }}
      >
        <div className="flex items-center gap-2">
          <Link
            href="/search"
            aria-label="Search listings"
            className="flex h-11 min-w-0 flex-1 items-center gap-2.5 press rounded-[14px] bg-surface-subtle px-3.5 text-muted transition-colors hover:bg-surface-interactive"
          >
            <Icon name="search" className="size-[18px] shrink-0" />
            <span className="truncate text-body">Search listings</span>
          </Link>
          <div ref={sortRef} className="relative shrink-0">
            <button
              type="button"
              aria-label="Sort listings"
              aria-expanded={sortOpen}
              onClick={() => setSortOpen((o) => !o)}
              className={HDR_ICON}
            >
              <Icon name="tuning2" weight="strong" className="size-[22px]" />
            </button>
            {sortOpen && (
              <div className="mk-pop absolute right-0 top-full z-40 mt-2 w-52 overflow-hidden rounded-2xl bg-card-elevated/90 p-1 shadow-[var(--sh-float)] backdrop-blur-2xl">
                {SORTS.map((s) => {
                  const on = !isHome && sort === s.id;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => pickSort(s.id)}
                      className={`flex h-10 w-full items-center justify-between rounded-xl px-3 text-[14px] font-semibold transition-colors hover:bg-fg/5 active:bg-fg/5 ${
                        on ? TEXT_YELLOW : "text-fg"
                      }`}
                    >
                      {s.label}
                      {on && <span aria-hidden>✓</span>}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
        <div ref={chipsRef} className="no-scrollbar -mx-3 mt-2.5 flex items-center gap-2 overflow-x-auto overscroll-x-contain px-3 md:mx-0 md:px-0">
          {TYPES.map((t) => {
            const on = type === t.id;
            return (
              <button
                key={t.id || "all"}
                type="button"
                onClick={(e) => {
                  pickType(t.id);
                  centerChip(e.currentTarget);
                }}
                aria-pressed={on}
                className={`inline-flex h-10 shrink-0 items-center gap-2 rounded-full px-4 text-[14px] font-bold transition-[background-color,color,transform] active:scale-95 motion-reduce:active:scale-100 ${
                  on ? BTN_WHITE : "bg-surface-subtle text-fg hover:bg-surface-interactive"
                }`}
              >
                {t.icon && <Icon name={t.icon} tone={t.tone} filled className="size-[18px]" />}
                {t.label}
              </button>
            );
          })}
        </div>
      </header>
    </>
      <div className="pt-1">
        <div key={bodyKey} className="mk-in">
          {body}
        </div>
      </div>
    </div>
  );
}

/* eslint-disable @next/next/no-img-element */
"use client";
import { openAuth } from "@/lib/auth/auth-modal";
import { useOpenStory } from "@/lib/stories/story-host";
import { MoreSkeleton } from "@/components/ui/skeleton";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";

import { DiscoverGrid, DiscoverSkeleton } from "@/components/discover/discover-grid";
import { PostViewer } from "@/components/discover/post-viewer";
import { Icon, type IconName } from "@/components/ui/icon";
import { Lightbox } from "@/components/ui/lightbox";
import { HomePost } from "@/components/home/home-post";
import type { DiscoverItem } from "@/lib/api/discover";
import type { Post } from "@/lib/api/feed-types";
import { ApiError } from "@/lib/api/client";
import { usersApi, type UserProfile } from "@/lib/api/users";
import { useAuth } from "@/lib/auth/auth-context";
import { onCacheClear } from "@/lib/cache/swr";
import { toggleFollow, useIsFollowing } from "@/lib/feed/follow-store";
import { formatCount } from "@/lib/format";
import { usePaged } from "@/lib/paged/use-paged";
import { isReel, isTile, loadLiked, loadPosts, loadReposts, loadSaved, postsView, type PostsCursor } from "@/lib/profile/feeds";
import { useProfile } from "@/lib/profile/use-profile";
import { useStoryRing, type StoryRingState } from "@/lib/stories/use-story-ring";
import { ProfileMenu } from "./profile-menu";
import { StoryRingAvatar } from "./story-ring-avatar";

type ListTab = "posts" | "updates" | "reels" | "reposts" | "liked" | "saved";
type TabId = ListTab | "info";

// The plus on your own avatar (mobile) opens the composer with Story focused.
const STORY_COMPOSER_HREF = "/create/new?mode=story";

const TABS: { id: TabId; label: string }[] = [
  { id: "posts", label: "Posts" },
  { id: "reels", label: "Media" },
  { id: "updates", label: "Updates" },
  { id: "reposts", label: "Reposts" },
  { id: "saved", label: "Favorites" },
  { id: "liked", label: "Liked" },
  { id: "info", label: "About" },
];

// Official Solar icons: outline when inactive, bold when active. Brand yellow is only used on the active tab.
const TAB_ICON: Record<TabId, IconName> = {
  posts: "galleryWide",
  reels: "clapperboard",
  updates: "notebookMinimalistic",
  reposts: "repeat",
  saved: "bookmark",
  liked: "heart",
  info: "infoCircle",
};

const EMPTY_POSTS: Post[] = [];
const noopVisible = () => {};

// Narrow phones (iPhone SE 1st gen / mini-width Androids): the header trades a little size for fit.
const COMPACT = "(max-width: 374px)";
function useCompact() {
  return useSyncExternalStore(
    (cb) => {
      const m = window.matchMedia(COMPACT);
      m.addEventListener("change", cb);
      return () => m.removeEventListener("change", cb);
    },
    () => window.matchMedia(COMPACT).matches,
    () => false,
  );
}

// Remembered across leaving the profile (opening a post's page) and coming back: the selected tab, and the scroll
// position of each tab. Module scope, so a remount lands exactly where the viewer left.
const tabMem = new Map<string, TabId>();
const scrollMem = new Map<string, number>();
onCacheClear(() => {
  tabMem.clear();
  scrollMem.clear();
});

interface PagedLike {
  data: { hasMore: boolean; loadingMore: boolean; moreError: boolean; error: string | null } | null;
  loading: boolean;
  reload: () => void;
  loadMore: (force?: boolean) => void;
  patch: (id: number, p: Partial<Post>) => void;
  remove: (id: number) => void;
}

const EMPTY_COPY: Record<ListTab, { title: string; sub: string }> = {
  posts: { title: "No posts yet", sub: "Everything shared shows up here" },
  reels: { title: "No media yet", sub: "Videos and posts with audio show up here" },
  updates: { title: "No updates yet", sub: "Polls, documents, publications and announcements show up here" },
  reposts: { title: "No reposts yet", sub: "Posts reposted from the feed show up here" },
  liked: { title: "No likes yet", sub: "Posts you like will show up here" },
  saved: { title: "No favorites yet", sub: "Tap the bookmark on anything you want to find again" },
};

const WARM_GLOW = "bg-[radial-gradient(70%_90%_at_18%_0%,color-mix(in_srgb,var(--c-brand)_12%,transparent),transparent_70%)]";

// Message state: visible tonal glass with a hairline ring so it never melts into the header.
const MESSAGE_MOBILE = "bg-fg/25 text-fg backdrop-blur-md hover:bg-fg/30";
const MESSAGE_DESKTOP = "bg-surface-elevated text-fg hover:bg-fg/20";

function safeHref(raw: string): { href: string; label: string } | null {
  const t = raw.trim();
  if (!t) return null;
  try {
    const u = new URL(/^https?:\/\//i.test(t) ? t : `https://${t}`);
    if (u.protocol !== "http:" && u.protocol !== "https:") return null;
    const path = u.pathname === "/" ? "" : u.pathname;
    return { href: u.toString(), label: `${u.host.replace(/^www\./, "")}${path}` };
  } catch {
    return null;
  }
}

export function ProfileSkeleton() {
  return (
    <div className="mx-auto w-full max-w-[935px] overflow-x-clip" aria-hidden="true">
      <div className="flex items-start gap-4 px-4 pb-4 pt-24 md:gap-8 md:px-6 md:pt-8">
        <div className="sk-block size-[98px] shrink-0 rounded-full md:order-first md:size-[160px]" />
        <div className="order-first flex-1 space-y-3 md:order-none">
          <div className="sk-block h-6 w-44 max-w-full rounded-full" />
          <div className="sk-block h-4 w-28 rounded-full" />
          <div className="sk-block h-10 w-56 max-w-full rounded-full" />
        </div>
      </div>
      <div className="mt-4">
        <DiscoverSkeleton />
      </div>
    </div>
  );
}

function GlassBtn({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className="press grid size-10 place-items-center rounded-full bg-black/40 text-white backdrop-blur-xl"
    >
      {children}
    </button>
  );
}

function RoundBtn({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className="press grid size-11 place-items-center rounded-full bg-surface-interactive text-fg transition-colors hover:bg-surface-elevated"
    >
      {children}
    </button>
  );
}

function Stat({ value, label, href, inline }: { value: number; label: string; href?: string; inline?: boolean }) {
  const inner = inline ? (
    <>
      <span className="text-section font-extrabold tracking-tight text-fg">{formatCount(value)}</span>{" "}
      <span className="text-[15px] text-fg/55">{label}</span>
    </>
  ) : (
    <>
      <p className="text-[19px] font-extrabold leading-none tracking-tight text-fg min-[375px]:text-[21px]">{formatCount(value)}</p>
      <p className="mt-px text-[13px] leading-tight text-fg/55 min-[375px]:text-body md:mt-1 md:leading-normal">{label}</p>
    </>
  );
  return href ? (
    <Link href={href} className="block transition hover:opacity-80">
      {inner}
    </Link>
  ) : (
    <div>{inner}</div>
  );
}

// Avatar with its story ring; the blue + (mobile, own profile only) opens the composer on Story.
function AvatarBlock({
  profile,
  size,
  ring,
  showAdd,
  onView,
  onAddStory,
}: {
  profile: UserProfile;
  size: number;
  ring: StoryRingState;
  showAdd: boolean;
  onView: () => void;
  onAddStory: () => void;
}) {
  const outer = size + 10;
  const openStory = useOpenStory();
  return (
    <span className="relative inline-block shrink-0" style={{ width: outer, height: outer }}>
      <button
        type="button"
        aria-label={ring !== "none" ? "View story" : "View profile picture"}
        disabled={!profile.avatar && ring === "none"}
        onClick={() => {
          if (ring !== "none" && openStory(profile.id)) return;
          onView();
        }}
        className="block rounded-full transition hover:opacity-95"
      >
        <StoryRingAvatar url={profile.avatar} name={profile.name ?? profile.username} size={size} ring={ring} />
      </button>
      {showAdd && (
        <button
          type="button"
          aria-label="Add to your story"
          onClick={onAddStory}
          className="absolute bottom-[3%] right-[3%] grid size-[30px] place-items-center rounded-full bg-brand text-brand-fg ring-[3px] ring-bg transition active:scale-90"
        >
          <Icon name="plus" weight="strong" className="size-[19.4px]" />
        </button>
      )}
    </span>
  );
}

function NameRow({ profile, className }: { profile: UserProfile; className: string }) {
  return (
    <div className="flex min-w-0 items-center gap-1.5">
      <h1 className={`truncate font-bold tracking-[-0.024em] ${className}`}>{profile.name ?? profile.username}</h1>
      {profile.campus_verified && <Icon name="verifiedCheck" filled className="size-[19.4px] shrink-0 text-brand" />}
    </div>
  );
}

// Link shown under the bio: plain coloured text, no pill, no icon. First link only; "+N" jumps to the About tab for the rest.
function BioLink({ links, onMore }: { links: string[]; onMore: () => void }) {
  const parsed = links.map(safeHref).filter((x): x is { href: string; label: string } => x !== null);
  const first = parsed[0];
  if (!first) return null;
  const extra = parsed.length - 1;
  return (
    <div className="mt-1 flex min-w-0 items-center gap-2.5 md:mt-3">
      <a
        href={first.href}
        target="_blank"
        rel="noopener noreferrer nofollow"
        className="inline-flex min-w-0 max-w-full items-center text-[13px] font-semibold text-info transition hover:opacity-80 active:opacity-70"
      >
        <span className="truncate">{first.label}</span>
      </a>
      {extra > 0 && (
        <button type="button" onClick={onMore} className="shrink-0 text-[13px] font-semibold text-fg/55 transition hover:text-fg">
          +{extra} more
        </button>
      )}
    </div>
  );
}

function InfoRow({
  icon,
  label,
  value,
  href,
  tile = "bg-fg/[0.07] text-fg/70",
}: {
  icon: IconName;
  label: string;
  value: string;
  href?: string;
  tile?: string;
}) {
  const inner = (
    <div className="flex items-center gap-3 px-4 py-3">
      <span className={`grid size-9 shrink-0 place-items-center rounded-xl ${tile}`}>
        <Icon name={icon} filled className="size-[19.4px]" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-fg/40">{label}</p>
        <p className={`mt-0.5 truncate text-[15px] font-semibold ${href ? "text-info" : "text-fg"}`}>{value}</p>
      </div>
    </div>
  );
  return href ? (
    <a href={href} target="_blank" rel="noopener noreferrer nofollow" className="block transition hover:bg-fg/[0.04] active:bg-fg/[0.06]">
      {inner}
    </a>
  ) : (
    <div>{inner}</div>
  );
}

function InfoPanel({ profile }: { profile: UserProfile }) {
  const tagline = (profile.tagline ?? "").trim();
  const location = (profile.location ?? "").trim();
  const campus = profile.institution ? (profile.institution.short_name ?? profile.institution.name) : "";
  const links = profile.links.map((l) => ({ raw: l, parsed: safeHref(l) })).filter((l) => l.raw.trim());
  const empty = !tagline && !location && !campus && links.length === 0;

  if (empty) return <TabMessage title="Nothing here yet" sub="Tagline, location and links show up here" />;

  const card = "overflow-hidden rounded-2xl bg-surface-subtle";
  const label = "mb-2 px-1 text-[11px] font-bold uppercase tracking-wider text-fg/40";

  return (
    <div className="space-y-5 px-4 py-4 md:px-0">
      {tagline && (
        <div className="rounded-2xl bg-surface-subtle p-4">
          <div className="flex items-start gap-3">
            <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-fg/[0.07] text-fg/70">
              <Icon name="chatRoundDots" filled className="size-[19.4px]" />
            </span>
            <p className="min-w-0 flex-1 whitespace-pre-line pt-1.5 text-[15px] font-medium leading-snug text-fg">{tagline}</p>
          </div>
        </div>
      )}

      {(campus || location) && (
        <section>
          <p className={label}>Details</p>
          <div className={card}>
            {campus && <InfoRow icon="buildings" label="Campus" value={campus} tile="bg-brand/15 text-brand" />}
            {location && <InfoRow icon="pointOnMap" label="Location" value={location} />}
          </div>
        </section>
      )}

      {links.length > 0 && (
        <section>
          <p className={label}>Links</p>
          <div className={card}>
            {links.map(({ raw, parsed }) => (
              <InfoRow
                key={raw}
                icon="link"
                label="Website"
                value={parsed ? parsed.label : raw}
                href={parsed?.href}
                tile="bg-info/15 text-info"
              />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

export function ProfileView({ username }: { username: string }) {
  const router = useRouter();
  const { status, user } = useAuth();
  const compact = useCompact();
  const authed = status === "authed";
  const own = user?.username === username;
  const mk = username.toLowerCase();

  const { profile, error, loading, reload } = useProfile(username, authed);
  const ring = useStoryRing(profile?.id, authed && !!profile);
  const [tab, setTab] = useState<TabId>(() => tabMem.get(mk) ?? "posts");
  const [visited, setVisited] = useState<ReadonlySet<TabId>>(() => new Set<TabId>([...TABS.map((t) => t.id)]));
  const [viewer, setViewer] = useState<{ items: DiscoverItem[]; index: number } | null>(null);
  const [lightbox, setLightbox] = useState<{ url: string; round: boolean } | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<number | null>(null);
  const leaving = useRef(false);

  useEffect(() => {
    if (status === "guest") openAuth();
  }, [status, router]);
  useEffect(
    () => () => {
      if (toastTimer.current !== null) window.clearTimeout(toastTimer.current);
    },
    [],
  );

  // Remember the scroll position of the selected tab. Stops the moment a post page is opened, so the router's own
  // scroll reset can never overwrite it.
  useEffect(() => {
    leaving.current = false;
    let raf = 0;
    const onScroll = () => {
      if (raf || leaving.current) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        if (!leaving.current) scrollMem.set(`${mk}|${tab}`, window.scrollY);
      });
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(raf);
    };
  }, [mk, tab]);

  const loadPostsCb = useCallback((c: PostsCursor | null, s?: AbortSignal) => loadPosts(username, c, s), [username]);
  const loadRepostsCb = useCallback((c: number | null, s?: AbortSignal) => loadReposts(username, c, s), [username]);
  const posts = usePaged<Post, PostsCursor>({
    id: `posts:${username}`,
    enabled: authed && (visited.has("posts") || visited.has("reels") || visited.has("updates")),
    load: loadPostsCb,
  });
  const reposts = usePaged<Post, number>({ id: `reposts:${username}`, enabled: authed && visited.has("reposts"), load: loadRepostsCb });
  const liked = usePaged<Post, string>({ id: `liked:${username}`, enabled: authed && own && visited.has("liked"), load: loadLiked });
  const saved = usePaged<Post, number>({ id: `saved:${username}`, enabled: authed && own && visited.has("saved"), load: loadSaved });

  const postsList = useMemo(() => postsView(posts.data?.items ?? EMPTY_POSTS, posts.data?.cursor ?? null), [posts.data]);
  const reels = useMemo(() => postsList.filter(isReel), [postsList]);
  const tiles = useMemo(() => postsList.filter(isTile), [postsList]);
  const updates = useMemo(() => postsList.filter((p) => !isTile(p)), [postsList]);

  const lists: Record<ListTab, { items: Post[]; src: PagedLike }> = {
    posts: { items: tiles, src: posts },
    updates: { items: updates, src: posts },
    reels: { items: reels, src: posts },
    reposts: { items: reposts.data?.items ?? EMPTY_POSTS, src: reposts },
    liked: { items: liked.data?.items ?? EMPTY_POSTS, src: liked },
    saved: { items: saved.data?.items ?? EMPTY_POSTS, src: saved },
  };

  const isInfo = tab === "info";
  const listTab: ListTab = isInfo ? "posts" : tab;
  const isPrivateTab = !own && (tab === "liked" || tab === "saved");
  const cur = lists[listTab];
  const src = cur.src;
  const curItems = isPrivateTab || isInfo ? EMPTY_POSTS : cur.items;

  const grid = useMemo<DiscoverItem[]>(
    () => curItems.map((p) => ({ id: String(p.id), kind: p.type === "listing" ? "listing" : "post", post: p, src: null, slot: 0 })),
    [curItems],
  );

  // Coming back from a post page: put the tab's scroll position back before paint, and re-assert it for two frames
  // because the router may reset scroll right after mount.
  const restoredFor = useRef<string | null>(null);
  const hasContent = !!profile && curItems.length > 0;
  useLayoutEffect(() => {
    const k = `${mk}|${tab}`;
    if (!hasContent || restoredFor.current === k) return;
    restoredFor.current = k;
    const y = scrollMem.get(k) ?? 0;
    if (y <= 0) return;
    window.scrollTo(0, y);
    let r2 = 0;
    const r1 = requestAnimationFrame(() => {
      window.scrollTo(0, y);
      r2 = requestAnimationFrame(() => window.scrollTo(0, y));
    });
    return () => {
      cancelAnimationFrame(r1);
      cancelAnimationFrame(r2);
      restoredFor.current = null;
    };
  }, [hasContent, mk, tab]);

  const hasMore = !isInfo && !isPrivateTab && (src.data?.hasMore ?? false);
  const loadingMore = src.data?.loadingMore ?? false;
  const moreError = src.data?.moreError ?? false;
  const loadMore = src.loadMore;
  const sentinel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = sentinel.current;
    if (!el || !hasMore) return;
    const io = new IntersectionObserver((es) => es[0]?.isIntersecting && loadMore(), { rootMargin: "900px 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, [grid.length, hasMore, loadingMore, moreError, loadMore, tab]);

  const following = useIsFollowing(profile?.id, profile?.is_following ?? false);

  function flash(m: string) {
    setToast(m);
    if (toastTimer.current !== null) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 2000);
  }

  function selectTab(t: TabId) {
    tabMem.set(mk, t);
    setTab(t);
    setVisited((prev) => (prev.has(t) ? prev : new Set(prev).add(t)));
  }

  // Instagram's flow: a tile opens that person's posts as a feed (a pushed page), starting at the tapped post.
  // The Media tab is the exception: its tiles are reels, so they open the immersive viewer scoped to this profile.
  function openTile(i: number) {
    const it = grid[i];
    if (!it) return;
    if (tab === "reels") {
      setViewer({ items: grid, index: i });
      return;
    }
    leaving.current = true;
    scrollMem.set(`${mk}|${tab}`, window.scrollY);
    router.push(`/u/${encodeURIComponent(username)}/posts?post=${it.post.id}&tab=${tab}`);
  }

  async function onFollow() {
    if (!profile) return;
    const r = await toggleFollow(profile.id, following);
    if (r === null) flash("Unable to update follow");
    else reload();
  }

  function onMessage() {
    if (!profile) return;
    usersApi
      .openConversation(profile.id)
      .then((r) => router.push(`/messages/${r.conversation_id}`))
      .catch((e: unknown) => flash(e instanceof ApiError ? e.message : "Couldn't open the conversation"));
  }

  async function onShare() {
    if (!profile) return;
    const url = `${window.location.origin}/u/${profile.username}`;
    try {
      if (navigator.share) await navigator.share({ url, text: `${profile.name ?? profile.username} (@${profile.username}) on Anaija` });
      else {
        await navigator.clipboard.writeText(url);
        flash("Link copied");
      }
    } catch {
      /* cancelled */
    }
  }

  if (status === "loading" || status === "guest" || (loading && !profile)) return <ProfileSkeleton />;
  if (!profile) {
    const notFound = error?.status === 404;
    return (
      <div className="grid min-h-[70dvh] place-items-center px-6 text-center">
        <div>
          <p className="text-[17px] font-bold text-fg">{notFound ? "User not found" : "Couldn't load profile"}</p>
          <p className="mt-1.5 text-secondary text-muted">
            {notFound ? "This account doesn't exist or isn't available." : (error?.message ?? "Check your connection and try again.")}
          </p>
          {!notFound && (
            <button type="button" onClick={reload} className="mt-5 h-10 rounded-full bg-brand px-5 text-secondary font-extrabold text-brand-fg">
              Reload profile
            </button>
          )}
        </div>
      </div>
    );
  }

  const bio = (profile.bio ?? "").trim();
  const total = profile.counts.posts + profile.counts.listings;
  const viewAvatar = () => profile.avatar && setLightbox({ url: profile.avatar, round: true });
  const addStory = () => router.push(STORY_COMPOSER_HREF);
  const goInfo = () => selectTab("info");

  let body: React.ReactNode;
  if (isInfo) {
    body = <InfoPanel profile={profile} />;
  } else if (isPrivateTab) {
    body = <TabMessage title={tab === "liked" ? "Likes are private" : "Favorites are private"} />;
  } else if ((src.loading && !src.data) || (!src.data && !src.loading && visited.has(tab) && grid.length === 0 && !src.data)) {
    body = <DiscoverSkeleton />;
  } else if (src.data?.error && grid.length === 0) {
    body = <TabMessage title="Couldn't load" sub={src.data.error} action={{ label: "Try again", onClick: src.reload }} />;
  } else if (grid.length === 0 && !hasMore) {
    body = <TabMessage title={EMPTY_COPY[listTab].title} sub={EMPTY_COPY[listTab].sub} />;
  } else {
    body = (
      <>
        {tab === "updates" ? (
          <div className="w-full max-w-[11cm] px-4 md:px-0 [&_[aria-roledescription=carousel]]:!aspect-[4/5]">
            {curItems.map((p, i) => (
              <div key={p.id} className="pt-4">
                <HomePost post={p} index={i} active={false} onVisible={noopVisible} patch={src.patch} onRemove={src.remove} flush />
              </div>
            ))}
          </div>
        ) : (
          <DiscoverGrid items={grid} videoBadge="clapper" routeAll onOpen={openTile} />
        )}
        <div ref={sentinel} className="h-px" />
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
    <div className="mx-auto w-full max-w-[935px] overflow-x-clip pb-8">
      {/* ───────── MOBILE header: plain black with a faint brand glow, no cover ───────── */}
      <section className="relative isolate overflow-hidden md:hidden">
        <span className={`absolute inset-0 -z-10 ${WARM_GLOW}`} />

        <div
          className="absolute inset-x-0 top-0 z-10 flex items-center justify-between px-3"
          style={{ paddingTop: "calc(env(safe-area-inset-top) + 8px)" }}
        >
          {own ? (
            <GlassBtn label="Edit profile" onClick={() => router.push("/settings/edit")}>
              <Icon name="edit" weight="strong" className="size-[24.6px]" />
            </GlassBtn>
          ) : (
            <GlassBtn label="Back" onClick={() => router.back()}>
              <Icon name="back" weight="strong" className="size-[24.6px]" />
            </GlassBtn>
          )}
          <div className="flex items-center gap-2">
            <GlassBtn label="Share profile" onClick={() => void onShare()}>
              <Icon name="shareArrow" weight="strong" className="size-[24.6px]" />
            </GlassBtn>
            {own ? (
              <GlassBtn label="Settings" onClick={() => router.push("/settings")}>
                <Icon name="hamburgerMenu" weight="strong" className="size-[24.6px]" />
              </GlassBtn>
            ) : (
              <GlassBtn label="More options" onClick={() => setMenuOpen(true)}>
                <Icon name="menuDots" filled className="size-[24.6px]" />
              </GlassBtn>
            )}
          </div>
        </div>

        <div className="relative px-4 pb-2" style={{ paddingTop: "calc(env(safe-area-inset-top) + 58px)" }}>
          <div className="flex items-start justify-between gap-3 min-[375px]:gap-4">
            <div className="min-w-0 flex-1 pt-1">
              <NameRow profile={profile} className="text-[21px] leading-[1.1] text-fg min-[375px]:text-[25px]" />
              <p className="truncate text-[14px] leading-tight text-fg/55 min-[375px]:text-[15px]">@{profile.username}</p>
              <div className="mt-1 flex items-start gap-4 min-[375px]:gap-7">
                <Stat value={profile.counts.following} label="Following" href={`/u/${profile.username}/following`} />
                <Stat value={profile.counts.followers} label="Followers" href={`/u/${profile.username}/followers`} />
                <Stat value={total} label="Posts" />
              </div>
            </div>
            <AvatarBlock profile={profile} size={compact ? 76 : 88} ring={ring} showAdd={own} onView={viewAvatar} onAddStory={addStory} />
          </div>

          {/* Bio spans the full width, like TikTok: it is not boxed into the stats column. */}
          {bio && <p className="mt-1 line-clamp-4 whitespace-pre-line break-words text-[15px] leading-[1.25] text-fg/90">{bio}</p>}
          <BioLink links={profile.links} onMore={goInfo} />
          {own && (
            <Link href="/invite" className="press mt-2 inline-flex h-9 items-center gap-2 rounded-full bg-surface-interactive px-4 text-[14px] font-bold text-fg">
              <Icon name="userPlus" tone="mint" className="size-5" />
              Invite friends
            </Link>
          )}

          {!own && (
            <button
              type="button"
              onClick={() => (following ? onMessage() : void onFollow())}
              className={`mt-1.5 h-11 w-full rounded-full text-[15px] font-bold transition active:scale-98 ${
                following ? MESSAGE_MOBILE : "bg-brand text-brand-fg hover:bg-brand-hover"
              }`}
            >
              {following ? "Message" : "Follow"}
            </button>
          )}
        </div>
      </section>

      {/* ───────── DESKTOP header: TikTok-web layout on plain black, with a warm glow ───────── */}
      <section className="relative isolate hidden overflow-hidden px-6 pb-6 pt-9 md:block">
        <span className={`absolute inset-0 -z-10 ${WARM_GLOW}`} />
        <div className="flex items-start gap-9">
          <AvatarBlock profile={profile} size={150} ring={ring} showAdd={false} onView={viewAvatar} onAddStory={addStory} />

          <div className="min-w-0 flex-1 pt-1.5">
            <div className="flex flex-wrap items-baseline gap-x-3">
              <NameRow profile={profile} className="text-[26px] leading-tight text-fg" />
              <span className="truncate text-label text-fg/50">@{profile.username}</span>
            </div>

            <div className="mt-3 flex items-center gap-6">
              <Stat inline value={profile.counts.following} label="Following" href={`/u/${profile.username}/following`} />
              <Stat inline value={profile.counts.followers} label="Followers" href={`/u/${profile.username}/followers`} />
              <Stat inline value={total} label="Posts" />
            </div>

            <div className="mt-4 flex items-center gap-2.5">
              {own ? (
                <>
                  <button
                    type="button"
                    onClick={() => router.push("/settings/edit")}
                    className="h-11 rounded-full bg-surface-interactive px-6 text-[15px] font-bold text-fg transition hover:bg-surface-elevated active:scale-98"
                  >
                    Edit profile
                  </button>
                  <RoundBtn label="Settings" onClick={() => router.push("/settings")}>
                    <Icon name="hamburgerMenu" weight="strong" className="size-[24.6px]" />
                  </RoundBtn>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => (following ? onMessage() : void onFollow())}
                  className={`h-11 min-w-[148px] rounded-full px-7 text-[15px] font-bold transition active:scale-98 ${
                    following ? MESSAGE_DESKTOP : "bg-brand text-brand-fg hover:bg-brand-hover"
                  }`}
                >
                  {following ? "Message" : "Follow"}
                </button>
              )}
              <RoundBtn label="Share profile" onClick={() => void onShare()}>
                <Icon name="shareArrow" weight="strong" className="size-[24.6px]" />
              </RoundBtn>
              {!own && (
                <RoundBtn label="More options" onClick={() => setMenuOpen(true)}>
                  <Icon name="menuDots" filled className="size-[24.6px]" />
                </RoundBtn>
              )}
            </div>

            {bio && <p className="mt-4 max-w-[620px] whitespace-pre-line text-[15px] leading-[1.45] text-fg/90">{bio}</p>}
            <BioLink links={profile.links} onMore={goInfo} />
            {own && (
              <Link href="/invite" className="press mt-2 inline-flex h-9 items-center gap-2 rounded-full bg-surface-interactive px-4 text-[14px] font-bold text-fg">
                <Icon name="userPlus" tone="mint" className="size-5" />
                Invite friends
              </Link>
            )}
          </div>
        </div>
      </section>

      {/* Tabs: seven icons share the width equally on mobile (no sideways scroll), labelled from md up. */}
      <div className="flex items-center justify-between md:px-6">
        <div role="tablist" className="flex w-full min-w-0 items-center md:w-auto md:gap-10">
          {TABS.map((t) => {
            const active = t.id === tab;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={active}
                aria-label={t.label}
                onClick={() => selectTab(t.id)}
                className={`relative flex min-w-0 flex-1 items-center justify-center gap-2.5 py-2.5 text-label font-bold transition md:flex-none md:shrink-0 md:pb-3 md:pt-2.5 ${
                  active ? "text-fg" : "text-fg/45 hover:text-fg/75"
                }`}
              >
                <Icon name={TAB_ICON[t.id]} filled={active} className={`size-[24.6px] shrink-0 transition-all duration-200 ${active ? "text-brand" : "text-fg"}`} />
                <span className="hidden md:inline">{t.label}</span>
                {active && (
                  <span className="absolute bottom-0 left-1/2 h-[3px] w-8 -translate-x-1/2 rounded-full bg-brand md:inset-x-0 md:left-0 md:w-auto md:translate-x-0" />
                )}
              </button>
            );
          })}
        </div>
      </div>

      <div key={tab} className="rise pt-0.5 md:px-6 md:pt-4">{body}</div>

      {toast && (
        <div className="pointer-events-none fixed inset-x-0 bottom-24 z-50 flex justify-center">
          <span className="rounded-full bg-black/80 px-3 py-1.5 text-xs font-semibold text-white">{toast}</span>
        </div>
      )}

      {menuOpen && (
        <ProfileMenu
          profile={profile}
          following={following}
          onClose={() => setMenuOpen(false)}
          onUnfollow={() => void onFollow()}
          onBlocked={() => router.back()}
          onToast={flash}
        />
      )}

      {lightbox && <Lightbox url={lightbox.url} round={lightbox.round} onClose={() => setLightbox(null)} />}

      {viewer && (
        <PostViewer items={viewer.items} startIndex={viewer.index} onClose={() => setViewer(null)} onPatch={src.patch} onRemove={src.remove} />
      )}
    </div>
  );
}

function TabMessage({ title, sub, action }: { title: string; sub?: string; action?: { label: string; onClick: () => void } }) {
  return (
    <div className="rise grid place-items-center px-6 py-20 text-center">
      <div>
        <p className="text-[15px] font-bold text-fg">{title}</p>
        {sub && <p className="mt-1 text-secondary text-muted">{sub}</p>}
        {action && (
          <button type="button" onClick={action.onClick} className="mt-5 h-10 rounded-full bg-brand px-5 text-secondary font-extrabold text-brand-fg">
            {action.label}
          </button>
        )}
      </div>
    </div>
  );
}

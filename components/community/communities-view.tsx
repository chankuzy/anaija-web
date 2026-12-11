"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { buttonClass } from "@/components/ui/button";
import { Icon, type IconName } from "@/components/ui/icon";
import { Sk } from "@/components/ui/skeleton";
import { UnreadBadge } from "@/components/ui/unread-badge";
import { useActivity } from "@/lib/activity/activity-context";
import { communitiesApi, type Community, type MineRow } from "@/lib/api/communities";
import { homeApi, type Pulse } from "@/lib/api/community-home";
import { useAuth } from "@/lib/auth/auth-context";
import { loginHref } from "@/lib/auth/next";
import { useRecent } from "@/lib/community/recent";
import { timeAgo } from "@/lib/format";
import { useNotificationsPanel } from "@/lib/notifications/panel-context";
import { usePullRefresh } from "@/lib/ui/use-pull-refresh";
import { CommunityAvatar } from "./community-avatar";
import { CATEGORIES, Chip, Cm, Empty, OfficialMark, Sheet, StatusChip, categoryLabel, useFetch } from "./kit";

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
const metaOf = (c: Community) => [categoryLabel(c.category), c.course_code, plural(c.members_count, "member", "members")].filter(Boolean).join(" · ");

const EASE = "ease-[cubic-bezier(0.32,0.72,0,1)]";
const PRESS = `transition-[transform,background-color,box-shadow] duration-300 ${EASE} active:scale-[0.97] motion-reduce:active:scale-100`;
const LIFT = "shadow-[0_1px_2px_rgba(0,0,0,0.04),0_10px_28px_-14px_rgba(0,0,0,0.22)]";
const ICON_BTN =
  "relative grid size-11 shrink-0 place-items-center rounded-full bg-surface-interactive text-fg transition-[background-color,transform] hover:bg-surface-elevated active:scale-90 motion-reduce:active:scale-100";

// ONE width rule for the page. Phones: full width. md: a 640px column. lg: 640px column + 40px gap + 320px sidebar.
const PAGE = "mx-auto w-full max-w-[640px] px-4 lg:max-w-[1000px]";
// Horizontal rails bleed to the screen edge on phones only; from md up they stop at the column edge.
const RAIL = "no-scrollbar -mx-4 flex gap-3 overflow-x-auto px-4 pb-3 -mb-3 md:mx-0 md:px-0";
const CARD = `overflow-hidden rounded-[28px] border border-line bg-surface-subtle ${LIFT}`;
// Flat full-width list (Discover): no card, hairline dividers, bleeds to the screen edges on phones.
const FLAT = "-mx-4 divide-y divide-line md:mx-0";

// Recommendation signals that exist today. A community is only recommended when at least one holds, and the reason shown
// is exactly that signal. Thresholds are deliberately plain; a real ranking needs the backend (see handoff notes).
const POPULAR = 25;
const BUSY = 10;
type Rec = { c: Community; reason: string };

function recommend(inst: number | null, pools: (Community[] | undefined)[]): Rec[] {
  const seen = new Set<number>();
  const rows: (Rec & { campus: boolean })[] = [];
  for (const pool of pools) {
    for (const c of pool ?? []) {
      if (seen.has(c.id)) continue;
      seen.add(c.id);
      if (c.is_member || c.request_status === "pending" || c.join_policy === "invite") continue;
      const campus = !!inst && c.institution_id === inst;
      const reason = campus
        ? "At your campus"
        : c.members_count >= POPULAR
          ? `Popular · ${plural(c.members_count, "member", "members")}`
          : c.posts_count >= BUSY
            ? `Active · ${plural(c.posts_count, "post", "posts")}`
            : null;
      if (reason) rows.push({ c, reason, campus });
    }
  }
  rows.sort((a, b) => Number(b.campus) - Number(a.campus) || b.c.members_count - a.c.members_count);
  return rows.slice(0, 8).map(({ c, reason }) => ({ c, reason }));
}

function Head({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="mb-3.5 flex items-center px-0.5">
      <h2 className="flex-1 text-[21px] font-extrabold leading-none tracking-[-0.02em] text-fg">{title}</h2>
      {children}
    </div>
  );
}

// iOS-style segmented control with a sliding thumb.
function Segmented<T extends string>({ value, onChange, options }: { value: T; onChange: (v: T) => void; options: { id: T; label: string }[] }) {
  const idx = Math.max(0, options.findIndex((o) => o.id === value));
  return (
    <div role="tablist" className="relative mb-3 grid rounded-full bg-surface-interactive p-[3px] md:max-w-[320px]" style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}>
      <span
        aria-hidden="true"
        className={`absolute inset-y-[3px] left-[3px] rounded-full bg-bg shadow-[0_1px_6px_rgba(0,0,0,0.18)] transition-transform duration-300 ${EASE}`}
        style={{ width: `calc((100% - 6px) / ${options.length})`, transform: `translateX(${idx * 100}%)` }}
      />
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          role="tab"
          aria-selected={o.id === value}
          onClick={() => onChange(o.id)}
          className={`relative z-10 h-8 rounded-full text-secondary font-bold transition-colors duration-200 ${o.id === value ? "text-fg" : "text-muted hover:text-fg"}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

function JoinPill({ c }: { c: Community }) {
  const joined = c.is_member;
  const pending = c.request_status === "pending";
  const label = joined ? "Joined" : pending ? "Requested" : c.join_policy === "open" ? "Open" : c.join_policy === "request" ? "Approval" : "Invite only";
  const tint = !joined && !pending && c.join_policy === "open" ? "bg-brand/15 text-brand-ink" : "bg-surface-interactive text-muted";
  return <span className={`shrink-0 rounded-full px-3 py-1.5 text-micro font-extrabold uppercase tracking-[0.08em] ${tint}`}>{label}</span>;
}

function CommunityRow({ c, reason, flush = false }: { c: Community; reason?: string | null; flush?: boolean }) {
  return (
    <Link href={`/c/${c.slug}`} className={`flex items-center gap-3.5 transition-colors active:bg-surface-interactive ${flush ? "px-4 py-3.5 md:px-0" : "rounded-2xl px-1 py-2.5"}`}>
      <CommunityAvatar url={c.avatar} name={c.name} size={52} />
      <span className="min-w-0 flex-1">
        <span className="flex min-w-0 items-center gap-1.5"><span className="truncate text-[16px] font-bold tracking-[-0.01em] text-fg">{c.name}</span>{c.academic_origin && <OfficialMark />}</span>
        <span className="mt-0.5 block truncate text-supporting text-muted">{metaOf(c)}</span>
        {reason && <span className="mt-0.5 block truncate text-supporting font-semibold text-brand-ink">{reason}</span>}
      </span>
      <JoinPill c={c} />
    </Link>
  );
}

function RowsSkeleton({ n = 4 }: { n?: number }) {
  return (
    <div role="status" aria-busy="true" aria-label="Loading" className={FLAT}>
      {Array.from({ length: n }, (_, i) => (
        <div key={i} className="flex items-center gap-3.5 px-4 py-3.5 md:px-0">
          <Sk className="size-[52px] rounded-full" />
          <div className="flex-1 space-y-2"><Sk className="h-3.5 w-40 max-w-full rounded-full" /><Sk className="h-3 w-56 max-w-full rounded-full" /></div>
        </div>
      ))}
    </div>
  );
}

// Soft brand wash behind a tile, so cards feel lit rather than flat.
const Wash = () => <span aria-hidden="true" className="pointer-events-none absolute inset-0 bg-gradient-to-br from-brand/[0.14] via-transparent to-transparent" />;

// ── Live now: the one thing worth interrupting the page for ───────────────────────────────────────
function LiveBanner({ p }: { p: Pulse | undefined }) {
  const s = (p?.sessions ?? []).find((x) => x.status === "live");
  if (!s) return null;
  return (
    <Link href={`/s/${s.code}`} className={`relative mt-6 flex items-center gap-3.5 overflow-hidden rounded-[26px] bg-brand p-4 text-brand-fg shadow-[0_14px_36px_-14px_rgba(0,0,0,0.45)] ${PRESS}`}>
      <span aria-hidden="true" className="pointer-events-none absolute -right-8 -top-12 size-36 rounded-full bg-white/20 blur-3xl" />
      <span className="relative grid size-11 shrink-0 place-items-center rounded-2xl bg-white/20">
        <span className="size-2.5 animate-pulse rounded-full bg-brand-fg" />
      </span>
      <span className="relative min-w-0 flex-1">
        <span className="block text-micro font-extrabold uppercase tracking-[0.12em] opacity-80">Live now</span>
        <span className="mt-0.5 block truncate text-[16px] font-extrabold tracking-tight">{s.title}</span>
        <span className="block truncate text-supporting opacity-80">{s.community.name} · {plural(s.participants_count, "participant", "participants")}</span>
      </span>
      <Icon name="chevronDown" className="relative size-5 shrink-0 -rotate-90 opacity-80" />
    </Link>
  );
}

// ── My communities ────────────────────────────────────────────────────────────────────────
function MineTile({ c }: { c: MineRow }) {
  return (
    <Link href={`/c/${c.slug}`} className={`relative flex w-[156px] shrink-0 flex-col overflow-hidden rounded-[26px] border border-line bg-surface-subtle p-4 ${LIFT} ${PRESS}`}>
      <Wash />
      <span className="relative w-fit">
        <CommunityAvatar url={c.avatar} name={c.name} size={52} />
        {c.chat_unread > 0 && (
          <span aria-label={`${c.chat_unread} unread chat messages`} className="absolute -right-2 -top-2 grid h-[22px] min-w-[22px] place-items-center rounded-full bg-brand px-1.5 text-[10px] font-extrabold text-brand-fg ring-2 ring-surface-subtle">
            {c.chat_unread > 99 ? "99+" : c.chat_unread}
          </span>
        )}
      </span>
      <span className="relative mt-3.5 line-clamp-2 block min-h-[34px] text-[14px] font-bold leading-[1.2] tracking-[-0.01em] text-fg">{c.name}</span>
      <span className={`relative mt-1.5 block truncate text-micro ${c.academic_origin ? "font-extrabold text-brand-ink" : "text-muted"}`}>{c.academic_origin ? "Official" : (c.course_code ?? categoryLabel(c.category))} · {c.members_count}</span>
    </Link>
  );
}

// ── Recommended: only communities with a real reason ──────────────────────────────────────────────
function RecTile({ r }: { r: Rec }) {
  const { c } = r;
  return (
    <Link href={`/c/${c.slug}`} className={`relative flex w-[180px] shrink-0 flex-col overflow-hidden rounded-[26px] border border-line bg-surface-subtle p-4 ${LIFT} ${PRESS}`}>
      <Wash />
      <CommunityAvatar url={c.avatar} name={c.name} size={56} />
      <span className="relative mt-3.5 line-clamp-2 block min-h-[34px] text-[14px] font-bold leading-[1.2] tracking-[-0.01em] text-fg">{c.name}</span>
      <span className="relative mt-1 flex items-center truncate text-micro text-muted">{c.academic_origin ? <OfficialMark /> : (c.course_code ?? categoryLabel(c.category))}</span>
      <span className="relative mt-2 line-clamp-2 block min-h-[28px] text-supporting font-semibold leading-[1.3] text-brand-ink">{r.reason}</span>
      <span className="relative mt-3 inline-flex w-fit rounded-full bg-fg px-3 py-1.5 text-micro font-extrabold uppercase tracking-[0.08em] text-bg">{c.join_policy === "open" ? "Join" : "Request"}</span>
    </Link>
  );
}

// ── Pulse: only what the backend returned, grouped, never padded ────────────────────────────────
function PulseRow({ href, icon, title, sub, tail }: { href: string; icon: IconName; title: string; sub: string; tail?: ReactNode }) {
  return (
    <Link href={href} className="flex items-center gap-3 px-4 py-3.5 transition-colors active:bg-surface-interactive">
      <span className="grid size-10 shrink-0 place-items-center rounded-[14px] bg-brand/15 text-brand-ink"><Icon name={icon} className="size-[18px]" /></span>
      <span className="min-w-0 flex-1">
        <span className="line-clamp-1 block text-[14px] font-semibold text-fg">{title}</span>
        <span className="mt-0.5 line-clamp-1 block text-supporting text-muted">{sub}</span>
      </span>
      {tail}
    </Link>
  );
}

function PulseCard({ p, loading }: { p: Pulse | undefined; loading: boolean }) {
  const rows: ReactNode[] = [];
  for (const s of (p?.sessions ?? []).slice(0, 3)) {
    rows.push(
      <PulseRow key={`s${s.id}`} href={`/s/${s.code}`} icon="eyeClosed" title={s.title}
        sub={`${s.community.name} · ${plural(s.posts_count, "post", "posts")} · ${plural(s.participants_count, "participant", "participants")}`}
        tail={<StatusChip status={s.status} />} />,
    );
  }
  for (const d of (p?.discussions ?? []).slice(0, 3)) {
    rows.push(<PulseRow key={`d${d.id}`} href={`/p/${d.id}`} icon="message" title={d.title} sub={`${d.community.name} · ${plural(d.comments ?? 0, "comment", "comments")}`} />);
  }
  for (const e of (p?.events ?? []).slice(0, 3)) {
    const when = new Date(e.event_at).toLocaleDateString("en-NG", { weekday: "short", day: "numeric", month: "short" });
    rows.push(<PulseRow key={`e${e.id}`} href={`/p/${e.id}`} icon="star" title={e.title} sub={`${e.community.name} · ${when}`} />);
  }
  return (
    <section>
      <Head title="What's happening" />
      <div className={`${CARD} divide-y divide-line`}>
        {loading && !p ? (
          <div className="space-y-3 p-4"><Sk className="h-10 w-full rounded-[14px]" /><Sk className="h-10 w-full rounded-[14px]" /></div>
        ) : rows.length === 0 ? (
          <p className="px-5 py-6 text-secondary leading-[1.45] text-muted">Quiet right now. Live sessions, active discussions and upcoming events from your communities show up here.</p>
        ) : rows}
      </div>
    </section>
  );
}

// ── Highlights: pinned and recent announcements, newly shared resources ───────────────────────────
function Highlights({ p }: { p: Pulse | undefined }) {
  const ann = [...(p?.announcements ?? [])].sort((a, b) => Number(!!b.pinned) - Number(!!a.pinned)).slice(0, 4);
  const res = (p?.resources ?? []).slice(0, 3);
  if (!ann.length && !res.length) return null;
  const card = `relative flex w-[240px] shrink-0 flex-col overflow-hidden rounded-[26px] border border-line bg-surface-subtle p-4 ${LIFT} ${PRESS}`;
  return (
    <section>
      <Head title="Highlights" />
      <div className={RAIL}>
        {ann.map((a) => (
          <Link key={`a${a.id}`} href={`/p/${a.id}`} className={card}>
            <Wash />
            <span className="relative flex items-center gap-2">
              <CommunityAvatar url={a.community.avatar} name={a.community.name} size={22} />
              <span className="min-w-0 flex-1 truncate text-supporting font-semibold text-muted">{a.community.name}</span>
              {a.pinned && <span className="rounded-full bg-brand/15 px-2 py-0.5 text-micro font-extrabold uppercase tracking-[0.08em] text-brand-ink">Pinned</span>}
            </span>
            <span className="relative mt-3 line-clamp-3 block text-[15px] font-bold leading-[1.3] tracking-[-0.01em] text-fg">{a.title}</span>
            <span className="relative mt-2 block text-supporting text-muted">Announcement · {timeAgo(a.created_at)}</span>
          </Link>
        ))}
        {res.map((r) => (
          <Link key={`r${r.id}`} href={`/c/${r.community.slug}?tab=library`} className={card}>
            <Wash />
            <span className="relative flex items-center gap-2">
              <CommunityAvatar url={r.community.avatar} name={r.community.name} size={22} />
              <span className="min-w-0 flex-1 truncate text-supporting font-semibold text-muted">{r.community.name}</span>
            </span>
            <span className="relative mt-3 line-clamp-3 block text-[15px] font-bold leading-[1.3] tracking-[-0.01em] text-fg">{r.title}</span>
            <span className="relative mt-2 block text-supporting text-muted">{[r.course_code, "Resource"].filter(Boolean).join(" · ")} · {timeAgo(r.created_at)}</span>
          </Link>
        ))}
      </div>
    </section>
  );
}

export function CommunitiesView() {
  const { status, user } = useAuth();
  const authed = status === "authed";
  const { unseen } = useActivity();
  const panel = useNotificationsPanel();
  const [cat, setCat] = useState<string | null>(null);
  const [scope, setScope] = useState<"campus" | "all" | null>(null);
  const [all, setAll] = useState(false);
  const [extra, setExtra] = useState<{ key: string; items: Community[]; more: boolean; page: number } | null>(null);
  const [moreBusy, setMoreBusy] = useState(false);

  const inst = user?.institution_id ?? null;
  const sc = scope ?? (inst ? "campus" : "all");
  const campus = sc === "campus" && !!inst;

  const mine = useFetch(authed ? "mine" : null, () => communitiesApi.mine());
  const mineList = [...(mine.data ?? [])].sort((a, b) => Number(b.chat_unread > 0) - Number(a.chat_unread > 0));
  const hasMine = mineList.length > 0;
  const pulse = useFetch(authed && hasMine ? "pulse" : null, () => homeApi.pulse());
  const recent = useRecent();
  const mineSlugs = new Set(mineList.map((c) => c.slug));
  const viewed = recent.filter((r) => !mineSlugs.has(r.slug)).slice(0, 6);

  // Recommended: same-campus communities plus the general listing, ranked by the signals in recommend().
  const recCampus = useFetch(authed && inst ? `rec:campus:${inst}` : null, () => homeApi.discoverAt({ institution_id: inst as number }));
  const recAll = useFetch(authed ? "rec:all" : null, () => communitiesApi.discover({}));
  const recs = authed ? recommend(inst, [recCampus.data?.items, recAll.data?.items]) : [];
  const recLoading = authed && recs.length === 0 && (recAll.loading || recCampus.loading);
  const recIds = new Set(recs.map((r) => r.c.id));

  const dkey = status === "loading" ? null : `disc2:${status}:${campus ? "campus" : "all"}:${cat ?? ""}`;
  const disc = useFetch(dkey, () => (campus && inst ? homeApi.discoverAt({ institution_id: inst, category: cat }) : communitiesApi.discover({ category: cat })));

  const more = extra?.key === dkey ? extra : null;
  const items = [...(disc.data?.items ?? []), ...(more?.items ?? [])].filter((c) => !c.is_member && !recIds.has(c.id));
  const hasMore = more ? more.more : (disc.data?.hasMore ?? false);
  const page = more?.page ?? 1;

  async function loadMore() {
    if (!dkey || moreBusy) return;
    setMoreBusy(true);
    try {
      const r = campus && inst
        ? await homeApi.discoverAt({ institution_id: inst, category: cat, page: page + 1 })
        : await communitiesApi.discover({ category: cat, page: page + 1 });
      setExtra({ key: dkey, items: [...(more?.items ?? []), ...r.items], more: r.hasMore, page: page + 1 });
    } catch {
      /* the button stays; try again */
    } finally {
      setMoreBusy(false);
    }
  }

  const { reload: reloadMine } = mine;
  const { reload: reloadPulse } = pulse;
  const { reload: reloadDisc } = disc;
  const { reload: reloadRecCampus } = recCampus;
  const { reload: reloadRecAll } = recAll;
  const { pull, refreshing } = usePullRefresh({
    enabled: true,
    onRefresh: () => {
      reloadMine();
      reloadPulse();
      reloadDisc();
      reloadRecCampus();
      reloadRecAll();
    },
  });

  return (
    <Cm>
      <div className={`${PAGE} pb-20 md:pt-8`}>
        <div aria-hidden style={{ height: pull }} className="flex items-end justify-center overflow-hidden">
          {pull > 8 && (
            <span
              className={`mb-2 size-5 rounded-full border-2 border-muted/40 border-t-fg ${refreshing ? "animate-spin" : ""}`}
              style={refreshing ? undefined : { transform: `rotate(${pull * 4}deg)` }}
            />
          )}
        </div>

        {/* Large title */}
        <header className="flex items-end gap-3 pt-4">
          <div className="min-w-0 flex-1">
            <h1 className="text-[38px] font-extrabold leading-none tracking-[-0.035em] text-fg">Communities</h1>
            <p className="mt-2 text-[15px] leading-[1.35] text-muted">Your campus. Your people. Your conversations.</p>
          </div>
          {status === "guest" && <Link href={loginHref()} className={buttonClass("primary", "h-10 shrink-0 px-5")}>Sign in</Link>}
        </header>

        {/* Frosted sticky bar: search + notifications */}
        <div
          className="sticky z-30 -mx-4 mt-4 bg-bg/75 px-4 pb-3 pt-2 backdrop-blur-2xl backdrop-saturate-150 md:mx-0 md:px-0"
          style={{ top: "env(safe-area-inset-top)" }}
        >
          <div className="flex items-center gap-2">
            <Link
              href="/communities/search"
              aria-label="Search communities"
              className={`flex h-11 min-w-0 flex-1 items-center gap-2.5 rounded-full bg-surface-interactive px-4 text-muted transition-[background-color,transform] hover:bg-surface-elevated active:scale-[0.99]`}
            >
              <Icon name="search" className="size-[18px] shrink-0" />
              <span className="truncate text-body">Search classes, departments, interests</span>
            </Link>
            {authed && (
              <button type="button" aria-label={unseen > 0 ? `${unseen} new notifications` : "Notifications"} onClick={panel.toggle} className={ICON_BTN}>
                <Icon name="bell" className="size-[22px]" />
                {unseen > 0 && <span className="absolute right-0 top-0"><UnreadBadge count={unseen} label="new notifications" /></span>}
              </button>
            )}
          </div>
        </div>

        {authed && <LiveBanner p={pulse.data} />}

        <div className="mt-8 flex flex-col gap-10 lg:grid lg:grid-cols-[minmax(0,1fr)_320px] lg:gap-x-10 lg:gap-y-10">
          <section className="min-w-0 lg:col-start-1 lg:row-start-1">
            <Head title="My communities">
              {hasMine && <button type="button" onClick={() => setAll(true)} className="text-secondary font-bold text-brand-ink hover:opacity-80">See all</button>}
            </Head>
            {!authed && status !== "loading" ? (
              <div className={`${CARD} relative p-6`}>
                <Wash />
                <p className="relative text-[19px] font-extrabold tracking-[-0.02em] text-fg">Find where you belong</p>
                <p className="relative mt-1.5 text-secondary leading-[1.45] text-muted">Sign in to join classes, departments and interests, and keep them one tap away.</p>
                <Link href={loginHref()} className={buttonClass("primary", "relative mt-5 h-11 px-6")}>Sign in</Link>
              </div>
            ) : mine.loading ? (
              <div role="status" aria-busy="true" aria-label="Loading your communities" className={`${RAIL} overflow-hidden`}>
                {[0, 1, 2, 3].map((i) => <Sk key={i} className="h-[148px] w-[156px] shrink-0 rounded-[26px]" />)}
              </div>
            ) : !hasMine ? (
              <p className={`${CARD} px-5 py-6 text-secondary leading-[1.45] text-muted`}>You haven&apos;t joined any community yet. Start with the ones below.</p>
            ) : (
              <div className={RAIL}>
                {mineList.map((c) => <MineTile key={c.id} c={c} />)}
              </div>
            )}
            {authed && viewed.length > 0 && (
              <div className={`${RAIL} mt-5 items-center`}>
                <span className="shrink-0 text-micro font-semibold uppercase tracking-[0.1em] text-muted">Recently viewed</span>
                {viewed.map((r) => (
                  <Link key={r.slug} href={`/c/${r.slug}`} className={`inline-flex h-10 shrink-0 items-center gap-2 rounded-full bg-surface-interactive pl-1.5 pr-4 text-secondary font-bold text-fg hover:bg-surface-elevated ${PRESS}`}>
                    <CommunityAvatar url={r.avatar} name={r.name} size={28} />
                    <span className="max-w-[140px] truncate">{r.name}</span>
                  </Link>
                ))}
              </div>
            )}
          </section>

          {authed && (mine.loading || hasMine) && (
            <div className="flex min-w-0 flex-col gap-10 lg:sticky lg:top-6 lg:col-start-2 lg:row-span-3 lg:row-start-1 lg:self-start">
              <PulseCard p={pulse.data} loading={mine.loading || pulse.loading} />
              <Highlights p={pulse.data} />
            </div>
          )}

          {authed && (recLoading || recs.length > 0) && (
            <section className="min-w-0 lg:col-start-1 lg:row-start-2">
              <Head title="Recommended for you" />
              <div className={RAIL}>
                {recLoading
                  ? [0, 1, 2].map((i) => <Sk key={i} className="h-[214px] w-[180px] shrink-0 rounded-[26px]" />)
                  : recs.map((r) => <RecTile key={r.c.id} r={r} />)}
              </div>
            </section>
          )}

          <section className="min-w-0 lg:col-start-1 lg:row-start-3">
            <Head title="Discover" />
            {inst && (
              <Segmented
                value={campus ? "campus" : "all"}
                onChange={(v) => { setScope(v); setExtra(null); }}
                options={[{ id: "campus", label: "My campus" }, { id: "all", label: "Everywhere" }]}
              />
            )}
            <div className="no-scrollbar -mx-4 mb-4 flex gap-2 overflow-x-auto px-4 md:mx-0 md:px-0">
              <Chip active={cat === null} onClick={() => setCat(null)}>All</Chip>
              {CATEGORIES.map(([id, label]) => <Chip key={id} active={cat === id} onClick={() => setCat(cat === id ? null : id)}>{label}</Chip>)}
            </div>
            {disc.loading ? <RowsSkeleton n={5} /> : disc.error && !disc.data ? (
              <Empty title="Couldn't load communities" body={disc.error}><button type="button" onClick={disc.reload} className={buttonClass("primary", "h-10 px-5")}>Try again</button></Empty>
            ) : items.length === 0 ? (
              <Empty
                title={cat ? "No matches" : campus ? "Nothing new at your campus" : "Nothing new to discover"}
                body={campus ? "You've joined everything listed here. Look beyond your campus or start one." : "Be the first to start one for your class, department or interest."}
              >
                {campus && <button type="button" onClick={() => setScope("all")} className={buttonClass("outline", "h-10 px-5")}>Everywhere</button>}
                <Link href="/communities/new" className={buttonClass("primary", "h-10 px-5")}>Create a community</Link>
              </Empty>
            ) : (
              <>
                <div className={FLAT}>
                  {items.map((c) => <CommunityRow key={c.id} c={c} flush reason={!campus && inst && c.institution_id === inst ? "At your campus" : null} />)}
                </div>
                {hasMore && (
                  <button type="button" disabled={moreBusy} onClick={() => void loadMore()} className={buttonClass("outline", "mx-auto mt-5 h-10")}>
                    {moreBusy ? "Loading…" : "Show more"}
                  </button>
                )}
              </>
            )}
            {authed && (
              <Link href="/communities/new" className={`mt-8 flex h-12 items-center justify-center gap-2 rounded-full bg-surface-interactive text-secondary font-bold text-fg hover:bg-surface-elevated ${PRESS}`}>
                <Icon name="plus" className="size-4" />Start a community
              </Link>
            )}
          </section>
        </div>
      </div>

      {all && (
        <Sheet title="Your communities" onClose={() => setAll(false)} wide>
          <div>{mineList.map((c) => <CommunityRow key={c.id} c={c} />)}</div>
        </Sheet>
      )}
    </Cm>
  );
}

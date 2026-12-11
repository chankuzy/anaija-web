/* eslint-disable @next/next/no-img-element */
"use client";

import { openAuth } from "@/lib/auth/auth-modal";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { useMessages } from "@/components/messaging/messages-context";
import { ImageCropper } from "@/components/settings/image-cropper";
import { Avatar } from "@/components/ui/avatar";
import { buttonClass } from "@/components/ui/button";
import { Icon, type IconName } from "@/components/ui/icon";
import { Sk } from "@/components/ui/skeleton";
import { communitiesApi, type CommunityDetail } from "@/lib/api/communities";
import { uploadBlob } from "@/lib/api/upload";
import { useAuth } from "@/lib/auth/auth-context";
import { noteVisit } from "@/lib/community/recent";
import { AboutTab } from "./about-tab";
import { useToast } from "./cm-kit";
import { CommunityAvatar } from "./community-avatar";
import { CommunityMenu } from "./community-menu";
import { DeskOverview } from "./desk-overview";
import { FeedTab } from "./feed-tab";
import { Cm, DesigBadge, Empty, ImageViewer, ROLE_LABEL, Sheet, categoryLabel, messageOf, useFetch } from "./kit";
import { LibraryTab } from "./library-tab";
import { MembersTab } from "./members-tab";
import { SessionsTab } from "./sessions-tab";
import { TabPager } from "./tab-pager";

interface TabDef { id: string; label: string; icon: IconName }
// The feed is the first tab everywhere: it is what a community or desk opens on.
const TABS: readonly TabDef[] = [
  { id: "feed", label: "Feed", icon: "feed" },
  { id: "library", label: "Library", icon: "notebookMinimalistic" },
  { id: "sessions", label: "Sessions", icon: "eyeClosed" },
  { id: "members", label: "Members", icon: "usersGroupRounded" },
];
// Course Desks: no Sessions. Posts (the feed) comes first, then Overview and Materials.
const DESK_TABS: readonly TabDef[] = [
  { id: "posts", label: "Posts", icon: "feed" },
  { id: "overview", label: "Overview", icon: "notebookMinimalistic" },
  { id: "materials", label: "Materials", icon: "copy" },
];
const DESK_LEGACY: Record<string, string> = { library: "materials", feed: "posts" };
const DESK_KINDS = ["lecturer", "course_assistant"];
type Kind = "cover" | "avatar";

const JOIN_FAIL: Record<string, string> = {
  ineligible: "This Course Desk is only open to students of its campus.",
  banned: "You can't join this space.",
  invite_only: "This space is invite only.",
  not_requestable: "This space isn't accepting requests.",
  not_found: "This space isn't available.",
};

const first = (n: string | null) => (n ?? "").trim().split(/\s+/)[0] || "Someone";

// ONE width rule for the whole page. Phones: full width. md: a 640px column. lg: 620px feed + 40px gap + 320px About card.
const PAGE = "mx-auto w-full max-w-[640px] px-3 lg:max-w-[1004px]";
const ICON_BTN = "grid size-11 place-items-center rounded-full bg-surface-interactive text-fg transition-[background-color,transform] hover:bg-surface-elevated active:scale-90";

function Faces({ c }: { c: CommunityDetail }) {
  const faces = c.face_pile ?? [];
  if (!faces.length) return null;
  const names = faces.slice(0, 2).map((f) => first(f.name));
  const rest = Math.max(0, c.members_count - names.length);
  const label = rest > 0 ? `${names.join(", ")} and ${rest} more` : names.join(" and ");
  return (
    <div className="mt-4 flex items-center gap-3">
      <span className="flex">
        {faces.map((f, i) => (
          <span key={f.id} className={`rounded-full ring-2 ring-bg ${i > 0 ? "-ml-2.5" : ""}`}>
            <Avatar url={f.avatar} name={f.name ?? "?"} size={26} />
          </span>
        ))}
      </span>
      <span className="min-w-0 truncate text-supporting text-muted">{label}</span>
    </div>
  );
}

// Identity header. The cover bleeds edge to edge on phones (it keeps the crop's own 8:3 ratio, so nothing is cut)
// and is a rounded card from md up. A bottom gradient melts it into the page; the avatar sits half over it.
const compactN = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 });

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0 flex-1 px-3 py-3 text-center">
      <p className="truncate text-[17px] font-extrabold tracking-[-0.02em] text-fg">{value}</p>
      <p className="mt-0.5 truncate text-micro font-semibold uppercase tracking-[0.08em] text-muted">{label}</p>
    </div>
  );
}

function Header({ c, cover, avatar, saving, joining, onJoin, onMenu, onView, onAbout, onMembers }: {
  c: CommunityDetail; cover: string | null; avatar: string | null; saving: Kind | null; joining: boolean;
  onJoin: () => void; onMenu: () => void; onView: (url: string) => void; onAbout: () => void; onMembers: () => void;
}) {
  const desk = c.kind === "course_desk";
  const meta = desk
    ? [c.course_code, c.academic_session].filter(Boolean).join(" · ")
    : [categoryLabel(c.category), c.course_code].filter(Boolean).join(" · ");
  const title = desk ? (c.course_title ?? c.name) : c.name;
  const spinner = <span className="size-5 animate-spin rounded-full border-2 border-fg border-t-transparent" />;
  const overlayBtn = "absolute grid size-10 place-items-center rounded-full bg-black/35 text-white ring-1 ring-white/15 backdrop-blur-xl transition-transform active:scale-90";
  const topPos = { top: "max(12px, env(safe-area-inset-top))" } as const;
  const access = c.join_policy === "open" ? "Open" : c.join_policy === "request" ? "Approval" : "Invite";

  let join: ReactNode = null;
  if (!c.is_member) {
    if (c.request_status === "pending") join = <span className="inline-flex h-11 items-center rounded-full bg-surface-interactive px-5 text-secondary font-bold text-muted">Requested</span>;
    else if (c.join_policy === "invite") join = <span className="inline-flex h-11 items-center rounded-full bg-surface-interactive px-5 text-secondary font-bold text-muted">Invite only</span>;
    else join = (
      <button type="button" disabled={joining} onClick={onJoin} className={buttonClass("primary", "h-11 px-7 text-secondary shadow-[0_10px_28px_-10px_rgba(0,0,0,0.5)] transition-transform active:scale-95")}>
        {c.join_policy === "request" ? "Request to join" : "Join"}
      </button>
    );
  }

  const badges: ReactNode[] = [];
  if (desk) {
    badges.push(<span key="desk" className="inline-flex h-7 items-center rounded-full bg-surface-interactive px-3 text-supporting font-bold text-fg">Course Desk</span>);
    badges.push(
      c.verified ? (
        <span key="ver" className="inline-flex h-7 items-center gap-1.5 rounded-full bg-brand/15 px-3 text-supporting font-extrabold text-brand-ink">
          <Icon name="verifiedCheck" filled className="size-3.5" />Verified
        </span>
      ) : (
        <span key="led" className="inline-flex h-7 items-center rounded-full bg-surface-interactive px-3 text-supporting font-semibold text-muted">Student-led</span>
      ),
    );
  }
  if (c.is_member && c.my_role && c.my_role !== "member") {
    badges.push(<span key="role" className="inline-flex h-7 items-center rounded-full bg-brand/15 px-3 text-supporting font-extrabold text-brand-ink">{ROLE_LABEL[c.my_role]}</span>);
  }
  if (c.is_member) {
    c.my_designations
      .filter((d) => !desk || !DESK_KINDS.includes(d.kind as string))
      .forEach((d, i) => badges.push(<DesigBadge key={`d${i}`} d={d} />));
  }

  return (
    <div>
      <div className="relative -mx-3 aspect-[8/3] overflow-hidden bg-surface-interactive md:mx-0 md:rounded-[28px]">
        {cover && <img src={cover} alt="" className="size-full object-cover" />}
        {!cover && <div className="absolute inset-0 bg-gradient-to-br from-brand/30 via-brand/10 to-transparent" />}
        {cover && <button type="button" aria-label="View cover" onClick={() => onView(cover)} className="absolute inset-0 cursor-zoom-in" />}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-2/3 bg-gradient-to-t from-bg to-transparent" />
        <div className="pointer-events-none absolute inset-x-0 top-0 h-1/3 bg-gradient-to-b from-black/35 to-transparent" />
        <Link href="/communities" aria-label="Communities" style={topPos} className={`${overlayBtn} left-3`}>
          <Icon name="back" className="size-5" />
        </Link>
        <button type="button" aria-label="Community menu" onClick={onMenu} style={topPos} className={`${overlayBtn} right-3`}>
          <Icon name="dots" filled className="size-5" />
        </button>
        {saving === "cover" && <div className="absolute inset-0 grid place-items-center bg-black/40">{spinner}</div>}
      </div>

      <div className="flex items-end gap-3 px-1">
        <span className="relative -mt-12 shrink-0 rounded-full bg-bg p-1.5 shadow-[0_12px_32px_-10px_rgba(0,0,0,0.5)]">
          <button type="button" aria-label="View picture" disabled={!avatar} onClick={() => avatar && onView(avatar)} className="block rounded-full transition-transform active:scale-95">
            <CommunityAvatar url={avatar} name={desk ? (c.course_code ?? title) : c.name} size={92} />
          </button>
          {saving === "avatar" && <span className="absolute inset-1.5 grid place-items-center rounded-full bg-black/45">{spinner}</span>}
        </span>
        <span className="flex-1" />
        <div className="flex items-center gap-2 pb-1">
          {join}
          {c.is_member && c.chat_conversation_id && (
            <Link href={`/c/${c.slug}/chat`} className="inline-flex h-11 items-center gap-1.5 rounded-full bg-fg px-5 text-secondary font-bold text-bg transition-transform active:scale-95">
              <Icon name="message" className="size-4" />Chat
            </Link>
          )}
          {desk && c.is_member && (
            <button type="button" aria-label="Members" onClick={onMembers} className={ICON_BTN}><Icon name="usersGroupRounded" className="size-[18px]" /></button>
          )}
          <button type="button" aria-label="About" onClick={onAbout} className={`${ICON_BTN} lg:hidden`}><Icon name="notebookMinimalistic" className="size-[18px]" /></button>
        </div>
      </div>

      <div className="px-1 pt-4">
        <h1 className="text-[30px] font-extrabold leading-[1.08] tracking-[-0.03em] text-fg">{title}</h1>
        {meta && <p className="mt-2 truncate text-micro font-semibold uppercase tracking-[0.1em] text-muted">{meta}</p>}
        {c.description && <p className="mt-3 line-clamp-3 text-[15px] leading-[1.5] text-fg/75">{c.description}</p>}
        {badges.length > 0 && <div className="mt-3 flex flex-wrap items-center gap-1.5">{badges}</div>}
        <Faces c={c} />
      </div>

      <div className="mt-5 flex divide-x divide-line overflow-hidden rounded-[22px] border border-line bg-surface-subtle shadow-[0_1px_2px_rgba(0,0,0,0.04),0_12px_30px_-16px_rgba(0,0,0,0.25)]">
        <Stat label={c.members_count === 1 ? "Member" : "Members"} value={compactN.format(c.members_count)} />
        <Stat label="Type" value={desk ? "Course Desk" : categoryLabel(c.category)} />
        <Stat label="Access" value={access} />
      </div>
    </div>
  );
}

export function CommunityView({ slug }: { slug: string }) {
  const router = useRouter();
  const sp = useSearchParams();
  const { status } = useAuth();
  const { reloadInbox } = useMessages();
  const { toast, show } = useToast();
  const coverRef = useRef<HTMLInputElement>(null);
  const avatarRef = useRef<HTMLInputElement>(null);
  const anchor = useRef<HTMLDivElement>(null);
  const ind = useRef<HTMLSpanElement | null>(null);
  const idxRef = useRef(0);
  const [joining, setJoining] = useState(false);
  const [menu, setMenu] = useState(false);
  const [about, setAbout] = useState(false);
  const [membersSheet, setMembersSheet] = useState(false);
  const [viewer, setViewer] = useState<string | null>(null);
  const [crop, setCrop] = useState<{ kind: Kind; file: File } | null>(null);
  const [saving, setSaving] = useState<Kind | null>(null);
  const [local, setLocal] = useState<Partial<Record<Kind, string>>>({});
  const det = useFetch(status === "loading" ? null : `c:${slug}:${status}`, () => communitiesApi.show(slug));
  const c = det.data;
  const isDesk = c?.kind === "course_desk";
  const tabs = isDesk ? DESK_TABS : TABS;
  const q = sp.get("tab");
  // Legacy links: ?tab=moments lives in Sessions now, ?tab=about opens the About sheet. On desks ?tab=library/feed map to Materials/Posts.
  const tabId = isDesk ? (DESK_LEGACY[q ?? ""] ?? q) : q === "moments" ? "sessions" : q;
  const index = Math.max(0, tabs.findIndex((t) => t.id === tabId));
  idxRef.current = index;

  const indRef = useCallback((el: HTMLSpanElement | null) => {
    ind.current = el;
    if (el) el.style.transform = `translateX(${idxRef.current * 100}%)`;
  }, []);
  const onProgress = useCallback((p: number) => {
    if (ind.current) ind.current.style.transform = `translateX(${p * 100}%)`;
  }, []);

  useEffect(() => {
    if (q === "chat") router.replace(`/c/${slug}/chat`);
    if (q === "about") {
      setAbout(true);
      router.replace(`/c/${slug}`, { scroll: false });
    }
  }, [q, slug, router]);

  const cSlug = c?.slug;
  const cName = c?.name;
  const cAvatar = c?.avatar ?? null;
  useEffect(() => {
    if (cSlug && cName) noteVisit({ slug: cSlug, name: cName, avatar: cAvatar });
  }, [cSlug, cName, cAvatar]);

  // Optimistic: the UI flips immediately, the server confirms, any failure rolls back.
  async function join() {
    if (!c) return;
    if (status !== "authed") return openAuth();
    if (joining) return;
    const snap = c;
    setJoining(true);
    det.patch((d) =>
      d.join_policy === "open"
        ? { ...d, is_member: true, my_role: "member", members_count: d.members_count + 1, can: { ...d.can, read: true } }
        : { ...d, request_status: "pending" },
    );
    try {
      const r = await communitiesApi.join(c.id);
      const st = r.status || r.state || "";
      if (st === "joined" || st === "already_member") {
        show(`Welcome to ${c.course_title ?? c.name}`);
        det.reload();
        reloadInbox();
      } else if (st === "requested" || st === "already_requested") {
        show("Request sent. You'll be notified.");
        det.reload();
      } else {
        det.patch(() => snap);
        show(JOIN_FAIL[st] ?? "Couldn't join right now.");
      }
    } catch (e) {
      det.patch(() => snap);
      show(messageOf(e));
    } finally {
      setJoining(false);
    }
  }

  async function saveImage(kind: Kind, b: Blob) {
    if (!c) return;
    const url = URL.createObjectURL(b);
    setLocal((l) => ({ ...l, [kind]: url }));
    setSaving(kind);
    try {
      const key = await uploadBlob(b, `${kind}.jpg`, "image/jpeg");
      const r = await communitiesApi.update(c.id, kind === "cover" ? { cover_key: key } : { avatar_key: key });
      if (!(kind === "cover" ? r.cover : r.avatar)) throw new Error("The server did not keep the new image.");
      det.patch(() => r);
      show(kind === "cover" ? "Cover updated" : "Picture updated");
    } catch (e) {
      show(e instanceof Error && e.message.startsWith("The server") ? e.message : messageOf(e));
    } finally {
      setLocal((l) => ({ ...l, [kind]: undefined }));
      setSaving(null);
      window.setTimeout(() => URL.revokeObjectURL(url), 1500);
    }
  }

  const goId = (id: string) => router.replace(id === tabs[0].id ? `/c/${slug}` : `/c/${slug}?tab=${id}`, { scroll: false });
  // After a swipe settles, never leave the reader stranded below a shorter tab.
  const settle = (i: number) => {
    goId(tabs[i].id);
    const el = anchor.current;
    if (el && el.getBoundingClientRect().top < 0) el.scrollIntoView({ block: "start" });
  };

  if (!c) {
    return (
      <Cm>
        <div className={`${PAGE} md:pt-8`}>
          {det.error ? (
            <Empty title={det.error.includes("banned") || det.error.includes("can't access") ? "You can't access this community" : det.error.includes("internet") ? "You're offline" : "Community not found"} body={det.error}>
              <Link href="/communities" className={buttonClass("primary", "h-10 px-5")}>Browse communities</Link>
            </Empty>
          ) : (
            <div role="status" aria-busy="true" aria-label="Loading community" className="space-y-4">
              <Sk className="-mx-3 aspect-[8/3] md:mx-0 md:rounded-image" />
              <Sk className="h-7 w-56 rounded-full" />
              <Sk className="h-4 w-72 rounded-full" />
            </div>
          )}
        </div>
      </Cm>
    );
  }

  return (
    <Cm>
      <div className={`${PAGE} pb-28 md:pt-8`}>
        <input ref={coverRef} type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) setCrop({ kind: "cover", file: f }); e.target.value = ""; }} />
        <input ref={avatarRef} type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) setCrop({ kind: "avatar", file: f }); e.target.value = ""; }} />

        <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_320px] lg:gap-10">
          <div className="min-w-0">
            <Header
              c={c}
              cover={local.cover ?? c.cover}
              avatar={local.avatar ?? c.avatar}
              saving={saving}
              joining={joining}
              onJoin={() => void join()}
              onMenu={() => setMenu(true)}
              onView={setViewer}
              onAbout={() => setAbout(true)}
              onMembers={() => setMembersSheet(true)}
            />

            <div ref={anchor} className="mt-5" />
            <div className="sticky top-0 z-10 -mx-3 bg-bg/75 px-3 pb-2 backdrop-blur-2xl backdrop-saturate-150" style={{ paddingTop: "calc(env(safe-area-inset-top) + 8px)" }}>
              <div className="relative grid rounded-full bg-surface-interactive p-[3px]" style={{ gridTemplateColumns: `repeat(${tabs.length}, minmax(0, 1fr))` }}>
                <span ref={indRef} aria-hidden="true" className="absolute inset-y-[3px] left-[3px] will-change-transform" style={{ width: `calc((100% - 6px) / ${tabs.length})` }}>
                  <span className="block size-full rounded-full bg-bg shadow-[0_1px_6px_rgba(0,0,0,0.2)]" />
                </span>
                {tabs.map((t, i) => {
                  const on = i === index;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      aria-current={on ? "page" : undefined}
                      onClick={() => goId(t.id)}
                      className={`relative z-10 flex h-9 items-center justify-center gap-1.5 rounded-full text-secondary font-bold transition-colors duration-200 ${on ? "text-fg" : "text-muted hover:text-fg"}`}
                    >
                      <Icon name={t.icon} filled={on} className="size-[16px] max-[400px]:hidden" />
                      {t.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <TabPager
              key={isDesk ? "desk" : "community"}
              index={index}
              count={tabs.length}
              onChange={settle}
              onProgress={onProgress}
              render={(i) => {
                const id = tabs[i].id;
                if (isDesk) {
                  return id === "overview" ? <DeskOverview c={c} onTab={goId} />
                    : id === "materials" ? <LibraryTab c={c} onJoin={() => void join()} />
                    : <FeedTab c={c} onOpenSessions={() => goId("overview")} />;
                }
                return id === "feed" ? <FeedTab c={c} onOpenSessions={() => goId("sessions")} />
                  : id === "library" ? <LibraryTab c={c} onJoin={() => void join()} />
                  : id === "sessions" ? <SessionsTab c={c} seg0={q === "moments" ? "moments" : "sessions"} onJoin={() => void join()} />
                  : <MembersTab c={c} onJoin={() => void join()} />;
              }}
            />
          </div>

          <aside className="hidden lg:block">
            <div className="sticky top-6 max-h-[calc(100dvh-48px)] overflow-y-auto no-scrollbar">
              <div className="rounded-[24px] border border-line bg-surface-subtle p-5">
                <p className="mb-4 text-micro font-semibold uppercase tracking-[0.1em] text-muted">About</p>
                <AboutTab c={c} />
              </div>
            </div>
          </aside>
        </div>

        {menu && (
          <CommunityMenu
            c={c}
            reload={det.reload}
            onClose={() => setMenu(false)}
            onToast={show}
            onEditImage={(k) => (k === "cover" ? coverRef : avatarRef).current?.click()}
          />
        )}
        {about && <Sheet title="About" onClose={() => setAbout(false)} wide><AboutTab c={c} /></Sheet>}
        {membersSheet && <Sheet title="Members" onClose={() => setMembersSheet(false)} wide><MembersTab c={c} onJoin={() => void join()} /></Sheet>}
        {viewer && <ImageViewer src={viewer} onClose={() => setViewer(null)} />}
        {crop && (
          <ImageCropper
            file={crop.file}
            spec={crop.kind === "cover"
              ? { aspect: 8 / 3, circle: false, title: "Community cover", outW: 1200, viewW: 640 }
              : { aspect: 1, circle: true, title: "Community picture", outW: 512, viewW: 320 }}
            onCancel={() => setCrop(null)}
            onDone={(b) => { const k = crop.kind; setCrop(null); void saveImage(k, b); }}
          />
        )}
        {toast}
      </div>
    </Cm>
  );
}

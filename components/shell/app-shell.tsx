"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState, useSyncExternalStore } from "react";
import { needsProfileSetup } from "@/lib/auth/guards";
import { useAuth } from "@/lib/auth/auth-context";
import { useActivity } from "@/lib/activity/activity-context";
import { useMessagesUnread } from "@/lib/messaging/unread-context";
import { useTabBadge } from "@/lib/notifications/tab-badge";
import { UnreadBadge } from "@/components/ui/unread-badge";
import { useNotificationsPanel } from "@/lib/notifications/panel-context";
import { mediaUrl } from "@/lib/api/feed";
import { Icon, type IconName } from "@/components/ui/icon";
import { AppLogo } from "@/components/ui/app-logo";
import { Avatar } from "@/components/ui/avatar";
import { NotificationsView } from "@/components/notifications/notifications-view";
import { CreateSheet } from "@/components/create/create-sheet";
import { PublishShare } from "@/components/create/publish-share";
import { EarnWatcher } from "@/components/shishi/earn-watcher";

type NavItem = { href: string; label: string; icon: IconName; auth?: boolean; mobile?: "tab" | "create" };

// Mobile bar (Instagram-flat, six tabs): Home, Discover, Communities, Market, Media, Profile. The rail on md+ carries
// the same destinations plus Messages and Notifications.
// Create lives in the Home top bar (plus, beside the bell and messages) and as a floating button on Communities,
// Discover and Profile. Messages and Notifications live in the rail on md+ and in the Home header on mobile. Guests get
// sent to sign-in for anything but Home and Media.
// Notifications has no page: on md+ it is a slide-out panel beside the rail, on mobile a full-screen sheet
// (opened by the bell, any link to /notifications).
const NAV: NavItem[] = [
  { href: "/", label: "Home", icon: "home", mobile: "tab" },
  { href: "/discover", label: "Discover", icon: "search", auth: true, mobile: "tab" },
  { href: "/communities", label: "Communities", icon: "usersGroupRounded", auth: true, mobile: "tab" },
  { href: "/market", label: "Market", icon: "shop", auth: true, mobile: "tab" },
  { href: "/create/new", label: "Create", icon: "plus", auth: true, mobile: "create" },
  { href: "/watch", label: "Media", icon: "clapperboardPlay", mobile: "tab" },
  { href: "/messages", label: "Messages", icon: "message", auth: true },
  { href: "/notifications", label: "Notifications", icon: "bell", auth: true },
  { href: "/me", label: "Profile", icon: "user", auth: true, mobile: "tab" },
];

// The rail has no Profile row in the list: the avatar link at the bottom of the rail is the one Profile entry
// (the mobile tab bar still uses the Profile tab from NAV).
const SIDE = NAV.filter((n) => n.mobile !== "create" && n.href !== "/me");
const CREATE = NAV.find((n) => n.mobile === "create")!;
const TABS = NAV.filter((n) => n.mobile === "tab");

// The only screens that carry the mobile bottom bar (and the Create FAB): exact paths, never prefixes. Everything
// else (other people's profiles, listings, posts, reels opened from a link, chats, settings, sign-in) is a detail
// screen and gets no bar. Your own /u/<username> and /watch without ?post= are added at runtime below.
const TAB_ROOTS = new Set(TABS.map((t) => t.href));
// Screens that never get any app chrome, mobile or desktop.
const CHROMELESS = new Set(["/login", "/auth", "/setup"]);

const ASIDE_BASE =
  "group/side sticky top-0 z-[2] flex h-dvh w-[76px] flex-col justify-between overflow-hidden px-3 py-6 transition-[width,background-color,box-shadow] duration-200 ease-out";
// Expand on hover or keyboard focus only (focus-visible), so a mouse click never leaves the rail stuck open.
const ASIDE_EXPAND =
  "hover:w-[256px] hover:bg-bg/92 hover:shadow-[12px_0_40px_rgba(0,0,0,0.16)] hover:backdrop-blur-xl has-[:focus-visible]:w-[256px] has-[:focus-visible]:bg-bg/92 has-[:focus-visible]:shadow-[12px_0_40px_rgba(0,0,0,0.16)] has-[:focus-visible]:backdrop-blur-xl";
const LABEL_BASE = "whitespace-nowrap opacity-0 transition-opacity duration-150";
const LABEL_SHOW = "group-hover/side:opacity-100 group-has-[:focus-visible]/side:opacity-100";
const ITEM = "flex h-[52px] items-center gap-4 rounded-full px-[10px] text-[15px] transition-colors";
// Idle is pure white (never greyed); the active row is told apart by its filled icon, bold label and pill.
const ACTIVE = "bg-fg/8 font-bold text-fg";
const IDLE = "font-medium text-fg hover:bg-fg/6";

const MD = "(min-width: 768px)";
function useIsDesktop() {
  return useSyncExternalStore(
    (cb) => {
      const m = window.matchMedia(MD);
      m.addEventListener("change", cb);
      return () => m.removeEventListener("change", cb);
    },
    () => window.matchMedia(MD).matches,
    () => true,
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<div className="min-h-screen" />}>
      <AppShellContent>{children}</AppShellContent>
    </Suspense>
  );
}

export function AppShellContent({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const router = useRouter();
  const { status, user, signOut } = useAuth();
  const { unseen } = useActivity();
  const { count: msgUnread } = useMessagesUnread();
  const { open: panelOpen, toggle: togglePanel, hide: closePanel } = useNotificationsPanel();
  const desktop = useIsDesktop();
  const [createOpen, setCreateOpen] = useState(false);
  // The unread badge is derived from the live inbox (reading a chat clears it at once), so navigation refetches nothing.
  useTabBadge(msgUnread + unseen);
  useEffect(() => {
    closePanel();
  }, [pathname, closePanel]);

  // Anything in the app (e.g. the Home topbar plus, the Marketplace Sell button) can ask for the Create sheet.
  useEffect(() => {
    const open = () => setCreateOpen(true);
    window.addEventListener("anaija:create", open);
    return () => window.removeEventListener("anaija:create", open);
  }, []);

  useEffect(() => {
    if (status === "authed" && needsProfileSetup(user) && pathname !== "/setup" && pathname !== "/login") {
      router.replace(pathname === "/" ? "/setup" : `/setup?next=${encodeURIComponent(pathname + window.location.search)}`);
    }
  }, [status, user, pathname, router]);

  if (CHROMELESS.has(pathname)) return <>{children}</>;

  // Segment-exact: "/messages" must not match "/me".
  const matches = (base: string) => pathname === base || pathname.startsWith(`${base}/`);
  const isActive = (href: string) => {
    if (href === "/") return pathname === "/";
    if (href === "/communities") return matches("/communities") || matches("/c") || matches("/s") || matches("/join");
    if (href === "/market") return matches("/market") || matches("/l");
    if (href === "/me") return matches("/me") || (!!user?.username && matches(`/u/${user.username}`));
    return matches(href);
  };
  const hrefFor = (n: NavItem) =>
    n.auth && status === "guest" ? (n.href === "/notifications" ? "/login" : `/login?next=${encodeURIComponent(n.href)}`) : n.href;
  const fullBleed = pathname === "/" || pathname === "/watch" || pathname.startsWith("/p/");
  // Tab roots only. A reel opened from a link or from Home (/watch?post=ID) is a detail screen, and so is every
  // profile but your own. Detail screens own the whole screen: no bottom tabs, no FAB, and nothing reserves room for
  // them. That also keeps the fixed tab bar from riding up above the on-screen keyboard.
  const ownProfile = !!user?.username && pathname === `/u/${user.username}`;
  const tabRoot = (TAB_ROOTS.has(pathname) && !(pathname === "/watch" && searchParams.has("post"))) || ownProfile;
  const bare = !tabRoot;
  const railPanel = panelOpen && desktop;
  const label = `${LABEL_BASE} ${railPanel ? "" : LABEL_SHOW}`;
  const avatar = user ? mediaUrl(user.avatar) : null;
  const profileActive = isActive("/me") && !railPanel;
  // Create FAB (mobile): only on tab-root pages whose right edge is free. Home has the plus in its top bar, Media
  // keeps the action rail clear and Market has its own Sell button.
  const onCommunities = pathname === "/communities";
  const showFab = tabRoot && (onCommunities || pathname === "/discover" || pathname === "/me" || ownProfile);
  // Signed-in users get the kind picker; guests keep the plain link to sign-in.
  const openCreate = (e: React.MouseEvent) => {
    if (status !== "authed") return;
    e.preventDefault();
    setCreateOpen(true);
  };

  return (
    <div
      className={`flex min-h-dvh w-full ${fullBleed ? "" : "mx-auto max-w-[1440px]"}`}
      style={bare ? ({ "--nav-h": "0px" } as React.CSSProperties) : undefined}
    >
      {/* Rail (md+): reserves 76px. The aside grows over the page on hover and shrinks back on leave; while the
          notifications panel is open it stays icon-only and the panel slides out beside it. */}
      <div className="relative z-40 hidden w-[76px] shrink-0 md:block">
        {railPanel && (
          <>
            <button type="button" aria-label="Close notifications" onClick={closePanel} className="fixed inset-0 z-[1] cursor-default" />
            <div className="sticky top-0 z-[2] h-0">
              <div
                role="dialog"
                aria-label="Notifications"
                className="notif-panel absolute left-full top-0 h-dvh w-[400px] max-w-[calc(100vw-76px)] overflow-hidden rounded-r-[28px] bg-bg shadow-[12px_0_40px_rgba(0,0,0,0.16)]"
              >
                <NotificationsView onClose={closePanel} />
              </div>
            </div>
          </>
        )}

        <aside className={`${ASIDE_BASE} ${railPanel ? "bg-bg" : ASIDE_EXPAND}`}>
          <div className="flex flex-col">
            <Link href="/" aria-label="Anaija home" className="mb-8 flex h-11 items-center px-[9px]">
              <span className={railPanel ? "" : "group-hover/side:hidden group-has-[:focus-visible]/side:hidden"}>
                <AppLogo size={34} showWordmark={false} />
              </span>
              {!railPanel && (
                <span className="hidden group-hover/side:inline group-has-[:focus-visible]/side:inline">
                  <AppLogo size={34} />
                </span>
              )}
            </Link>

            <nav className="flex flex-col gap-1.5">
              {SIDE.map((n) => {
                const isBell = n.href === "/notifications";
                const count = isBell ? unseen : n.href === "/messages" ? msgUnread : 0;
                const what = isBell ? "new notifications" : "unread chats";
                const active = railPanel ? isBell : isActive(n.href);
                const cls = `${ITEM} ${active ? ACTIVE : IDLE}`;
                const inner = (
                  <>
                    <span className="relative shrink-0">
                      <Icon name={n.icon} filled={active} tone="none" className="size-8" />
                      {count > 0 && (
                        <span
                          className={`absolute -right-1.5 -top-1 origin-center transition-transform duration-200 ${
                            railPanel ? "" : "group-hover/side:scale-0 group-has-[:focus-visible]/side:scale-0"
                          }`}
                        >
                          <UnreadBadge count={count} label={what} />
                        </span>
                      )}
                    </span>
                    <span className={label}>{n.label}</span>
                    {count > 0 && (
                      <span className={`ml-auto pr-1 ${label}`}>
                        <UnreadBadge count={count} label={what} flat />
                      </span>
                    )}
                  </>
                );
                if (isBell && status === "authed") {
                  return (
                    <button
                      key={n.href}
                      type="button"
                      title={n.label}
                      aria-haspopup="dialog"
                      aria-expanded={railPanel}
                      onClick={togglePanel}
                      className={`${cls} w-full text-left`}
                    >
                      {inner}
                    </button>
                  );
                }
                return (
                  <Link key={n.href} href={hrefFor(n)} title={n.label} aria-current={active ? "page" : undefined} className={cls}>
                    {inner}
                  </Link>
                );
              })}
            </nav>

            <Link
              href={hrefFor(CREATE)}
              title="Create"
              onClick={openCreate}
              className={`${ITEM} mt-4 ${IDLE}`}
            >
              <Icon name="plus" className="size-8 shrink-0" />
              <span className={label}>Create</span>
            </Link>
          </div>

          <div className="flex flex-col gap-1.5">
            {status === "authed" && (
              <div className="flex flex-col gap-1.5 pt-4">
                {/* The one Profile entry: your avatar and just your username. */}
                <Link
                  href="/me"
                  title="Profile"
                  aria-current={profileActive ? "page" : undefined}
                  className={`${ITEM} ${profileActive ? ACTIVE : IDLE}`}
                >
                  <span className={`shrink-0 rounded-full p-[1.5px] ${profileActive ? "ring-2 ring-fg" : "ring-1 ring-fg/25"}`}>
                    <Avatar url={avatar} name={user?.name ?? user?.username} size={28} />
                  </span>
                  <span className={`min-w-0 truncate ${label}`}>{user?.username ?? "Profile"}</span>
                </Link>
                <Link href="/settings" title="Settings" className={`${ITEM} ${matches("/settings") && !railPanel ? ACTIVE : IDLE}`}>
                  <Icon name="settings" className="size-8 shrink-0" />
                  <span className={label}>Settings</span>
                </Link>
                <button type="button" onClick={() => void signOut()} title="Sign out" className={`${ITEM} w-full ${IDLE}`}>
                  <Icon name="logout" className="size-8 shrink-0" />
                  <span className={label}>Sign out</span>
                </button>
              </div>
            )}
            {status === "guest" && (
              <Link href={`/login?next=${encodeURIComponent(pathname)}`} title="Sign in" className="flex h-12 items-center gap-2.5 rounded-full bg-brand px-3 text-[15px] font-extrabold text-brand-fg">
                <Icon name="user" className="size-7 shrink-0" />
                <span className={label}>Sign in</span>
              </Link>
            )}
          </div>
        </aside>
      </div>

      {/* On home, main slides back under the rail so the feed centres on the whole viewport. */}
      <main
        className={`min-w-0 flex-1 ${fullBleed ? "md:-ml-[76px]" : ""}`}
        style={{ paddingBottom: fullBleed ? undefined : "calc(var(--nav-h) + env(safe-area-inset-bottom))" }}
      >
        {children}
      </main>

      {/* Mobile bottom bar: flat and solid like Instagram, six tabs, all pure white. Filled icon = current tab, the
          Profile tab is your avatar (ringed white while you are on it). Only rendered on tab roots. Tab taps replace
          the history entry, so hopping between tabs never builds a back stack. */}
      <nav
        className={`fixed inset-x-0 bottom-0 z-40 ${bare ? "hidden" : "flex"} material md:hidden`}
        style={{ height: "calc(var(--nav-h) + env(safe-area-inset-bottom))", paddingBottom: "env(safe-area-inset-bottom)" }}
      >
        {TABS.map((n) => {
          const active = isActive(n.href);
          const profile = n.href === "/me" && status === "authed";
          return (
            <Link
              key={n.href}
              href={hrefFor(n)}
              replace
              aria-label={n.label}
              aria-current={active ? "page" : undefined}
              className="press relative flex min-w-0 flex-1 items-center justify-center text-fg"
            >
              {profile ? (
                <span className={`rounded-full p-[1.5px] ${active ? "ring-2 ring-fg" : "ring-1 ring-fg/25"}`}>
                  <Avatar url={avatar} name={user?.name ?? user?.username} size={26} />
                </span>
              ) : (
                <Icon name={n.icon} filled={active} tone="none" className="size-[28px]" />
              )}
            </Link>
          );
        })}
      </nav>

      {showFab && !panelOpen && (
        <Link
          key={pathname}
          href={hrefFor(onCommunities ? { ...CREATE, href: "/communities/new" } : CREATE)}
          aria-label={onCommunities ? "New community" : "Create"}
          onClick={onCommunities ? undefined : openCreate}
          className="fab-in fixed right-4 z-30 grid size-[58px] place-items-center rounded-full shadow-[var(--sh-float)] press md:hidden"
          style={{
            bottom: "calc(var(--nav-h) + env(safe-area-inset-bottom) + 16px)",
            background: "var(--c-fg)",
            color: "var(--c-bg)",
          }}
        >
          <Icon name="plus" weight="strong" className="size-7" />
        </Link>
      )}

      {createOpen && <CreateSheet onClose={() => setCreateOpen(false)} />}
      <PublishShare />
      {status === "authed" && <EarnWatcher />}

      {/* Mobile: the same panel as a full-screen sheet. */}
      {panelOpen && !desktop && (
        <div role="dialog" aria-label="Notifications" className="fixed inset-0 z-50 bg-bg">
          <NotificationsView onClose={closePanel} />
        </div>
      )}
    </div>
  );
}

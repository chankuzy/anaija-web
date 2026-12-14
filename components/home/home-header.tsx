"use client";

import Link from "next/link";
import { Icon } from "@/components/ui/icon";
import { UnreadBadge } from "@/components/ui/unread-badge";
import { Wordmark } from "@/components/ui/wordmark";
import { ShishiAmount } from "@/components/shishi/shishi-amount";
import { FirstEarnCard } from "@/components/shishi/first-earn-card";
import { WelcomeTour } from "@/components/onboarding/welcome-tour";
import { useActivity } from "@/lib/activity/activity-context";
import { useMessagesUnread } from "@/lib/messaging/unread-context";
import { walletApi, type Wallet } from "@/lib/api/wallet";
import { useCached } from "@/lib/cache/swr";

const BTN =
  "press relative grid size-11 place-items-center text-fg";

// Backend-owned balance; nothing here can change it. Hidden until the wallet has loaded.
function ShishiPill() {
  const w = useCached<Wallet>("wallet:me", () => walletApi.me(), { staleMs: 10_000 });
  if (!w.data) return null;
  return (
    <Link href="/wallet" aria-label="Shishi wallet" className="press mr-1 inline-flex h-8 items-center rounded-full bg-surface-interactive px-3">
      <ShishiAmount value={w.data.available} size="sm" />
    </Link>
  );
}

// Mobile only: the rail already carries notifications, messages and sign-in on larger screens. Stays pinned like
// Instagram's top bar, with the same calligraphic wordmark the signed-out feed uses.
// Right side: Shishi balance pill (opens the wallet), create (opens the app shell's create sheet), notifications,
// messages. Both badges are real backend state (activity "unseen" and conversations with something unread). The icons
// themselves are always outline; only the badge signals unread.
// The welcome tour and the first-earn card mount here (both are fixed-position, so they also show on desktop).
export function HomeHeader({ authed }: { authed: boolean }) {
  const { unseen } = useActivity();
  const { count: chats } = useMessagesUnread();
  return (
    <>
      <header className="material sticky top-0 z-20 px-3 md:hidden" style={{ paddingTop: "env(safe-area-inset-top)" }}>
        <div className="flex h-12 items-center justify-between">
          <Link href="/" aria-label="Anaija home" className="inline-flex items-center">
            <Wordmark size={30} />
          </Link>
          {authed ? (
            <div className="-mr-2 flex items-center">
              <ShishiPill />
              <button type="button" aria-label="Create" onClick={() => window.dispatchEvent(new Event("anaija:create"))} className={BTN}>
                <Icon name="plus" weight="strong" className="size-[28px]" />
              </button>
              <Link href="/notifications" aria-label={unseen > 0 ? `${unseen} new notifications` : "Notifications"} className={BTN}>
                <Icon name="bell" className="size-[26px]" />
                {unseen > 0 && (
                  <span className="absolute right-0.5 top-0.5">
                    <UnreadBadge count={unseen} label="new notifications" />
                  </span>
                )}
              </Link>
              <Link href="/messages" aria-label={chats > 0 ? `${chats} unread chats` : "Messages"} className={BTN}>
                <Icon name="message" className="size-[26px]" />
                {chats > 0 && (
                  <span className="absolute right-0.5 top-0.5">
                    <UnreadBadge count={chats} label="unread chats" />
                  </span>
                )}
              </Link>
            </div>
          ) : (
            <Link href="/login" className="inline-flex h-9 items-center rounded-pill bg-brand px-4 text-secondary font-extrabold text-brand-fg">
              Sign in
            </Link>
          )}
        </div>
      </header>
      {authed && <WelcomeTour />}
      {authed && <FirstEarnCard />}
    </>
  );
}

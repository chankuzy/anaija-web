"use client";

import Link from "next/link";
import { Icon } from "@/components/ui/icon";
import { UnreadBadge } from "@/components/ui/unread-badge";
import { Wordmark } from "@/components/ui/wordmark";
import { useActivity } from "@/lib/activity/activity-context";
import { useMessagesUnread } from "@/lib/messaging/unread-context";

const BTN =
  "relative grid size-11 place-items-center text-fg transition-transform active:scale-95 motion-reduce:active:scale-100";

// Mobile only: the rail already carries notifications, messages and sign-in on larger screens. Stays pinned like
// Instagram's top bar, with the same calligraphic wordmark the signed-out feed uses.
// Right side: create (opens the app shell's create sheet), notifications, messages. Both badges are real backend state
// (activity "unseen" and conversations with something unread). The icons themselves are always outline; only the badge
// signals unread.
export function HomeHeader({ authed }: { authed: boolean }) {
  const { unseen } = useActivity();
  const { count: chats } = useMessagesUnread();
  return (
    <header className="sticky top-0 z-20 bg-bg px-3 md:hidden" style={{ paddingTop: "env(safe-area-inset-top)" }}>
      <div className="flex h-12 items-center justify-between">
        <Link href="/" aria-label="Anaija home" className="inline-flex items-center">
          <Wordmark size={30} />
        </Link>
        {authed ? (
          <div className="-mr-2 flex items-center">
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
  );
}

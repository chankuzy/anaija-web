"use client";
import { confirmDialog } from "@/lib/ui/dialog";

import { useEffect, useState } from "react";
import { Icon } from "@/components/ui/icon";
import { ApiError } from "@/lib/api/client";
import { usersApi, type UserProfile } from "@/lib/api/users";

export function ProfileMenu({
  profile,
  following,
  onClose,
  onUnfollow,
  onBlocked,
  onToast,
}: {
  profile: UserProfile;
  following: boolean;
  onClose: () => void;
  onUnfollow: () => void;
  onBlocked: () => void;
  onToast: (m: string) => void;
}) {
  const [notify, setNotify] = useState<boolean | null>(null);
  const [blocked, setBlocked] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let off = false;
    usersApi
      .blockedIds()
      .then((ids) => {
        if (!off) setBlocked(ids.has(profile.id));
      })
      .catch(() => {});
    if (following) {
      usersApi
        .notifyGet(profile.id)
        .then((v) => {
          if (!off) setNotify(v);
        })
        .catch(() => {});
    }
    return () => {
      off = true;
    };
  }, [profile.id, following]);

  async function toggleNotify() {
    if (busy) return;
    const prev = notify ?? false;
    setNotify(!prev);
    setBusy(true);
    try {
      const v = await usersApi.notifyToggle(profile.id);
      setNotify(v);
      onToast(v ? `You'll be notified when @${profile.username} posts` : `Post notifications off for @${profile.username}`);
    } catch (e) {
      setNotify(prev);
      onToast(e instanceof ApiError ? e.message : "Couldn't update");
    } finally {
      setBusy(false);
    }
  }

  async function block() {
    if (!(await confirmDialog({ title: `Block @${profile.username}?`, message: "You'll stop following each other and your conversation with them will be hidden.", confirmLabel: "Block", danger: true }))) return;
    onClose();
    try {
      await usersApi.toggleBlock(profile.id);
      onToast(`Blocked @${profile.username}`);
      onBlocked();
    } catch (e) {
      onToast(e instanceof ApiError ? e.message : "Couldn't block");
    }
  }

  async function unblock() {
    onClose();
    try {
      if (await usersApi.toggleBlock(profile.id)) await usersApi.toggleBlock(profile.id);
      onToast(`Unblocked @${profile.username}`);
    } catch (e) {
      onToast(e instanceof ApiError ? e.message : "Couldn't unblock");
    }
  }

  const row = "flex w-full items-center gap-3 px-4 py-3 text-left text-[16px] font-normal tracking-[-0.011em] text-fg transition-colors hover:bg-fg/8 active:bg-fg/12";
  return (
    <div className="fixed inset-0 z-50">
      <button type="button" aria-label="Close menu" onClick={onClose} className="absolute inset-0 cursor-default bg-black/40" />
      <div
        role="menu"
        className="glass zoom-in absolute right-3 w-[252px] origin-top-right overflow-hidden rounded-[18px] py-1.5"
        style={{ top: "calc(60px + env(safe-area-inset-top))" }}
      >
        {following && (
          <>
            <button
              type="button"
              role="menuitem"
              className={row}
              onClick={() => {
                onClose();
                onUnfollow();
              }}
            >
              <Icon name="userCross" className="size-5 text-fg" />
              Unfollow
            </button>
            <button type="button" role="menuitem" className={row} onClick={() => void toggleNotify()}>
              <Icon name="bell" filled={notify === true} className={`size-5 ${notify ? "text-brand" : "text-fg"}`} />
              <span className="flex-1">Notify me of posts</span>
              <span className={`flex h-[26px] w-[44px] items-center rounded-full p-[2px] transition-colors duration-300 ${notify ? "justify-end bg-success" : "justify-start bg-fg/25"}`}>
                <span className={`size-[22px] rounded-full bg-white shadow-[0_2px_5px_rgba(0,0,0,0.3)]`} />
              </span>
            </button>
            <div className="my-1 h-1.5" />
          </>
        )}
        {blocked === true ? (
          <button type="button" role="menuitem" className={row} onClick={() => void unblock()}>
            <Icon name="forbidden" className="size-5 text-fg" />
            Unblock @{profile.username}
          </button>
        ) : (
          <button type="button" role="menuitem" className={`${row} !text-danger`} onClick={() => void block()}>
            <Icon name="forbidden" className="size-5 text-danger" />
            Block @{profile.username}
          </button>
        )}
      </div>
    </div>
  );
}

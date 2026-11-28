"use client";
import { openAuth } from "@/lib/auth/auth-modal";
import { ProfileHoverCard } from "@/components/profile/profile-hover-card";
import { UserRowsSkeleton } from "@/components/ui/skeleton";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef } from "react";
import { Avatar } from "@/components/ui/avatar";
import { Icon } from "@/components/ui/icon";
import { usersApi, type FollowUser } from "@/lib/api/users";
import { useAuth } from "@/lib/auth/auth-context";
import { seedFollows, toggleFollow, useIsFollowing } from "@/lib/feed/follow-store";
import { formatCount } from "@/lib/format";
import { usePaged, type Page } from "@/lib/paged/use-paged";
import { useMyFollowerIds } from "@/lib/profile/use-my-followers";
import { useProfile } from "@/lib/profile/use-profile";

type Kind = "followers" | "following";

function Row({ u, isSelf, followsMe }: { u: FollowUser; isSelf: boolean; followsMe: boolean }) {
  const following = useIsFollowing(u.id, u.is_following);
  const mutual = following && followsMe;
  const href = u.username ? `/u/${u.username}` : "#";
  return (
    <div className="flex items-center gap-3.5 py-3">
      <Link href={href} className="flex min-w-0 flex-1 items-center gap-4 active:opacity-70">
        <ProfileHoverCard username={u.username}>
          <Avatar url={u.avatar} name={u.name ?? u.username} size={60} />
        </ProfileHoverCard>
        <span className="min-w-0">
          <span className="block truncate text-[17px] font-bold leading-tight text-fg">{u.name ?? u.username}</span>
          <span className="mt-1 block truncate text-[15px] leading-tight text-fg/50">
            @{u.username}
            {mutual ? (
              <span className="font-semibold text-brand"> · Mutual</span>
            ) : (
              followsMe && <span> · Follows you</span>
            )}
          </span>
        </span>
      </Link>
      {!isSelf && (
        <button
          type="button"
          onClick={() => void toggleFollow(u.id, following)}
          className={`h-[38px] min-w-[108px] shrink-0 rounded-full px-5 text-[14px] font-bold transition active:scale-[0.96] ${
            following ? "bg-surface-interactive text-fg" : "bg-brand text-brand-fg hover:bg-brand-hover"
          }`}
        >
          {following ? "Following" : followsMe ? "Follow back" : "Follow"}
        </button>
      )}
    </div>
  );
}

export function FollowListView({ username, kind }: { username: string; kind: Kind }) {
  const router = useRouter();
  const { status, user } = useAuth();
  const authed = status === "authed";
  const viewingOwn = user?.username === username;
  const { profile } = useProfile(username, authed);

  useEffect(() => {
    if (status === "guest") openAuth();
  }, [status, router]);

  const load = useCallback(
    async (cursor: number | null, signal?: AbortSignal): Promise<Page<FollowUser, number>> => {
      const page = cursor ?? 1;
      const r = await usersApi.followList(kind, username, page, signal);
      seedFollows(r.data);
      return { items: r.data, cursor: r.has_more ? page + 1 : null, hasMore: r.has_more };
    },
    [kind, username],
  );
  const list = usePaged<FollowUser, number>({ id: `${kind}:${username}`, enabled: authed, load });
  const mine = useMyFollowerIds(user?.username, authed);

  const items = list.data?.items ?? [];
  const hasMore = list.data?.hasMore ?? false;
  const loadingMore = list.data?.loadingMore ?? false;
  const moreError = list.data?.moreError ?? false;
  const loadMore = list.loadMore;
  const sentinel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = sentinel.current;
    if (!el || !hasMore) return;
    const io = new IntersectionObserver((es) => es[0]?.isIntersecting && loadMore(), { rootMargin: "600px 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, [items.length, hasMore, loadingMore, moreError, loadMore]);

  const tab = (k: Kind, label: string, count: number | undefined) => {
    const active = k === kind;
    return (
      <Link
        href={`/u/${username}/${k}`}
        replace
        role="tab"
        aria-selected={active}
        className={`flex h-[52px] flex-1 items-center justify-center gap-1.5 text-[16px] transition-colors ${
          active ? "font-extrabold text-fg" : "font-semibold text-fg/45 active:text-fg/70"
        }`}
      >
        {label}
        {count !== undefined && (
          <span className={`text-[14px] font-semibold tabular-nums ${active ? "text-fg/60" : "text-fg/35"}`}>{formatCount(count)}</span>
        )}
      </Link>
    );
  };

  let body: React.ReactNode;
  if (status !== "authed" || (list.loading && !list.data)) {
    body = <UserRowsSkeleton />;
  } else if (list.data?.error && items.length === 0) {
    body = (
      <div className="py-20 text-center">
        <p className="text-[17px] font-bold text-fg">Couldn&apos;t load</p>
        <p className="mt-1 text-[15px] text-muted">{list.data.error}</p>
        <button
          type="button"
          onClick={list.reload}
          className="mt-5 h-11 rounded-full bg-surface-interactive px-7 text-[15px] font-bold text-fg transition active:scale-[0.96]"
        >
          Try again
        </button>
      </div>
    );
  } else if (items.length === 0) {
    body = (
      <div className="py-24 text-center">
        <p className="text-[19px] font-bold text-fg">{kind === "followers" ? "No followers yet" : "Not following anyone yet"}</p>
        <p className="mt-1.5 text-[15px] text-muted">
          {kind === "followers" ? "When people follow this account, they show up here" : "Accounts this user follows show up here"}
        </p>
      </div>
    );
  } else {
    body = (
      <>
        {items.map((u) => (
          <Row key={u.id} u={u} isSelf={user?.id === u.id} followsMe={(viewingOwn && kind === "followers") || mine.has(u.id)} />
        ))}
        <div ref={sentinel} className="h-px" />
        {loadingMore && <UserRowsSkeleton count={2} />}
        {moreError && (
          <button type="button" onClick={() => loadMore(true)} className="mx-auto block py-4 text-[13px] font-semibold text-muted">
            Couldn&apos;t load more · tap to retry
          </button>
        )}
      </>
    );
  }

  return (
    <div className="mx-auto w-full max-w-[600px] pb-8">
      <header className="sticky top-0 z-20 bg-bg" style={{ paddingTop: "env(safe-area-inset-top)" }}>
        <div className="flex h-16 items-center gap-1 px-2">
          <button
            type="button"
            aria-label="Back"
            onClick={() => router.back()}
            className="grid size-11 place-items-center rounded-full text-fg transition active:bg-fg/10"
          >
            <Icon name="back" weight="strong" className="size-6" />
          </button>
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-[18px] font-extrabold leading-tight tracking-tight text-fg">{profile?.name ?? username}</h1>
            <p className="truncate text-[13px] leading-tight text-fg/45">@{username}</p>
          </div>
        </div>

        <div role="tablist" className="relative flex border-b border-fg/[0.08]">
          {tab("followers", "Followers", profile?.counts.followers)}
          {tab("following", "Following", profile?.counts.following)}
          <span
            aria-hidden="true"
            className={`absolute bottom-[-1px] left-0 h-[3px] w-1/2 px-10 transition-transform duration-300 ease-out ${
              kind === "followers" ? "translate-x-0" : "translate-x-full"
            }`}
          >
            <span className="mx-auto block h-full w-full max-w-[64px] rounded-full bg-brand" />
          </span>
        </div>
      </header>
      <div className="px-4 pt-1">{body}</div>
    </div>
  );
}

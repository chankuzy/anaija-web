import type { Metadata } from "next";
import { Suspense } from "react";
import { ProfilePostsView, type PostsSource } from "@/components/profile/profile-posts-view";

export const metadata: Metadata = { title: "Posts" };

const SOURCES: readonly PostsSource[] = ["posts", "reposts", "liked", "saved"];
const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

// /u/{username}/posts?post=ID&tab=posts: the profile grid's "open a post" page. params and searchParams are awaited
// inside Suspense because cacheComponents is on.
async function Inner({
  params,
  searchParams,
}: {
  params: Promise<{ username: string }>;
  searchParams: Promise<{ post?: string | string[]; tab?: string | string[] }>;
}) {
  const { username } = await params;
  const sp = await searchParams;
  const id = Number(first(sp.post));
  const tab = first(sp.tab);
  const source = SOURCES.find((s) => s === tab) ?? "posts";
  return (
    <ProfilePostsView
      username={decodeURIComponent(username)}
      postId={Number.isInteger(id) && id > 0 ? id : null}
      source={source}
    />
  );
}

export default function Page({
  params,
  searchParams,
}: {
  params: Promise<{ username: string }>;
  searchParams: Promise<{ post?: string | string[]; tab?: string | string[] }>;
}) {
  return (
    <Suspense fallback={<div className="h-dvh" />}>
      <Inner params={params} searchParams={searchParams} />
    </Suspense>
  );
}

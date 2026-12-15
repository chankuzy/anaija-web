import { cacheLife, cacheTag } from "next/cache";
import { callFunction } from "@/lib/server/upstream";
import { normPost } from "@/lib/api/feed";
import type { Post } from "@/lib/api/feed-types";

export interface PublicTile {
  id: number;
  type: string;
  thumbnail: string | null;
}
export interface PublicProfile {
  id: number;
  name: string | null;
  username: string;
  bio: string | null;
  tagline: string | null;
  avatar: string | null;
  cover: string | null;
  is_verified: boolean;
  campus_verified: boolean;
  institution: string | null;
  counts: { posts: number; listings: number; followers: number };
  tiles: PublicTile[];
}
/** Link-card data for a community post guests cannot read. Caption and image only when the community previews publicly. */
export interface PostPreview {
  community: { name: string; slug: string };
  caption: string | null;
  image: string | null;
}

// Cached reads shared by generateMetadata and the page, so one request hits upstream once.
// 404 -> null (cached); any other failure throws, so a transient error is never cached as "gone".
async function fetchPost(id: number): Promise<Post | null> {
  "use cache";
  cacheLife({ stale: 30, revalidate: 60, expire: 3600 });
  cacheTag(`public-post:${id}`);
  const res = await callFunction(`public-post/${id}`);
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`public-post ${res.status}`);
  return normPost((await res.json()) as Post);
}

// Only called after fetchPost came back null. The 404 body carries `share_preview` for community posts.
async function fetchPostPreview(id: number): Promise<PostPreview | null> {
  "use cache";
  cacheLife({ stale: 30, revalidate: 60, expire: 3600 });
  cacheTag(`public-post:${id}`);
  const res = await callFunction(`public-post/${id}`);
  if (res.status !== 404) return null;
  const j = (await res.json().catch(() => null)) as { share_preview?: Partial<PostPreview> } | null;
  const p = j?.share_preview;
  const https = (u: unknown) => (typeof u === "string" && /^https:\/\//i.test(u) ? u : null);
  return p?.community?.name && p.community.slug
    ? { community: p.community, caption: p.caption ?? null, image: https(p.image) }
    : null;
}

async function fetchProfile(username: string): Promise<PublicProfile | null> {
  "use cache";
  cacheLife({ stale: 30, revalidate: 60, expire: 3600 });
  cacheTag(`public-profile:${username.toLowerCase()}`);
  const res = await callFunction(`public-profile/${encodeURIComponent(username)}`);
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`public-profile ${res.status}`);
  return (await res.json()) as PublicProfile;
}

/** Post | null (gone / not public) | undefined (couldn't load right now). */
export async function getPublicPost(id: number): Promise<Post | null | undefined> {
  if (!Number.isInteger(id) || id <= 0) return null;
  try {
    return await fetchPost(id);
  } catch {
    return undefined;
  }
}

export async function getPostPreview(id: number): Promise<PostPreview | null> {
  if (!Number.isInteger(id) || id <= 0) return null;
  try {
    return await fetchPostPreview(id);
  } catch {
    return null;
  }
}

export async function getPublicProfile(username: string): Promise<PublicProfile | null | undefined> {
  if (!/^[\w.]{1,50}$/.test(username)) return null;
  try {
    return await fetchProfile(username);
  } catch {
    return undefined;
  }
}

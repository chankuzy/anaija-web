import { cacheLife, cacheTag } from "next/cache";
import { callFunction } from "@/lib/server/upstream";

export interface Inviter {
  name: string | null;
  username: string | null;
  avatar: string | null;
}

export function cleanCode(v: string): string | null {
  const c = String(v ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 16);
  return c.length >= 4 ? c : null;
}

// 404 -> null (cached); any other failure throws so a transient error is never cached as "unknown code".
async function fetchInviter(code: string): Promise<Inviter | null> {
  "use cache";
  cacheLife({ stale: 60, revalidate: 300, expire: 3600 });
  cacheTag(`invite:${code}`);
  const res = await callFunction("invite-preview", { query: `code=${encodeURIComponent(code)}` });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`invite-preview ${res.status}`);
  return (await res.json()) as Inviter;
}

/** Inviter | null (unknown code) | undefined (couldn't load right now). */
export async function getInviter(code: string): Promise<Inviter | null | undefined> {
  try {
    return await fetchInviter(code);
  } catch {
    return undefined;
  }
}

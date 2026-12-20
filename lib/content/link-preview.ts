import { useEffect, useState } from "react";
import { api } from "@/lib/api/client";

export interface LinkPreview {
  url: string;
  provider: "web" | "youtube" | "drive";
  kind: string;
  status: "ready" | "restricted";
  title: string | null;
  description: string | null;
  image: string | null;
  site: string | null;
  domain: string;
  favicon: string | null;
  channel: string | null;
  label: string | null;
}

const https = (v: unknown): string | null => (typeof v === "string" && /^https:\/\//i.test(v) && v.length <= 2048 ? v : null);
const text = (v: unknown, n: number): string | null => (typeof v === "string" && v.trim() ? v.slice(0, n) : null);

/** Validates a preview from the server or from a stored post. Anything malformed is simply not shown. */
export function parsePreview(raw: unknown): LinkPreview | null {
  if (typeof raw !== "object" || raw === null) return null;
  const r = raw as Record<string, unknown>;
  const url = typeof r.url === "string" && /^https?:\/\//i.test(r.url) && r.url.length <= 2048 ? r.url : null;
  const status = r.status === "ready" || r.status === "restricted" ? r.status : null;
  const domain = text(r.domain, 253);
  if (!url || !status || !domain) return null;
  const meta = typeof r.meta === "object" && r.meta !== null ? (r.meta as Record<string, unknown>) : {};
  return {
    url,
    provider: r.provider === "youtube" || r.provider === "drive" ? r.provider : "web",
    kind: text(r.kind, 20) ?? "link",
    status,
    title: text(r.title, 200),
    description: text(r.description, 300),
    image: https(r.image),
    site: text(r.site, 60),
    domain,
    favicon: https(r.favicon),
    channel: text(meta.channel, 100),
    label: text(meta.label, 40),
  };
}

/** The previews frozen into a post's content when it was published (at most 3). */
export function previewsOf(c: { previews?: unknown }): LinkPreview[] {
  if (!Array.isArray(c.previews)) return [];
  const out: LinkPreview[] = [];
  for (const p of c.previews.slice(0, 3)) {
    const v = parsePreview(p);
    if (v && !out.some((o) => o.url === v.url)) out.push(v);
  }
  return out;
}

const TRACKING = /^(utm_[a-z0-9_]+|fbclid|gclid|dclid|msclkid|mc_eid|igshid|ref_src)$/i;
const YT_HOSTS = new Set(["youtube.com", "www.youtube.com", "m.youtube.com", "music.youtube.com", "youtube-nocookie.com", "www.youtube-nocookie.com"]);

/**
 * Stable identity of a link, mirroring the server's normalisation (tracking params and fragments dropped, every
 * YouTube form collapsed to one id). Used to match a link typed in the text with its frozen preview.
 */
export function linkKey(raw: string): string | null {
  try {
    const u = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
    const h = u.hostname.toLowerCase();
    const seg = u.pathname.split("/").filter(Boolean);
    let id: string | null | undefined;
    if (h === "youtu.be") id = seg[0];
    else if (YT_HOSTS.has(h)) id = seg[0] === "watch" ? u.searchParams.get("v") : ["shorts", "embed", "live", "v"].includes(seg[0] ?? "") ? seg[1] : null;
    if (id && /^[\w-]{11}$/.test(id)) return `yt:${id}`;
    u.hash = "";
    for (const k of [...u.searchParams.keys()]) if (TRACKING.test(k)) u.searchParams.delete(k);
    return u.toString().replace(/\/$/, "");
  } catch {
    return null;
  }
}

// Session cache keyed by the URL as typed. null = nothing to show (the link itself still works).
const cache = new Map<string, LinkPreview | null>();
const inflight = new Set<string>();

/** Previews for the links found while composing. Debounced; each URL is looked up once per session. */
export function useLinkPreviews(urls: string[], enabled = true): LinkPreview[] {
  const [, bump] = useState(0);
  const key = urls.join("\n");
  useEffect(() => {
    if (!enabled) return;
    const todo = urls.filter((u) => !cache.has(u) && !inflight.has(u)).slice(0, 3);
    if (!todo.length) return;
    const timer = setTimeout(async () => {
      todo.forEach((u) => inflight.add(u));
      try {
        const r = await api.post<{ previews?: unknown[] }>("content/link-preview", { urls: todo });
        todo.forEach((u, i) => cache.set(u, parsePreview(r.previews?.[i])));
      } catch {
        /* left uncached: the next edit retries */
      } finally {
        todo.forEach((u) => inflight.delete(u));
        bump((n) => n + 1);
      }
    }, 700);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, enabled]);

  const out: LinkPreview[] = [];
  for (const u of urls) {
    const p = cache.get(u);
    if (p && !out.some((o) => o.url === p.url)) out.push(p);
  }
  return out;
}

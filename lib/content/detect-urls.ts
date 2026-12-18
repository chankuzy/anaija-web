import type { RichNode } from "./rich-text";

// Finds links while composing. Same rules as the server's extractUrls; the server decides what is actually fetched.
const TLD = "com|ng|org|net|io|app|co|me|ly|link|xyz|edu|gov";
const URL_RE = new RegExp(
  `https?:\\/\\/[^\\s<>"']+|(?<![\\w@./-])(?:www\\.)?(?:[a-z0-9-]+\\.)+(?:${TLD})(?![a-z0-9-])(?:\\/[^\\s<>"']*)?`,
  "gi",
);
const TRAIL = ".,!?;:)]}'\"”’";

const href = (s: string) => {
  const u = /^https?:\/\//i.test(s) ? s : `https://${s}`;
  try {
    return new URL(u).protocol.startsWith("http") ? u : null;
  } catch {
    return null;
  }
};

export function extractUrls(text: string): string[] {
  const out: string[] = [];
  for (const m of text.matchAll(URL_RE)) {
    let s = m[0];
    while (s && TRAIL.includes(s[s.length - 1])) {
      if (s.endsWith(")") && s.split("(").length - 1 >= s.split(")").length - 1) break;
      s = s.slice(0, -1);
    }
    const u = href(s);
    if (u && !out.includes(u)) out.push(u);
  }
  return out;
}

/** http(s) link marks in a TipTap document. */
export function urlsOfDoc(doc: RichNode): string[] {
  const out: string[] = [];
  const walk = (n: RichNode, d: number) => {
    if (d > 12) return;
    for (const m of n.marks ?? []) {
      const h = m.type === "link" ? m.attrs?.href : undefined;
      if (h && /^https?:\/\//i.test(h) && !out.includes(h)) out.push(h);
    }
    for (const c of n.content ?? []) walk(c, d + 1);
  };
  walk(doc, 0);
  return out;
}

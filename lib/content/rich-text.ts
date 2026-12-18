// Rich text (TipTap / ProseMirror JSON). Server twin: supabase/functions/_shared/content/richText.ts (strict sanitiser).
// The server stores only sanitised documents; the renderer still treats everything as untrusted and never uses innerHTML.
export interface RichMark {
  type: string;
  attrs?: { href?: string };
}
export interface RichNode {
  type: string;
  attrs?: { level?: number };
  content?: RichNode[];
  marks?: RichMark[];
  text?: string;
}
export type RichDoc = RichNode & { type: "doc"; content: RichNode[] };

export function isRichDoc(v: unknown): v is RichDoc {
  return typeof v === "object" && v !== null && (v as RichNode).type === "doc" && Array.isArray((v as RichNode).content);
}

const inline = (ns: RichNode[]) => ns.map((x) => (x.type === "hardBreak" ? "\n" : (x.text ?? ""))).join("");
function item(li: RichNode, marker: string): string[] {
  const lines = blocks(li.content ?? []);
  return lines.length ? [marker + lines[0], ...lines.slice(1).map((l) => "  " + l)] : [];
}
function blocks(ns: RichNode[]): string[] {
  const out: string[] = [];
  for (const n of ns) {
    if (n.type === "paragraph" || n.type === "heading") out.push(inline(n.content ?? []));
    else if (n.type === "blockquote") out.push(...blocks(n.content ?? []));
    else if (n.type === "bulletList") for (const li of n.content ?? []) out.push(...item(li, "• "));
    else if (n.type === "orderedList") (n.content ?? []).forEach((li, i) => out.push(...item(li, `${i + 1}. `)));
  }
  return out;
}

/** Same mirror the server writes to posts.caption. Use it for empty checks and counters in composers. */
export const richPlainText = (doc: RichNode): string => blocks(doc.content ?? []).join("\n").replace(/\n{3,}/g, "\n\n").trim();

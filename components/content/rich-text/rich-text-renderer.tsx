"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { CaptionText, LINK, resolve } from "@/components/home/caption-text";
import { isRichDoc, type RichNode } from "@/lib/content/rich-text";

const stop = (e: React.MouseEvent) => e.stopPropagation(); // a link tap must not trigger the post's own tap

function LinkMark({ href, children }: { href: string; children: ReactNode }) {
  if (/^mailto:/i.test(href))
    return (
      <a href={href} onClick={stop} className={LINK}>
        {children}
      </a>
    );
  const r = resolve(href);
  if (!r) return <>{children}</>;
  return r.internal ? (
    <Link href={r.href} onClick={stop} className={LINK}>
      {children}
    </Link>
  ) : (
    <a href={r.href} target="_blank" rel="noopener noreferrer nofollow ugc" onClick={stop} className={LINK}>
      {children}
    </a>
  );
}

function Inline({ node }: { node: RichNode }) {
  if (node.type === "hardBreak") return <br />;
  const text = node.text ?? "";
  const marks = node.marks ?? [];
  const has = (t: string) => marks.some((m) => m.type === t);
  const href = marks.find((m) => m.type === "link")?.attrs?.href;
  // @mentions, #hashtags and bare URLs inside plain runs behave exactly like captions do.
  let out: ReactNode = has("code") || href ? text : <CaptionText text={text} />;
  if (has("code")) out = <code className="rounded-md bg-white/[0.08] px-1.5 py-0.5 font-mono text-[0.9em]">{out}</code>;
  if (has("strike")) out = <s>{out}</s>;
  if (has("underline")) out = <u>{out}</u>;
  if (has("italic")) out = <em>{out}</em>;
  if (has("bold")) out = <strong className="font-bold">{out}</strong>;
  if (href) out = <LinkMark href={href}>{out}</LinkMark>;
  return <>{out}</>;
}

function Inlines({ nodes }: { nodes?: RichNode[] }) {
  return (
    <>
      {(nodes ?? []).map((n, i) => (
        <Inline key={i} node={n} />
      ))}
    </>
  );
}

function Blocks({ nodes }: { nodes?: RichNode[] }) {
  return (
    <>
      {(nodes ?? []).map((n, i) => (
        <Block key={i} node={n} />
      ))}
    </>
  );
}

// No borders anywhere: quotes are a tone fill, the divider is the same short brand-style bar used on text posts.
function Block({ node }: { node: RichNode }): ReactNode {
  const kids = node.content ?? [];
  switch (node.type) {
    case "paragraph":
      return kids.length ? (
        <p className="whitespace-pre-wrap break-words">
          <Inlines nodes={kids} />
        </p>
      ) : (
        <p aria-hidden className="h-[0.75em]" />
      );
    case "heading": {
      const l = node.attrs?.level === 1 || node.attrs?.level === 3 ? node.attrs.level : 2;
      const cls =
        l === 1
          ? "text-[24px] font-extrabold leading-[1.2] tracking-tight"
          : l === 3
            ? "text-[17px] font-bold leading-[1.3]"
            : "text-[20px] font-bold leading-[1.25] tracking-tight";
      return (
        <div role="heading" aria-level={l} className={`${cls} break-words`}>
          <Inlines nodes={kids} />
        </div>
      );
    }
    case "bulletList":
    case "orderedList": {
      const Tag = node.type === "bulletList" ? "ul" : "ol";
      return (
        <Tag className={`${node.type === "bulletList" ? "list-disc" : "list-decimal"} space-y-1 pl-5`}>
          {kids.map((li, i) => (
            <li key={i} className="space-y-1 break-words">
              <Blocks nodes={li.content} />
            </li>
          ))}
        </Tag>
      );
    }
    case "blockquote":
      return (
        <blockquote className="space-y-2 rounded-xl bg-white/[0.05] px-4 py-2.5 text-fg/85">
          <Blocks nodes={kids} />
        </blockquote>
      );
    case "horizontalRule":
      return <div role="separator" className="mx-auto my-1 h-[3px] w-8 rounded-full bg-white/15" />;
    default:
      return null;
  }
}

/**
 * The one place formatted text is drawn. `doc` is the sanitised TipTap JSON; `fallback` is the legacy plain text
 * (posts.caption), so every old post renders exactly as before.
 */
export function RichText({ doc, fallback, className = "" }: { doc?: unknown; fallback?: string | null; className?: string }) {
  if (isRichDoc(doc) && doc.content.length)
    return (
      <div className={`selectable space-y-3 break-words ${className}`}>
        <Blocks nodes={doc.content} />
      </div>
    );
  const t = (fallback ?? "").trim();
  if (!t) return null;
  return (
    <p className={`selectable whitespace-pre-wrap break-words ${className}`}>
      <CaptionText text={t} />
    </p>
  );
}

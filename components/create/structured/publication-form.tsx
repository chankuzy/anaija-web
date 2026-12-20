/* eslint-disable @next/next/no-img-element */
"use client";

import { useMemo, useRef, useState } from "react";
import { LinkPreviewCard } from "@/components/content/previews/link-preview-card";
import { Icon } from "@/components/ui/icon";
import { extractUrls } from "@/lib/content/detect-urls";
import { useLinkPreviews } from "@/lib/content/link-preview";
import { hashtagsOf, type Visibility } from "@/lib/create/types";
import { isImageFile, useStructuredPublish } from "@/lib/create/structured";
import { useObjectUrl } from "@/lib/create/use-object-url";
import { AREA, Count, INPUT, Label, ToggleRow, VisibilityChips } from "./fields";
import { FormFrame } from "./frame";

type BlockType = "heading" | "paragraph" | "quote" | "list";
interface Block {
  id: string;
  type: BlockType;
  text: string;
}
const MAX_IMAGES = 10;
const NAMES: Record<BlockType, string> = { heading: "Heading", paragraph: "Paragraph", quote: "Quote", list: "List" };
const HINT: Record<BlockType, string> = { heading: "Section heading", paragraph: "Write here…", quote: "A quote or key line", list: "One item per line" };
const block = (type: BlockType): Block => ({ id: crypto.randomUUID(), type, text: "" });

function Thumb({ file, index, last, busy, onMove, onRemove }: { file: File; index: number; last: boolean; busy: boolean; onMove: (d: -1 | 1) => void; onRemove: () => void }) {
  const url = useObjectUrl(file);
  const btn = "grid size-7 place-items-center rounded-full bg-black/65 text-white backdrop-blur-md disabled:opacity-30";
  return (
    <div className="relative aspect-square overflow-hidden rounded-2xl bg-surface-subtle">
      {url && <img src={url} alt="" className="size-full object-cover" />}
      {index === 0 && <span className="absolute left-2 top-2 rounded-pill bg-black/65 px-2.5 py-1 text-micro font-bold text-white">First</span>}
      <button type="button" aria-label="Remove image" disabled={busy} onClick={onRemove} className={`${btn} absolute right-2 top-2`}>
        <Icon name="close" className="size-3.5" />
      </button>
      <div className="absolute inset-x-2 bottom-2 flex justify-between">
        <button type="button" aria-label="Move earlier" disabled={busy || index === 0} onClick={() => onMove(-1)} className={btn}>
          <Icon name="chevronRight" className="size-4 rotate-180" />
        </button>
        <button type="button" aria-label="Move later" disabled={busy || last} onClick={() => onMove(1)} className={btn}>
          <Icon name="chevronRight" className="size-4" />
        </button>
      </div>
    </div>
  );
}

export function PublicationForm({ onClose }: { onClose: () => void }) {
  const pub = useStructuredPublish();
  const fileRef = useRef<HTMLInputElement>(null);
  const [images, setImages] = useState<File[]>([]);
  const [imageError, setImageError] = useState<string | null>(null);
  const [headline, setHeadline] = useState("");
  const [subtitle, setSubtitle] = useState("");
  const [blocks, setBlocks] = useState<Block[]>(() => [block("paragraph")]);
  const [visibility, setVisibility] = useState<Visibility>("public");
  const [allowComments, setAllowComments] = useState(true);
  const [dismissed, setDismissed] = useState<string[]>([]);

  // Links in the article text get a preview the author can remove; the link itself always stays in the text.
  const allText = blocks.map((b) => b.text).join("\n");
  const urls = useMemo(() => [...new Set(extractUrls(allText))].slice(0, 6), [allText]);
  const found = useLinkPreviews(urls);
  const shown = found.filter((p) => !dismissed.includes(p.url)).slice(0, 3);

  const addImages = (list: FileList | null) => {
    if (!list) return;
    const next = [...images];
    let err: string | null = null;
    for (const f of list) {
      if (next.length >= MAX_IMAGES) { err = `Add up to ${MAX_IMAGES} images.`; break; }
      if (!isImageFile(f)) { err = "Only images can be added."; continue; }
      next.push(f);
    }
    setImageError(err);
    setImages(next);
  };
  const moveImage = (i: number, d: -1 | 1) =>
    setImages((p) => {
      const j = i + d;
      if (j < 0 || j >= p.length) return p;
      const n = [...p];
      [n[i], n[j]] = [n[j], n[i]];
      return n;
    });

  const set = (id: string, text: string) => setBlocks((p) => p.map((b) => (b.id === id ? { ...b, text } : b)));
  const move = (id: string, d: -1 | 1) =>
    setBlocks((p) => {
      const i = p.findIndex((b) => b.id === id);
      const j = i + d;
      if (i < 0 || j < 0 || j >= p.length) return p;
      const n = [...p];
      [n[i], n[j]] = [n[j], n[i]];
      return n;
    });

  const hasParagraph = blocks.some((b) => b.type === "paragraph" && b.text.trim());
  const problem = !headline.trim() ? "Add a headline" : !hasParagraph ? "Write at least one paragraph" : null;

  const submit = () =>
    void pub.run(images, async (ctx) => {
      const out = blocks
        .map((b) =>
          b.type === "list"
            ? { type: "list", items: b.text.split("\n").map((s) => s.trim()).filter(Boolean) }
            : { type: b.type, text: b.text.trim() },
        )
        .filter((b) => ("items" in b ? (b.items?.length ?? 0) > 0 : b.text.length > 0));
      const media = [];
      for (const f of images) media.push(await ctx.image(f));
      return {
        type: "post",
        subtype: "article",
        caption: headline.trim(),
        hashtags: hashtagsOf(`${headline} ${subtitle}`),
        visibility,
        allow_comments: allowComments,
        ...(media.length ? { media } : {}),
        content: { headline: headline.trim(), subtitle: subtitle.trim(), blocks: out, previews: shown.map((p) => p.url) },
      };
    });

  return (
    <FormFrame title="New publication" cta="Publish" ready={problem === null} hint={problem} dirty={!!headline.trim() || hasParagraph || images.length > 0} pub={pub} onSubmit={submit} onClose={onClose}>
      <input ref={fileRef} type="file" accept="image/*" multiple hidden onChange={(e) => { addImages(e.target.files); e.target.value = ""; }} />

      <Label hint={`Optional · up to ${MAX_IMAGES}`}>Images</Label>
      {images.length > 0 && (
        <div className="grid grid-cols-3 gap-2">
          {images.map((f, i) => (
            <Thumb
              key={`${f.name}-${f.size}-${i}`}
              file={f}
              index={i}
              last={i === images.length - 1}
              busy={pub.busy}
              onMove={(d) => moveImage(i, d)}
              onRemove={() => setImages((p) => p.filter((_, j) => j !== i))}
            />
          ))}
        </div>
      )}
      {images.length < MAX_IMAGES && (
        <button type="button" disabled={pub.busy} onClick={() => fileRef.current?.click()} className={`grid w-full place-items-center rounded-[22px] bg-surface-subtle text-muted transition-colors hover:bg-surface-interactive ${images.length ? "mt-2 h-12" : "aspect-[16/7]"}`}>
          <span className="flex items-center gap-2 text-body font-bold text-fg">
            <Icon name={images.length ? "plus" : "gallery"} filled={!images.length} className="size-5" />
            {images.length ? "Add more images" : "Add images"}
          </span>
        </button>
      )}
      {imageError && <p role="alert" className="mt-2 text-secondary text-danger">{imageError}</p>}

      <Label>Headline</Label>
      <textarea className={`${AREA} min-h-[72px] text-[20px] font-bold`} placeholder="Headline" maxLength={140} value={headline} disabled={pub.busy} onChange={(e) => setHeadline(e.target.value.replace(/\n/g, " "))} />
      <Count n={headline.length} max={140} />

      <Label hint="Optional">Subtitle</Label>
      <input className={INPUT} placeholder="One line that sets it up" maxLength={200} value={subtitle} disabled={pub.busy} onChange={(e) => setSubtitle(e.target.value)} />

      <Label>Article</Label>
      <div className="space-y-3">
        {blocks.map((b, i) => (
          <div key={b.id} className="rounded-2xl bg-surface-subtle p-3">
            <div className="mb-2 flex items-center gap-1">
              <span className="flex-1 text-micro font-semibold uppercase tracking-[0.08em] text-muted">{NAMES[b.type]}</span>
              <button type="button" aria-label="Move up" disabled={pub.busy || i === 0} onClick={() => move(b.id, -1)} className="grid size-8 place-items-center rounded-full text-muted hover:bg-fg/8 disabled:opacity-30">
                <Icon name="chevronDown" className="size-4 rotate-180" />
              </button>
              <button type="button" aria-label="Move down" disabled={pub.busy || i === blocks.length - 1} onClick={() => move(b.id, 1)} className="grid size-8 place-items-center rounded-full text-muted hover:bg-fg/8 disabled:opacity-30">
                <Icon name="chevronDown" className="size-4" />
              </button>
              <button type="button" aria-label="Remove block" disabled={pub.busy || blocks.length === 1} onClick={() => setBlocks((p) => p.filter((x) => x.id !== b.id))} className="grid size-8 place-items-center rounded-full text-muted hover:bg-fg/8 disabled:opacity-30">
                <Icon name="close" className="size-4" />
              </button>
            </div>
            <textarea
              className={`w-full resize-none bg-transparent leading-[1.55] text-fg outline-none placeholder:text-muted [field-sizing:content] ${
                b.type === "heading" ? "min-h-[32px] text-[20px] font-extrabold" : b.type === "quote" ? "min-h-[48px] text-[17px] italic" : "min-h-[96px] text-[16px]"
              }`}
              placeholder={HINT[b.type]}
              maxLength={5000}
              value={b.text}
              disabled={pub.busy}
              onChange={(e) => set(b.id, e.target.value)}
            />
          </div>
        ))}
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        {(Object.keys(NAMES) as BlockType[]).map((t) => (
          <button key={t} type="button" disabled={pub.busy || blocks.length >= 200} onClick={() => setBlocks((p) => [...p, block(t)])} className="inline-flex items-center gap-1.5 rounded-full bg-surface-interactive px-3.5 py-2 text-secondary font-bold text-fg">
            <Icon name="plus" className="size-4" />
            {NAMES[t]}
          </button>
        ))}
      </div>

      {shown.length > 0 && (
        <>
          <Label hint="First link leads the post · × removes the preview, not the link">Link previews</Label>
          <div className="space-y-2">
            {shown.map((p, i) => (
              <LinkPreviewCard key={p.url} p={p} hero={i === 0} onRemove={() => setDismissed((d) => [...d, p.url])} />
            ))}
          </div>
        </>
      )}

      <VisibilityChips value={visibility} onChange={setVisibility} disabled={pub.busy} />
      <ToggleRow label="Allow comments" on={allowComments} onChange={setAllowComments} />
    </FormFrame>
  );
}

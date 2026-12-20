/* eslint-disable @next/next/no-img-element */
"use client";

// Standalone post page (/p/:id) for everything that is not a reel or a listing: text and image posts, polls,
// documents, publications, announcements and Course Desk questions. Same actions, comments and options sheet as a Home post.
import { useCallback, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { CommentsSheet } from "@/components/feed/comments-sheet";
import { OptionsSheet } from "@/components/feed/options-sheet";
import { CaptionText, withHashtags } from "@/components/home/caption-text";
import { When } from "@/components/home/renderers/announcement";
import { LinkPreviewCard } from "@/components/content/previews/link-preview-card";
import { RichText } from "@/components/content/rich-text/rich-text-renderer";
import { extractUrls } from "@/lib/content/detect-urls";
import { linkKey, previewsOf, type LinkPreview } from "@/lib/content/link-preview";
import { DocumentPages, PdfAttachment, isPdfUrl } from "@/components/home/renderers/document";
import { ImageCarousel, slidesOf } from "@/components/home/renderers/image-carousel";
import { PollCard } from "@/components/home/renderers/poll";
import { PostActions, PostHeader } from "@/components/home/post-anatomy";
import { Icon } from "@/components/ui/icon";
import { api } from "@/lib/api/client";
import type { Post } from "@/lib/api/feed-types";
import { postDetailApi } from "@/lib/api/post-detail";
import { useAuth } from "@/lib/auth/auth-context";
import { useCached } from "@/lib/cache/swr";
import { frameAspect, isImageMedia } from "@/lib/feed/content";
import { usePostActions } from "@/lib/feed/use-post-actions";
import { structuredOf, type ArticleBlock, type ArticleContent } from "@/lib/feed/structured";

const noop = () => {};

function Preview({ p }: { p: LinkPreview }) {
  return (
    <div className="mt-4">
      <LinkPreviewCard p={p} />
    </div>
  );
}

// Text is linkified (links, @mentions, #hashtags). `after[i]` = link previews that sit right under block i.
function Blocks({ blocks, after }: { blocks: ArticleBlock[]; after: LinkPreview[][] }) {
  return (
    <div className="selectable">
      {blocks.map((b, i) => (
        <div key={i}>
          {b.type === "heading" ? (
            <h2 className="mt-9 text-[23px] font-extrabold leading-[1.25] tracking-tight text-fg">
              <CaptionText text={b.text} />
            </h2>
          ) : b.type === "quote" ? (
            <blockquote className="mt-6 rounded-2xl bg-surface-subtle px-5 py-4 text-[18px] italic leading-[1.6] text-fg/90">
              <CaptionText text={b.text} />
            </blockquote>
          ) : b.type === "list" ? (
            <ul className="mt-4 list-disc space-y-2 pl-6 text-[17px] leading-[1.6] text-fg/90">
              {b.items.map((it, j) => (
                <li key={j}>
                  <CaptionText text={it} />
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-4 whitespace-pre-wrap break-words text-[17px] leading-[1.75] text-fg/90">
              <CaptionText text={b.text} />
            </p>
          )}
          {after[i]?.map((p) => <Preview key={p.url} p={p} />)}
        </div>
      ))}
    </div>
  );
}

// A publication: image gallery, then the first link as a large hero card, then the headline and the body. Every other
// link's preview sits directly under the block that contains that link (any left over go at the end).
function Article({ post, c, onLike }: { post: Post; c: ArticleContent; onLike: () => void }) {
  const slides = slidesOf(post);
  const [hero, ...rest] = previewsOf(c);
  const byKey = new Map<string, LinkPreview>();
  for (const p of rest) {
    const k = linkKey(p.url);
    if (k) byKey.set(k, p);
  }
  const placed = new Set<string>();
  const after = c.blocks.map((b) => {
    const out: LinkPreview[] = [];
    for (const u of extractUrls(b.type === "list" ? b.items.join("\n") : b.text)) {
      const k = linkKey(u);
      const p = k ? byKey.get(k) : undefined;
      if (p && !placed.has(p.url)) {
        placed.add(p.url);
        out.push(p);
      }
    }
    return out;
  });
  const leftover = rest.filter((p) => !placed.has(p.url));

  return (
    <article>
      {slides.length > 0 && (
        <div className="-mx-4 md:mx-0">
          <ImageCarousel slides={slides} aspect={frameAspect("gallery", post)} index={0} active={false} paused onOpen={noop} onLike={onLike} label="Publication images" />
        </div>
      )}
      {hero && (
        <div className={slides.length > 0 ? "mt-4" : ""}>
          <LinkPreviewCard p={hero} hero />
        </div>
      )}
      <h1 className="mt-5 text-[30px] font-extrabold leading-[1.15] tracking-tight text-fg">{c.headline}</h1>
      {c.subtitle && <p className="mt-2 text-[18px] leading-[1.45] text-muted">{c.subtitle}</p>}
      <p className="mt-3 text-supporting font-semibold text-muted">{c.read_minutes} min read</p>
      <Blocks blocks={c.blocks} after={after} />
      {leftover.length > 0 && (
        <div className="mt-6 space-y-3">
          {leftover.map((p) => (
            <LinkPreviewCard key={p.url} p={p} />
          ))}
        </div>
      )}
    </article>
  );
}

function Detail({ post, onLike }: { post: Post; onLike: () => void }) {
  const c = structuredOf(post);

  if (!c) {
    const slides = slidesOf(post);
    const caption = withHashtags(post.caption, post.hashtags);
    return (
      <div>
        {slides.length > 0 && (
          <ImageCarousel slides={slides} aspect={frameAspect("gallery", post)} index={0} active={false} paused onOpen={noop} onLike={onLike} label="Post images" />
        )}
        {caption && (
          <p className="selectable mt-4 whitespace-pre-wrap text-[17px] leading-[1.6] text-fg">
            <CaptionText text={caption} />
          </p>
        )}
      </div>
    );
  }

  if (c.kind === "poll") return <PollCard post={post} />;

  if (c.kind === "document") {
    return (
      <div>
        <h1 className="text-[26px] font-extrabold leading-[1.2] tracking-tight text-fg">{c.title || "Untitled document"}</h1>
        {c.description && <p className="selectable mt-2 whitespace-pre-wrap text-[16px] leading-[1.55] text-muted">{c.description}</p>}
        <div className="mt-4">
          <DocumentPages post={post} />
        </div>
      </div>
    );
  }

  if (c.kind === "article") return <Article post={post} c={c} onLike={onLike} />;

  if (c.kind === "question") {
    return (
      <article className="rounded-image bg-surface-subtle p-5">
        <p className="flex items-center gap-2 text-micro font-semibold uppercase tracking-[0.08em] text-muted">
          <Icon name="questionCircle" filled className="size-4 text-brand-ink" />
          Question
        </p>
        <h1 className="mt-2 text-[26px] font-extrabold leading-[1.2] tracking-tight text-fg">{c.title}</h1>
        {c.body && <p className="selectable mt-4 whitespace-pre-wrap text-[16px] leading-[1.65] text-fg/90">{c.body}</p>}
      </article>
    );
  }

  const images = post.media.filter(isImageMedia);
  const docs = post.media.filter((m) => (m.type ?? "").toLowerCase() === "document");
  return (
    <article className="rounded-image bg-surface-subtle p-5">
      {previewsOf(c)[0] && (
        <div className="mb-4">
          <LinkPreviewCard p={previewsOf(c)[0]} hero />
        </div>
      )}
      <p className="flex items-center gap-2 text-micro font-semibold uppercase tracking-[0.08em] text-muted">
        <span className="size-2 rounded-full bg-brand" />
        Announcement{c.publisher ? ` · ${c.publisher.name}` : ""}
      </p>
      <h1 className="mt-2 text-[26px] font-extrabold leading-[1.2] tracking-tight text-fg">{c.title}</h1>
      <div className="mt-3 flex flex-wrap gap-2">
        <When label="Event" iso={c.event_at} />
        <When label="Deadline" iso={c.deadline_at} />
      </div>
      <RichText doc={c.body_json} fallback={c.body} className="mt-4 text-[16px] leading-[1.65] text-fg/90" />
      {previewsOf(c).length > 1 && (
        <div className="mt-4 space-y-2">
          {previewsOf(c).slice(1).map((p) => (
            <LinkPreviewCard key={p.url} p={p} />
          ))}
        </div>
      )}
      {images.length > 0 && (
        <div className="mt-4 grid grid-cols-2 gap-2">
          {images.map((m) => (
            <img key={m.id} src={m.url ?? ""} alt="" className="aspect-square w-full rounded-2xl object-cover" />
          ))}
        </div>
      )}
      {docs.map((m) =>
        m.url && isPdfUrl(m.url) ? (
          <div key={m.id} className="mt-3">
            <PdfAttachment url={m.url} title={c.title} coverUrl={m.thumbnail} />
          </div>
        ) : (
          <a key={m.id} href={m.url ?? "#"} target="_blank" rel="noopener noreferrer" className="mt-3 flex h-12 items-center gap-3 rounded-2xl bg-surface-interactive px-4 text-body font-semibold text-fg">
            <Icon name="copy" filled className="size-5 text-muted" />
            Attached document
          </a>
        ),
      )}
    </article>
  );
}

function ReaderBody({ post: raw, focus, patch, onRemove }: { post: Post; focus?: number; patch: (id: number, p: Partial<Post>) => void; onRemove: (id: number) => void }) {
  const a = usePostActions(raw, { patch, onRemove });
  const post = a.post;
  const { status } = useAuth();
  const [commentsOpen, setCommentsOpen] = useState(focus !== undefined);
  const [optionsOpen, setOptionsOpen] = useState(false);
  const structured = structuredOf(post);
  const question = structured?.kind === "question" ? structured : null;
  const isQuestion = !!question;
  // Course staff may resolve and accept too. The asker already can, so only others need the lookup.
  const { data: powers } = useCached<{ coordinate: boolean }>(
    status === "authed" && isQuestion && !a.isOwn ? `question-powers:${post.id}` : null,
    () => api.get<{ coordinate: boolean }>(`comments/powers/${post.id}`),
    { staleMs: 60_000, persist: false },
  );
  const openComments = useCallback(() => {
    if (!post.allow_comments) return a.flash(isQuestion ? "Answers are turned off for this question" : "Comments are turned off for this post");
    if (!a.requireAuth()) return;
    setCommentsOpen(true);
  }, [post.allow_comments, a, isQuestion]);

  // Same mirroring as HomePost: resolved and accepted state live in the post's content.
  const patchContent = (change: (next: Record<string, unknown>) => void) => {
    const next = { ...((post.content && typeof post.content === "object" ? post.content : {}) as Record<string, unknown>) };
    change(next);
    a.patch(post.id, { content: next });
  };
  const questionCtx = question
    ? {
        resolved: !!question.resolved_at,
        canResolve: a.isOwn || powers?.coordinate === true,
        onResolved: (resolved: boolean) =>
          patchContent((next) => {
            if (resolved) {
              next.resolved_at = new Date().toISOString();
              return;
            }
            delete next.resolved_at;
            delete next.resolved_by;
            delete next.accepted_comment_id;
          }),
        onAccepted: (commentId: number | null) =>
          patchContent((next) => {
            if (commentId === null) {
              delete next.accepted_comment_id;
              return;
            }
            next.accepted_comment_id = commentId;
            next.resolved_at = next.resolved_at ?? new Date().toISOString();
          }),
      }
    : undefined;

  return (
    <>
      <PostHeader post={post} isOwn={a.isOwn} following={a.following} onFollow={a.follow} onMore={() => setOptionsOpen(true)} />
      <div className="mt-4">
        <Detail post={post} onLike={() => void a.like(true)} />
      </div>
      <PostActions post={post} onLike={() => void a.like(!post.is_liked)} onComment={openComments} onShare={a.share} onBookmark={() => void a.bookmark()} />
      {post.allow_comments && post.comments_count > 0 && (
        <button type="button" onClick={openComments} className="mt-1 text-secondary text-muted">
          View all {post.comments_count} {isQuestion ? "answers" : "comments"}
        </button>
      )}
      {a.toast && (
        <div role="status" className="pointer-events-none fixed inset-x-0 z-50 flex justify-center" style={{ bottom: "calc(var(--nav-h) + env(safe-area-inset-bottom) + 16px)" }}>
          <span className="rounded-pill bg-black/80 px-3.5 py-2 text-xs font-semibold text-white">{a.toast}</span>
        </div>
      )}
      {commentsOpen && (
        <CommentsSheet postId={post.id} focusId={focus} initialCount={post.comments_count} onCountChange={(n) => a.patch(post.id, { comments_count: n })} onClose={() => setCommentsOpen(false)} question={questionCtx} />
      )}
      {optionsOpen && (
        <OptionsSheet
          post={post}
          isOwn={a.isOwn}
          following={a.following}
          onClose={() => setOptionsOpen(false)}
          onFollow={a.follow}
          onNotInterested={() => {
            setOptionsOpen(false);
            a.notInterested();
          }}
          onDelete={a.deletePost}
        />
      )}
    </>
  );
}

export function ContentReader({ id, initial }: { id: string; initial?: Post | null }) {
  const router = useRouter();
  const sp = useSearchParams();
  const cParam = Number(sp.get("comment"));
  const focus = Number.isInteger(cParam) && cParam > 0 ? cParam : undefined;
  const { status } = useAuth();
  const authed = status === "authed";
  const n = Number(id);
  const valid = Number.isInteger(n) && n > 0;
  const [local, setLocal] = useState<Partial<Post>>({});
  const fetcher = useCallback(() => postDetailApi.get(n), [n]);
  const { data: cached, error, mutate } = useCached<Post>(authed && valid ? `post:${n}` : null, fetcher, { staleMs: 30_000, persist: false });

  // Signed in: posts-show (viewer flags) once it arrives; the public copy paints instantly meanwhile.
  const post: Post | undefined = cached ?? (initial ? { ...initial, ...local } : undefined);
  const patch = useCallback(
    (_id: number, p: Partial<Post>) => {
      if (authed && cached) mutate((old) => ({ ...old, ...p }));
      else setLocal((o) => ({ ...o, ...p }));
    },
    [authed, cached, mutate],
  );
  const gone = useCallback(() => router.replace("/"), [router]);

  const toListing = !!post && (post.type === "listing" || !!post.listing);
  useEffect(() => {
    if (toListing) router.replace(`/l/${id}`);
  }, [toListing, router, id]);

  let msg: string | null = null;
  if (!valid) msg = "This post is not available.";
  else if (!post) {
    if (authed && error) msg = String(error).includes("404") ? "This post is not available." : "Could not load this post.";
    else if (!authed && initial === null) msg = "This post is not available.";
    else if (!authed && initial === undefined) msg = "Could not load this post.";
  }

  return (
    <div
      className="mx-auto w-full max-w-[680px] px-4 md:px-0"
      style={{ paddingTop: "env(safe-area-inset-top)", paddingBottom: "calc(var(--nav-h) + env(safe-area-inset-bottom) + 48px)" }}
    >
      <div className="flex h-12 items-center">
        <button
          type="button"
          aria-label="Back"
          onClick={() => (window.history.length > 1 ? router.back() : router.replace("/"))}
          className="-ml-2 grid size-11 place-items-center rounded-full text-fg"
        >
          <Icon name="back" className="size-5" />
        </button>
      </div>
      {msg ? (
        <p className="py-20 text-center text-[17px] font-bold text-fg">{msg}</p>
      ) : post && !toListing ? (
        <ReaderBody key={`${post.id}:${focus ?? ""}`} post={post} focus={focus} patch={patch} onRemove={gone} />
      ) : (
        <div className="sk-block h-64 rounded-image" />
      )}
    </div>
  );
}

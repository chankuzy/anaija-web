"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { OfficialMark } from "@/components/community/kit";
import { Avatar } from "@/components/ui/avatar";
import { buttonClass } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { Sk } from "@/components/ui/skeleton";
import { api } from "@/lib/api/client";
import type { DiscoveredCommunity, DiscoveredPerson } from "@/lib/api/discoveries";
import type { MatchReason, Opportunity } from "@/lib/api/opportunities";
import { useAuth } from "@/lib/auth/auth-context";
import { openAuth } from "@/lib/auth/auth-modal";
import { useDiscoveries } from "@/lib/discoveries/use-discoveries";

const act = (id: number, action: string) => api.post<{ ok: boolean }>(`users/opportunity-action/${id}`, { action });
const stag = (i: number) => ({ "--i": Math.min(i, 8) }) as React.CSSProperties;

// Only http(s) links are ever rendered as links: provenance data is not trusted to be a safe URL.
function safeUrl(u: string | null | undefined): string | null {
  if (!u) return null;
  try {
    const p = new URL(u);
    return p.protocol === "http:" || p.protocol === "https:" ? p.toString() : null;
  } catch {
    return null;
  }
}

const kindLabel = (k: string) => k.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());

function closes(o: Opportunity): string | null {
  if (o.is_rolling) return "Rolling applications";
  if (!o.expires_at) return "No deadline listed";
  const d = new Date(o.expires_at);
  if (Number.isNaN(d.getTime())) return null;
  return `Closes ${d.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })}`;
}

const KICKER = "t-cap uppercase tracking-[0.08em] text-muted";

function Reasons({ reasons }: { reasons: MatchReason[] }) {
  if (!reasons.length) return null;
  return (
    <ul className="mt-3 flex flex-wrap gap-1.5">
      {reasons.map((r) => (
        <li key={r.code} className="rounded-full bg-brand/12 px-3 py-1 text-supporting font-medium text-brand-ink">
          {r.label}
        </li>
      ))}
    </ul>
  );
}

function DismissBtn({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      aria-label="Not interested"
      onClick={onClick}
      className="press -mr-1 -mt-1 grid size-9 shrink-0 place-items-center rounded-full text-muted transition-colors hover:bg-fg/8 hover:text-fg"
    >
      <Icon name="close" className="size-4" />
    </button>
  );
}

function OpportunityCard({
  o, onSave, onDismiss, i,
}: { o: Opportunity; onSave: (o: Opportunity) => void; onDismiss: (o: Opportunity) => void; i: number }) {
  const [open, setOpen] = useState(false);
  const [contact, setContact] = useState(false);
  const verified = o.verification === "verified";
  const apply = safeUrl(o.apply_url);
  const source = safeUrl(o.source_url);
  const deadline = closes(o);
  const where = [o.location_mode ? kindLabel(o.location_mode) : null, o.location_text].filter(Boolean).join(" · ");

  return (
    <article className="ios-card rise p-[18px]" style={stag(i)}>
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <p className={KICKER}>{kindLabel(o.kind)}</p>
          <h3 className="t-head mt-1 !text-[18px] leading-snug text-fg">{o.title}</h3>
          {o.provider_name && <p className="t-sub mt-0.5 text-muted">{o.provider_name}</p>}
        </div>
        <DismissBtn onClick={() => onDismiss(o)} />
      </div>

      <p className={`t-body mt-2.5 leading-[1.5] text-fg/90 ${open ? "" : "line-clamp-3"}`}>{o.summary}</p>
      {open && o.requirements && (
        <div className="mt-3">
          <p className={KICKER}>Requirements</p>
          <p className="t-body mt-1 whitespace-pre-line leading-[1.5] text-fg/90">{o.requirements}</p>
        </div>
      )}
      <button type="button" onClick={() => setOpen((v) => !v)} className="press t-sub mt-1.5 font-medium text-brand-ink">
        {open ? "Show less" : "Show more"}
      </button>

      <Reasons reasons={o.reasons} />

      <div className="t-sub mt-3.5 space-y-1 text-muted">
        <p className="flex items-center gap-1.5">
          {verified && <Icon name="verifiedCheck" filled className="size-4 text-brand-ink" />}
          <span className={verified ? "font-semibold text-fg" : ""}>{o.verification_label}</span>
        </p>
        <p>
          Source: {o.provenance}
          {source && (
            <>
              {" · "}
              <a href={source} target="_blank" rel="noopener noreferrer" className="font-medium text-brand-ink">
                View source
              </a>
            </>
          )}
        </p>
        {(deadline || where) && <p>{[deadline, where].filter(Boolean).join(" · ")}</p>}
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        {o.apply_method === "external_link" && apply && (
          <a
            href={apply}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => void act(o.id, "apply_click").catch(() => {})}
            className={buttonClass("primary", "h-10 px-5 text-[15px]")}
          >
            Apply
          </a>
        )}
        {o.apply_method === "contact" && o.apply_url && (
          <button
            type="button"
            onClick={() => {
              setContact(true);
              void act(o.id, "apply_click").catch(() => {});
            }}
            className={buttonClass("primary", "h-10 px-5 text-[15px]")}
          >
            How to apply
          </button>
        )}
        <button
          type="button"
          onClick={() => onSave(o)}
          aria-pressed={o.saved}
          className={buttonClass(o.saved ? "tinted" : "outline", "h-10 px-4 text-[15px]")}
        >
          <Icon name="bookmark" filled={o.saved} className="size-4" />
          {o.saved ? "Saved" : "Save"}
        </button>
      </div>
      {contact && o.apply_url && <p className="selectable t-body mt-3 break-words font-medium text-fg">{o.apply_url}</p>}
    </article>
  );
}

function PersonCard({ p, onDismiss, i }: { p: DiscoveredPerson; onDismiss: () => void; i: number }) {
  const inner = (
    <>
      <Avatar url={p.avatar} name={p.name ?? p.username ?? undefined} size={46} />
      <span className="min-w-0 flex-1">
        <span className="t-head block truncate text-fg">{p.name ?? p.username ?? "Anaija member"}</span>
        {p.username && <span className="t-sub block truncate text-muted">@{p.username}</span>}
      </span>
    </>
  );
  return (
    <article className="ios-card rise p-[18px]" style={stag(i)}>
      <p className={KICKER}>Person</p>
      <div className="mt-2 flex items-center gap-3">
        {p.username ? (
          <Link href={`/u/${p.username}`} className="press flex min-w-0 flex-1 items-center gap-3">
            {inner}
          </Link>
        ) : (
          <div className="flex min-w-0 flex-1 items-center gap-3">{inner}</div>
        )}
        <DismissBtn onClick={onDismiss} />
      </div>
      <Reasons reasons={p.reasons} />
      <p className="t-sub mt-2.5 text-muted">Based on what you both said on your profiles.</p>
    </article>
  );
}

function CommunityCard({ c, i }: { c: DiscoveredCommunity; i: number }) {
  const body = (
    <>
      <span className="flex min-w-0 items-center gap-1.5">
        <span className="t-head truncate text-fg">{c.name}</span>
        {c.academic_origin && <OfficialMark />}
      </span>
      {typeof c.members_count === "number" && <span className="t-sub mt-0.5 block text-muted">{c.members_count} members</span>}
    </>
  );
  return (
    <article className="ios-card rise p-[18px]" style={stag(i)}>
      <p className={KICKER}>Community</p>
      <div className="mt-2">
        {c.slug ? (
          <Link href={`/c/${c.slug}`} className="press block">
            {body}
          </Link>
        ) : (
          body
        )}
      </div>
      <Reasons reasons={c.reasons} />
    </article>
  );
}

function Empty({ title, body, cta }: { title: string; body: string; cta?: { label: string; href?: string; onClick?: () => void } }) {
  const cls = buttonClass("primary", "mt-6 h-11 px-6 text-[15px]");
  return (
    <div className="rise grid place-items-center px-6 py-20 text-center">
      <div className="max-w-[360px]">
        <span className="mx-auto mb-4 grid size-14 place-items-center rounded-full bg-surface-subtle text-muted">
          <Icon name="stars" tone="none" className="size-6" />
        </span>
        <p className="t-head text-fg">{title}</p>
        <p className="t-sub mt-1 leading-[1.5] text-muted">{body}</p>
        {cta?.href && (
          <Link href={cta.href} className={cls}>
            {cta.label}
          </Link>
        )}
        {cta?.onClick && (
          <button type="button" onClick={cta.onClick} className={cls}>
            {cta.label}
          </button>
        )}
      </div>
    </div>
  );
}

// Shaped like a real card so nothing jumps when content lands.
function CardSkeleton() {
  return (
    <div className="ios-card p-[18px]">
      <Sk className="h-2.5 w-16 rounded-full" />
      <Sk className="mt-3 h-5 w-[70%] rounded-full" />
      <Sk className="mt-2 h-3.5 w-28 rounded-full" />
      <div className="mt-4 space-y-2">
        <Sk className="h-3.5 w-full rounded-full" />
        <Sk className="h-3.5 w-[92%] rounded-full" />
        <Sk className="h-3.5 w-[55%] rounded-full" />
      </div>
      <div className="mt-4 flex gap-2">
        <Sk className="h-7 w-20 rounded-full" />
        <Sk className="h-7 w-24 rounded-full" />
      </div>
      <div className="mt-4 flex gap-2">
        <Sk className="h-10 w-24 rounded-full" />
        <Sk className="h-10 w-20 rounded-full" />
      </div>
    </div>
  );
}

export function DiscoveriesView() {
  const { status: auth } = useAuth();
  const authed = auth === "authed";
  const d = useDiscoveries(authed);
  const [hiddenPeople, setHiddenPeople] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (auth === "guest") openAuth();
  }, [auth]);

  const sentinel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = sentinel.current;
    if (!el || !d.hasMore) return;
    const io = new IntersectionObserver((es) => es[0]?.isIntersecting && d.loadMore(), { rootMargin: "700px 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, [d.items.length, d.hasMore, d.loadMore]);

  const items = d.items.filter((i) => !hiddenPeople.has(i.id));

  function save(o: Opportunity) {
    const next = !o.saved;
    d.patchOpportunity(o.id, { saved: next });
    act(o.id, next ? "save" : "unsave").catch(() => d.patchOpportunity(o.id, { saved: o.saved }));
  }
  function dismiss(itemId: string, o: Opportunity) {
    d.remove(itemId);
    act(o.id, "dismiss").catch(() => d.reload());
  }

  let body: React.ReactNode;
  if (!authed || (d.loading && items.length === 0)) {
    body = (
      <div role="status" aria-busy="true" aria-label="Loading discoveries" className="space-y-3">
        {[0, 1, 2].map((i) => (
          <CardSkeleton key={i} />
        ))}
      </div>
    );
  } else if (d.error && items.length === 0) {
    body = <Empty title="Couldn't load Discoveries" body={d.error} cta={{ label: "Try again", onClick: d.reload }} />;
  } else if (items.length === 0) {
    if (d.status === "personalization_off") {
      body = <Empty title="Personalization is off" body="Discoveries are matched from what you declare on your profile. Turn personalization on to see them." cta={{ label: "Open setup", href: "/setup?personalize=1" }} />;
    } else if (d.status === "no_declared_data") {
      body = <Empty title="Tell us what you're into" body="Add your interests, skills and goals and we'll match opportunities, people and communities to them. Nothing is guessed from what you watch." cta={{ label: "Personalize", href: "/setup?personalize=1" }} />;
    } else {
      body = <Empty title="Nothing matches yet" body="New opportunities appear here as they're published and verified. We don't fill the gap with anything that isn't real." cta={{ label: "Refresh", onClick: d.reload }} />;
    }
  } else {
    body = (
      <>
        <div className="space-y-3">
          {items.map((i, n) =>
            i.type === "opportunity" ? (
              <OpportunityCard key={i.id} i={n} o={i.data} onSave={save} onDismiss={(o) => dismiss(i.id, o)} />
            ) : i.type === "person" ? (
              <PersonCard key={i.id} i={n} p={i.data} onDismiss={() => setHiddenPeople((s) => new Set(s).add(i.id))} />
            ) : (
              <CommunityCard key={i.id} i={n} c={i.data} />
            ),
          )}
        </div>
        <div ref={sentinel} className="h-px" />
        {d.loadingMore && <div className="mt-3"><CardSkeleton /></div>}
        {!d.hasMore && !d.loading && <p className="t-sub px-6 pb-4 pt-7 text-center text-muted">That&apos;s everything that matches right now.</p>}
      </>
    );
  }

  return (
    <div className="mx-auto w-full max-w-[640px] px-4 pb-8 pt-4 md:pt-8">
      <header className="mb-5 flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <h1 className="t-hero text-fg">Discoveries</h1>
          <p className="t-body mt-1.5 leading-[1.4] text-muted">Matched only from what you&apos;ve declared. Nothing is inferred from your activity.</p>
        </div>
        <button
          type="button"
          onClick={d.reload}
          aria-label="Refresh"
          className="press mt-1 grid size-11 shrink-0 place-items-center rounded-full bg-surface-subtle text-fg transition-colors hover:bg-surface-interactive"
        >
          <Icon name="refresh" className={`size-[18px] ${d.loading && items.length > 0 ? "animate-spin" : ""}`} />
        </button>
      </header>
      {body}
    </div>
  );
}

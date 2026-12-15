/* eslint-disable @next/next/no-img-element */
"use client";

import { useState } from "react";
import { AppLogo } from "@/components/ui/app-logo";
import { inviteApi, type Inviter } from "@/lib/api/invite-preview";
import { useCached } from "@/lib/cache/swr";
import { INVITE, inviteImagePath, inviteTitle } from "@/lib/share/invite";

// What a friend will receive in WhatsApp: the real link-card image (/og/r/CODE) plus the exact message text.
function CardImage({ src }: { src: string }) {
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  return (
    <div className="relative aspect-[1200/630] w-full overflow-hidden bg-surface-interactive">
      {!loaded && !failed && <div className="absolute inset-0 animate-pulse bg-surface-interactive" />}
      {failed ? (
        <div className="absolute inset-0 grid place-items-center bg-gradient-to-br from-[#17152A] via-[#2B2370] to-[#4B3CC4]">
          <AppLogo size={54} showWordmark={false} />
        </div>
      ) : (
        <img
          src={src}
          alt="Your Anaija invitation"
          width={1200}
          height={630}
          decoding="async"
          onLoad={() => setLoaded(true)}
          onError={() => setFailed(true)}
          className={`size-full object-cover transition-opacity duration-300 ${loaded ? "opacity-100" : "opacity-0"}`}
        />
      )}
    </div>
  );
}

export function InvitePreview({ code, link }: { code: string; link: string }) {
  const p = useCached<Inviter>(`invite:preview:${code}`, () => inviteApi.preview(code), { staleMs: 60_000 });
  const ready = !!p.data || !!p.error;
  const who = p.data ? (p.data.name ?? p.data.username) : null;
  const host = link.replace(/^https?:\/\//, "").split("/")[0];

  return (
    <div className="rounded-[26px] bg-surface-subtle p-3">
      <p className="px-2 pb-2 pt-1 text-[12px] font-semibold uppercase tracking-wide text-muted">Preview · WhatsApp</p>
      <div className="max-w-[420px] overflow-hidden rounded-[18px] rounded-tl-[6px] bg-card-elevated shadow-sm">
        <div className="p-1">
          <div className="overflow-hidden rounded-[14px]">
            {ready ? <CardImage key={inviteImagePath(code, p.data?.avatar ?? null)} src={inviteImagePath(code, p.data?.avatar ?? null)} /> : <div className="aspect-[1200/630] w-full animate-pulse bg-surface-interactive" />}
            <div className="bg-surface-subtle px-3 py-2.5">
              {ready ? (
                <p className="text-[14px] font-bold leading-snug text-fg">{who ? inviteTitle(who) : INVITE.fallbackTitle}</p>
              ) : (
                <div className="h-4 w-3/4 animate-pulse rounded bg-surface-interactive" />
              )}
              <p className="mt-0.5 text-[13px] leading-snug text-muted">{INVITE.description}</p>
              <p className="mt-1 text-[12px] text-muted">{host}</p>
            </div>
          </div>
        </div>
        <div className="px-3.5 pb-3 pt-1.5">
          <p className="whitespace-pre-line text-[14px] leading-[1.45] text-fg">{INVITE.lead}</p>
          <p className="mt-2 break-all text-[14px] text-[#299DCE]">{link}</p>
        </div>
      </div>
    </div>
  );
}

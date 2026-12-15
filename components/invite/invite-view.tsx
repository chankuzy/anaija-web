"use client";

import { Avatar } from "@/components/ui/avatar";
import { SettingsGroupsSkeleton } from "@/components/ui/skeleton";
import { Footnote, Group, SectionLabel, SettingsPage, useRequireAuth, useToast } from "@/components/settings/settings-kit";
import { ShishiAmount } from "@/components/shishi/shishi-amount";
import { InviteCodeField } from "@/components/invite/invite-code-field";
import { InvitePreview } from "@/components/invite/invite-preview";
import { walletApi, type InviteSummary } from "@/lib/api/wallet";
import { useCached } from "@/lib/cache/swr";
import { copyText } from "@/lib/share/external";
import { inviteWhatsappUrl } from "@/lib/share/invite";

const STAGE: Record<string, string> = { registered: "Joined", activated: "Set up", retained: "Stayed active" };

export function InviteView() {
  const ready = useRequireAuth();
  const { toast, show } = useToast();
  const d = useCached<InviteSummary>(ready ? "wallet:invite" : null, () => walletApi.invite(), { staleMs: 15_000 });

  // Opens WhatsApp with the exact message shown in the preview. Must run inside the click handler.
  function whatsapp(link: string) {
    window.open(inviteWhatsappUrl(link), "_blank", "noopener,noreferrer");
  }
  async function copy(link: string) {
    show((await copyText(link)) ? "Link copied" : "Couldn't copy");
  }
  async function more(link: string) {
    try {
      await navigator.share({ title: "Join me on Anaija", text: "Hustle. Flex. Earn. Join me on Anaija.", url: link });
    } catch {
      /* cancelled */
    }
  }

  return (
    <SettingsPage title="Invite friends" backHref="/wallet">
      {!d.data ? (
        d.error ? <p className="py-16 text-center text-body text-muted">{d.error}</p> : <SettingsGroupsSkeleton groups={2} rows={3} />
      ) : (
        (() => {
          const s = d.data;
          const base = (process.env.NEXT_PUBLIC_SITE_URL || window.location.origin).replace(/\/$/, "");
          const link = `${base}/r/${s.code}`;
          const canShare = typeof navigator !== "undefined" && typeof navigator.share === "function";
          return (
            <>
              <div className="px-1 pb-4">
                <h2 className="text-[26px] font-extrabold leading-[1.1] tracking-tight text-fg">Introduce a friend to Anaija.</h2>
                <p className="mt-1.5 text-body text-muted">This is exactly what they&apos;ll get on WhatsApp, with your photo and name on it.</p>
              </div>

              <InvitePreview code={s.code} link={link} />

              <div className="mt-4 flex flex-col gap-2.5">
                <button type="button" onClick={() => whatsapp(link)} className="press h-12 w-full rounded-full bg-[#6652D8] text-[16px] font-extrabold text-white">
                  Share on WhatsApp
                </button>
                <div className="flex gap-2.5">
                  <button type="button" onClick={() => void copy(link)} className="press h-11 flex-1 rounded-full bg-surface-interactive text-[15px] font-bold text-fg">
                    Copy link
                  </button>
                  {canShare && (
                    <button type="button" onClick={() => void more(link)} className="press h-11 flex-1 rounded-full bg-surface-interactive text-[15px] font-bold text-fg">
                      More options
                    </button>
                  )}
                </div>
              </div>
              <Footnote>
                Your code: <span className="font-extrabold tracking-[0.12em]">{s.code}</span>. Rewards come from friends who join, set up their profile and stay active, never from shares or signups alone. {s.economy_enabled ? "" : "Referral rewards aren't live yet."}
              </Footnote>

              <div className="h-6" />
              <SectionLabel>Your invites</SectionLabel>
              <div className="grid grid-cols-3 gap-2.5">
                {[["Joined", s.registered], ["Set up", s.activated], ["Stayed active", s.retained]].map(([l, v]) => (
                  <div key={l as string} className="ios-card px-3 py-3.5 text-center">
                    <p className="text-[24px] font-extrabold tabular-nums leading-none text-fg">{v as number}</p>
                    <p className="mt-1.5 text-[12px] font-semibold text-muted">{l as string}</p>
                  </div>
                ))}
              </div>
              <Footnote>{s.opens.toLocaleString("en-NG")} {s.opens === 1 ? "person has" : "people have"} opened your link.</Footnote>

              {s.can_claim && (
                <>
                  <div className="h-6" />
                  <SectionLabel>Did a friend invite you?</SectionLabel>
                  <div className="ios-card p-4">
                    <InviteCodeField />
                  </div>
                  <Footnote>Enter their code within your first few days. You can only add one.</Footnote>
                </>
              )}

              {(s.approved > 0 || s.pending > 0) && (
                <>
                  <div className="h-6" />
                  <SectionLabel>Referral rewards</SectionLabel>
                  <Group>
                    <div className="flex items-center justify-between px-4 py-3.5"><span className="text-[15px] text-fg">Approved</span><ShishiAmount value={s.approved} size="sm" /></div>
                    <div className="flex items-center justify-between px-4 py-3.5"><span className="text-[15px] text-fg">Pending review</span><ShishiAmount value={s.pending} size="sm" /></div>
                  </Group>
                </>
              )}

              {(s.milestones?.items ?? []).length > 0 && (
                <>
                  <div className="h-6" />
                  <SectionLabel>Milestones</SectionLabel>
                  <Group>
                    {s.milestones.items.map((m) => (
                      <div key={m.threshold} className="flex items-center gap-3 px-4 py-3.5">
                        <span className={`grid size-8 shrink-0 place-items-center rounded-full text-[12px] font-extrabold tabular-nums ${m.reached ? "bg-[#6652D8] text-white" : "bg-fg/[0.07] text-muted"}`}>
                          {m.reached ? "✓" : m.threshold}
                        </span>
                        <span className="min-w-0 flex-1 text-[15px] text-fg">{m.threshold} friends who stay active</span>
                        {m.amount !== null ? (
                          <ShishiAmount value={m.amount} size="sm" />
                        ) : (
                          <span className="shrink-0 rounded-full bg-surface-interactive px-2.5 py-1 text-[11px] font-bold text-muted">Not live yet</span>
                        )}
                      </div>
                    ))}
                  </Group>
                  <Footnote>{s.milestones.retained} of your invited friends have stayed active so far. Each milestone is a one-time bonus.</Footnote>
                </>
              )}

              <div className="h-6" />
              <SectionLabel>People you invited</SectionLabel>
              <Group>
                {s.invitees.length === 0 ? (
                  <p className="px-4 py-5 text-body text-muted">No one yet. Share your link to get started.</p>
                ) : (
                  s.invitees.map((i, n) => (
                    <div key={`${i.username}-${n}`} className="flex items-center gap-3 px-4 py-3">
                      <Avatar url={i.avatar} name={i.name ?? i.username} size={36} />
                      <p className="min-w-0 flex-1 truncate text-[15px] font-semibold text-fg">{i.name ?? i.username ?? "New member"}</p>
                      <span className="shrink-0 rounded-full bg-surface-interactive px-2.5 py-1 text-[11px] font-bold text-muted">{STAGE[i.stage] ?? i.stage}</span>
                    </div>
                  ))
                )}
              </Group>
            </>
          );
        })()
      )}
      {toast}
    </SettingsPage>
  );
}

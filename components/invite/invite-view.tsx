"use client";

import { Avatar } from "@/components/ui/avatar";
import { Icon } from "@/components/ui/icon";
import { SettingsGroupsSkeleton } from "@/components/ui/skeleton";
import { Footnote, Group, SectionLabel, SettingsPage, useRequireAuth, useToast } from "@/components/settings/settings-kit";
import { ShishiAmount } from "@/components/shishi/shishi-amount";
import { InviteCodeField } from "@/components/invite/invite-code-field";
import { walletApi, type InviteSummary } from "@/lib/api/wallet";
import { useCached } from "@/lib/cache/swr";

const STAGE: Record<string, string> = { registered: "Joined", activated: "Set up", retained: "Stayed active" };

export function InviteView() {
  const ready = useRequireAuth();
  const { toast, show } = useToast();
  const d = useCached<InviteSummary>(ready ? "wallet:invite" : null, () => walletApi.invite(), { staleMs: 15_000 });

  async function share(link: string) {
    try {
      if (navigator.share) await navigator.share({ title: "Join me on Anaija", text: "Hustle. Flex. Earn. Join me on Anaija.", url: link });
      else {
        await navigator.clipboard.writeText(link);
        show("Link copied");
      }
    } catch {
      /* cancelled */
    }
  }
  async function copy(link: string) {
    try {
      await navigator.clipboard.writeText(link);
      show("Link copied");
    } catch {
      show("Couldn't copy");
    }
  }

  return (
    <SettingsPage title="Invite friends" backHref="/wallet">
      {!d.data ? (
        d.error ? <p className="py-16 text-center text-body text-muted">{d.error}</p> : <SettingsGroupsSkeleton groups={2} rows={3} />
      ) : (
        (() => {
          const s = d.data;
          const link = `${window.location.origin}/r/${s.code}`;
          return (
            <>
              <div className="shishi-surface rounded-[26px] p-5">
                <p className="text-secondary font-semibold opacity-80">Your invite link</p>
                <p className="mt-1 break-all text-[17px] font-extrabold tracking-tight">{link.replace(/^https?:\/\//, "")}</p>
                <p className="mt-1 text-secondary opacity-80">Code: <span className="font-extrabold tracking-[0.12em]">{s.code}</span></p>
                <div className="mt-4 flex gap-2">
                  <button type="button" onClick={() => void share(link)} className="press h-11 flex-1 rounded-full bg-white text-[15px] font-extrabold text-[#17152A]">
                    Share link
                  </button>
                  <button type="button" onClick={() => void copy(link)} aria-label="Copy link" className="press grid size-11 place-items-center rounded-full bg-white/20 text-white">
                    <Icon name="copy" tone="none" className="size-5" />
                  </button>
                </div>
              </div>
              <Footnote>
                Rewards come from friends who join, set up their profile and stay active, never from shares or signups alone. {s.economy_enabled ? "" : "Referral rewards aren't live yet."}
              </Footnote>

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

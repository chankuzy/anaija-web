import type { Metadata } from "next";
import { InviteLanding } from "@/components/invite/invite-landing";
import { cleanCode, getInviter } from "@/lib/server/invite";
import { INVITE, inviteImagePath, inviteTitle } from "@/lib/share/invite";
import { abs, card } from "@/lib/share/meta";

const noIndex = { robots: { index: false, follow: false } } as const;

// Each inviter gets their own link card: their name in the title and a personal image (see /og/r/[code]).
export async function generateMetadata({ params }: { params: Promise<{ code: string }> }): Promise<Metadata> {
  const { code } = await params;
  const c = cleanCode(code);
  if (!c) {
    return { ...card({ title: INVITE.fallbackTitle, description: INVITE.description, url: abs("/"), image: abs("/brand/app_icon.png") }), ...noIndex };
  }
  const inviter = await getInviter(c);
  const who = inviter ? (inviter.name ?? inviter.username) : null;
  return {
    ...card({
      title: who ? inviteTitle(who) : INVITE.fallbackTitle,
      description: INVITE.description,
      url: abs(`/r/${c}`),
      image: abs(inviteImagePath(c, inviter?.avatar ?? null)),
      wide: true,
    }),
    ...noIndex,
  };
}

export default function InviteLandingPage() {
  return <InviteLanding />;
}

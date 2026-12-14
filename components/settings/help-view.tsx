"use client";

import { useState } from "react";
import { Icon } from "@/components/ui/icon";
import { WelcomeTour } from "@/components/onboarding/welcome-tour";
import { Group, SectionLabel, SettingsPage, Tile } from "./settings-kit";

const SECTIONS: { title: string; items: [string, string][] }[] = [
  {
    title: "Getting started",
    items: [
      ["How do I sign in?", "Anaija uses Google sign-in. Tap Continue with Google and pick your account. There is no password to remember."],
      ["How do I change my name, bio or photo?", "Open your profile and tap Edit Profile. You can update your name, username, tagline, bio, location, links, avatar and cover there."],
    ],
  },
  {
    title: "Shishi",
    items: [
      ["What is Shishi?", "Shishi is Anaija's reward currency. You earn it for real contribution and spend it on eligible boosts and products. It is not cash."],
      ["How do I earn Shishi?", "By contributing, such as publishing something real or joining a conversation. Likes, views and opening the app don't earn Shishi."],
      ["What does Pending mean?", "A reward can be held for a check before it is approved. Pending Shishi moves to Available once it is approved."],
      ["How does the weekly leaderboard work?", "It ranks the Shishi you earned this week, not your balance. Spending Shishi never lowers your score."],
      ["Can I withdraw or send Shishi?", "No. Shishi can't be withdrawn or sent to other people."],
    ],
  },
  {
    title: "Posting",
    items: [
      ["Can I pin a post to my profile?", "Yes. Long-press one of your posts on your profile to pin or unpin it. A pinned post shows first on your Posts tab."],
      ["Why is my post still processing?", "Photos and videos are optimised before they appear in the feed. This normally takes a short while. If a post never shows up, send us a report from Settings."],
    ],
  },
  {
    title: "Marketplace",
    items: [
      ["How do I sell something?", "Tap Create, add photos, then switch the post to a listing and fill in the price and details. Buyers contact you through chat."],
      ["Meeting a buyer or seller safely", "Meet in busy, well-lit campus spots and in daylight where you can. Check the item before you pay, avoid paying in advance for something you have not seen, and tell a friend where you are going."],
      ["Marking an item sold or reserved", "Open your listing and use its options to mark it Reserved or Sold, so buyers know where it stands."],
    ],
  },
  {
    title: "Account and safety",
    items: [
      ["How do I block someone?", "Open their profile, tap the menu at the top right, then choose Block. You will stop following each other and their messages are hidden from your inbox."],
      ["How do I control notifications?", "Go to Settings, then Notification preferences. You can turn categories on or off and set quiet hours."],
      ["Someone is bothering me", "Block them first. Then send us a report from Settings with their username and what happened so we can look into it."],
    ],
  },
];

function Faq({ q, a }: { q: string; a: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div>
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center gap-2 px-4 py-4 text-left transition-colors hover:bg-fg/5"
      >
        <span className="flex-1 text-[16px] font-normal tracking-[-0.011em] text-fg">{q}</span>
        <Icon name="chevronRight" className={`size-5 shrink-0 text-muted transition-transform duration-300 [transition-timing-function:cubic-bezier(0.32,0.72,0,1)] ${open ? "rotate-90" : ""}`} />
      </button>
      {open && <p className="rise px-4 pb-4 pr-10 text-[15px] leading-[1.45] text-muted">{a}</p>}
    </div>
  );
}

export function HelpView() {
  return (
    <SettingsPage title="Help Center" backHref="/settings">
      <div className="mb-6">
        <SectionLabel>Explore Anaija</SectionLabel>
        <Group>
          <Tile icon="stars" label="Replay the welcome tour" onClick={() => window.dispatchEvent(new Event("anaija:welcome"))} />
          <Tile icon="gift" label="Your Shishi wallet" href="/wallet" />
        </Group>
      </div>
      {SECTIONS.map((sec) => (
        <div key={sec.title} className="mb-6">
          <SectionLabel>{sec.title}</SectionLabel>
          <Group>
            {sec.items.map(([q, a]) => (
              <Faq key={q} q={q} a={a} />
            ))}
          </Group>
        </div>
      ))}
      <WelcomeTour />
    </SettingsPage>
  );
}

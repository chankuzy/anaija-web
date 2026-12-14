"use client";

import { FeatureIntro, type IntroSlide } from "@/components/onboarding/feature-intro";

export function ShishiIntro({ open, onClose, live }: { open: boolean; onClose: () => void; live: boolean }) {
  const slides: IntroSlide[] = [
    {
      kicker: "Meet Shishi",
      title: "Anaija's reward currency",
      body: `You earn Shishi for real contribution on Anaija, and spend it on eligible boosts and products.${live ? "" : " Rewards aren't live yet. You'll be told the moment they are."}`,
    },
    {
      kicker: "Earn",
      title: "Contribute, don't just scroll",
      body: "Publish something real, or leave a thoughtful comment on someone else's post. You can earn once a day. Likes, views and opening the app don't count.",
    },
    {
      kicker: "Rank",
      title: "Weekly top contributors",
      body: "The leaderboard ranks the Shishi you earned this week, not your balance. Spending it never lowers your score.",
    },
    {
      kicker: "Spend",
      title: "Use it where it counts",
      body: "Boost your listings and posts, or put it towards eligible Anaija Verified products as they open up. Shishi can't be withdrawn or sent to other people.",
    },
  ];
  return <FeatureIntro open={open} onClose={onClose} slides={slides} />;
}

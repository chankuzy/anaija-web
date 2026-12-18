import type { Metadata } from "next";
import { Suspense } from "react";
import { HomeSwitch } from "@/components/landing/home-switch";
import { abs, card } from "@/lib/share/meta";

const TITLE = "Anaija — Your campus. A whole world inside.";
const DESCRIPTION =
  "The social home for campus life. Class libraries, anonymous discussions, a campus marketplace, reels and everything happening around you.";
export const metadata: Metadata = {
  ...card({ title: TITLE, description: DESCRIPTION, url: abs("/"), image: abs("/brand/app_icon.png") }),
  title: { absolute: TITLE },
};

export default function HomePage() {
  return (
    <Suspense fallback={<div className="h-dvh" />}>
      <HomeSwitch />
    </Suspense>
  );
}

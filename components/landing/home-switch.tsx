"use client";
import { HomeFeed } from "@/components/home/home-feed";
import { AppLogo } from "@/components/ui/app-logo";
import { useAuth } from "@/lib/auth/auth-context";
import { AuthLanding } from "./auth-landing";

export function HomeSwitch() {
  const { status } = useAuth();
  if (status === "authed") return <HomeFeed />;
  if (status === "guest") return <AuthLanding />;
  return <div className="grid h-dvh place-items-center"><AppLogo size={56} showWordmark={false} /></div>;
}

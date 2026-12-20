"use client";
import { HomeFeed } from "@/components/home/home-feed";
import { AppLoader } from "@/components/ui/app-loader";
import { useAuth } from "@/lib/auth/auth-context";
import { AuthLanding } from "./auth-landing";

export function HomeSwitch() {
  const { status } = useAuth();
  if (status === "authed") return <HomeFeed />;
  if (status === "guest") return <AuthLanding />;
  return <AppLoader />;
}

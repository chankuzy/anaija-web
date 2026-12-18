"use client";
import { useSearchParams } from "next/navigation";
import { ProfileSetup } from "@/components/auth/profile-setup";
import { IntentOnboarding } from "@/components/onboarding/intent-onboarding";

// ?personalize=1 keeps the existing interests/skills/goals flow (reached from the "Make Anaija yours" prompt).
export function SetupRouter() {
  return useSearchParams().get("personalize") === "1" ? <ProfileSetup /> : <IntentOnboarding />;
}

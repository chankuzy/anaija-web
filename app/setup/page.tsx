import type { Metadata } from "next";
import { Suspense } from "react";
import { SetupRouter } from "@/components/auth/setup-router";

export const metadata: Metadata = { title: "Set up your profile" };

export default function SetupPage() {
  return (
    <Suspense fallback={<div className="min-h-dvh" />}>
      <SetupRouter />
    </Suspense>
  );
}

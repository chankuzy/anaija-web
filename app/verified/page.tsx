import { Suspense } from "react";
import { CatalogueView } from "@/components/verified/catalogue-view";

export default function VerifiedPage() {
  return (
    <Suspense fallback={<div className="min-h-screen" />}>
      <CatalogueView />
    </Suspense>
  );
}

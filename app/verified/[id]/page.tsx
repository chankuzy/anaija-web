import { Suspense } from "react";
import { ProductView } from "@/components/verified/product-view";

export default function VerifiedProductPage() {
  return (
    <Suspense fallback={<div className="min-h-screen" />}>
      <ProductView />
    </Suspense>
  );
}

import { Suspense } from "react";
import { OrderView } from "@/components/verified/order-view";

export default function VerifiedOrderPage() {
  return (
    <Suspense fallback={<div className="min-h-screen" />}>
      <OrderView />
    </Suspense>
  );
}

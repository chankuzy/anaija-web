import { Suspense } from "react";
import { OrdersView } from "@/components/verified/orders-view";

export default function VerifiedOrdersPage() {
  return (
    <Suspense fallback={<div className="min-h-screen" />}>
      <OrdersView />
    </Suspense>
  );
}

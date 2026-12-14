import { ShishiAmount } from "./shishi-amount";

/** Product price: Shishi-only, or naira + Shishi when a cash component applies. Amounts come from the server. */
export function ShishiPriceDisplay({ shishi, naira }: { shishi: number; naira?: number | null }) {
  return (
    <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-1">
      {naira ? <span className="text-body font-extrabold text-fg">₦{naira.toLocaleString("en-NG")}</span> : null}
      {naira ? <span className="text-muted">+</span> : null}
      <ShishiAmount value={shishi} size="md" />
    </span>
  );
}

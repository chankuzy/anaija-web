import type { WalletEntry } from "@/lib/api/wallet";
import { ShishiAmount } from "./shishi-amount";

const KIND: Record<string, string> = {
  credit: "Earned", hold: "Pending review", release: "Approved", reject: "Declined", debit: "Spent",
  reversal: "Reversed", adjustment: "Adjustment", expiry: "Expired", refund: "Refunded",
};

export function ShishiTransactionRow({ e }: { e: WalletEntry }) {
  const value = e.available_change !== 0 ? e.available_change : e.pending_change;
  const pending = e.available_change === 0 && e.pending_change !== 0;
  const date = new Date(e.created_at).toLocaleDateString("en-NG", { day: "numeric", month: "short" });
  return (
    <div className="flex items-center gap-3 px-4 py-3">
      <div className="min-w-0 flex-1">
        <p className="truncate text-[15px] font-semibold text-fg">{e.label ?? KIND[e.kind] ?? e.kind}</p>
        <p className="truncate text-supporting text-muted">{KIND[e.kind] ?? e.kind} · {date}{e.reason ? ` · ${e.reason}` : ""}</p>
      </div>
      <div className={pending ? "opacity-60" : ""}>
        <ShishiAmount value={value} signed size="md" />
      </div>
    </div>
  );
}

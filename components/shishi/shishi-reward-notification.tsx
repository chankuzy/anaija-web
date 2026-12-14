import { ShishiAmount } from "./shishi-amount";

export function ShishiRewardNotification({ amount, title, pending = false }: { amount: number; title: string; pending?: boolean }) {
  return (
    <div className="flex items-center gap-3 rounded-[20px] bg-surface-interactive px-4 py-3">
      <div className="min-w-0 flex-1">
        <p className="truncate text-[15px] font-semibold text-fg">{title}</p>
        <p className="text-supporting text-muted">{pending ? "Pending review" : "Added to your wallet"}</p>
      </div>
      <ShishiAmount value={amount} signed size="md" />
    </div>
  );
}

import { ShishiAmount } from "./shishi-amount";

export function ShishiWalletBalance({
  available, pending, earned, spent,
}: { available: number; pending: number; earned: number; spent: number }) {
  return (
    <div className="shishi-surface rounded-[26px] p-5">
      <p className="text-secondary font-semibold opacity-80">Available</p>
      <div className="mt-1 text-white [&_span]:text-white">
        <ShishiAmount value={available} size="xl" mono />
      </div>
      <div className="mt-5 grid grid-cols-3 gap-3 text-white">
        {[["Pending", pending], ["Earned", earned], ["Spent", spent]].map(([l, v]) => (
          <div key={l as string} className="rounded-2xl bg-white/15 px-3 py-2.5">
            <p className="text-micro font-semibold opacity-80">{l as string}</p>
            <p className="mt-0.5 text-[15px] font-extrabold tabular-nums">{(v as number).toLocaleString("en-NG")}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

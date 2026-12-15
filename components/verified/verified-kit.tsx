import { ShishiAmount } from "@/components/shishi/shishi-amount";
import type { OrderStatus } from "@/lib/api/verified";

export const naira = (k: number) => `₦${(k / 100).toLocaleString("en-NG")}`;

export const STATUS: Record<OrderStatus, { label: string; hint: string }> = {
  awaiting_payment: { label: "Awaiting payment", hint: "We start processing once your payment is confirmed." },
  paid: { label: "Paid", hint: "Payment confirmed. We are preparing your order." },
  processing: { label: "Processing", hint: "Your order is being prepared for delivery." },
  shipped: { label: "On the way", hint: "Your order has been handed over for delivery." },
  delivered: { label: "Delivered", hint: "Your order has been delivered." },
  cancelled: { label: "Cancelled", hint: "This order was cancelled." },
  disputed: { label: "In review", hint: "We are looking into a problem with this order." },
  refunded: { label: "Refunded", hint: "This order was refunded." },
};

export function StatusPill({ s }: { s: OrderStatus }) {
  const done = s === "delivered";
  const bad = s === "cancelled" || s === "refunded" || s === "disputed";
  return (
    <span className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold ${done ? "bg-success/15 text-success" : bad ? "bg-danger/15 text-danger" : "bg-surface-interactive text-fg"}`}>
      {STATUS[s].label}
    </span>
  );
}

/** "₦5,000", "120 Shishi", or "120 Shishi + ₦5,000". */
export function Price({ cashKobo, shishi, size = "md" }: { cashKobo: number; shishi: number; size?: "sm" | "md" | "lg" }) {
  const t = { sm: "text-[13px]", md: "text-[16px]", lg: "text-[22px]" }[size];
  return (
    <span className={`inline-flex flex-wrap items-center gap-x-2 gap-y-0.5 font-extrabold tracking-tight text-fg ${t}`}>
      {shishi > 0 && <ShishiAmount value={shishi} size={size === "lg" ? "lg" : "sm"} />}
      {shishi > 0 && cashKobo > 0 && <span className="text-muted">+</span>}
      {(cashKobo > 0 || shishi === 0) && <span>{naira(cashKobo)}</span>}
    </span>
  );
}

export function Msg({ title, body, children }: { title: string; body?: string; children?: React.ReactNode }) {
  return (
    <div className="grid place-items-center px-6 py-24 text-center">
      <div>
        <p className="text-[17px] font-extrabold tracking-tight text-fg">{title}</p>
        {body && <p className="mt-1 text-secondary text-muted">{body}</p>}
        {children}
      </div>
    </div>
  );
}

export const BTN = "inline-flex h-11 items-center justify-center rounded-full bg-brand px-6 text-[14px] font-extrabold text-brand-fg transition-transform active:scale-95 disabled:opacity-40";
export const BTN_SOFT = "inline-flex h-11 items-center justify-center rounded-full bg-surface-interactive px-5 text-[14px] font-bold text-fg transition-transform active:scale-95 disabled:opacity-40";
export const FIELD = "h-12 w-full rounded-[16px] bg-surface-interactive px-4 text-[15px] text-fg outline-none placeholder:text-muted";

import { ShishiIcon } from "./shishi-icon";

export const formatShishi = (n: number) => Math.abs(Math.trunc(n)).toLocaleString("en-NG");

/** The one way a Shishi number is rendered app-wide. `signed` shows + / − and colours it. */
export function ShishiAmount({
  value, signed = false, size = "md", mono = false, className = "",
}: { value: number; signed?: boolean; size?: "sm" | "md" | "lg" | "xl"; mono?: boolean; className?: string }) {
  const text = { sm: "text-secondary", md: "text-body", lg: "text-[22px]", xl: "text-[34px]" }[size];
  const icon = { sm: "size-3.5", md: "size-4", lg: "size-6", xl: "size-8" }[size];
  const sign = signed ? (value > 0 ? "+" : value < 0 ? "−" : "") : "";
  const tone = signed ? (value > 0 ? "text-success" : value < 0 ? "text-fg" : "text-muted") : "";
  return (
    <span className={`inline-flex items-center gap-1.5 font-extrabold tabular-nums ${text} ${tone} ${className}`.trim()}>
      <ShishiIcon className={icon} mono={mono} />
      <span>{sign}{formatShishi(value)}</span>
    </span>
  );
}

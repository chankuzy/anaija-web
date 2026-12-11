import Link from "next/link";
import type { ButtonHTMLAttributes, ReactNode } from "react";

type Variant = "primary" | "tinted" | "outline" | "ghost";

export function buttonClass(variant: Variant = "primary", extra = "") {
  const base =
    "press inline-flex h-[50px] select-none items-center justify-center gap-2 rounded-full px-6 text-[16px] font-semibold tracking-[-0.011em] transition-[background-color,opacity] duration-200 disabled:pointer-events-none disabled:opacity-40";
  const styles: Record<Variant, string> = {
    primary: "bg-brand text-brand-fg hover:bg-brand-hover",
    tinted: "bg-brand/15 text-brand-ink hover:bg-brand/25",
    outline: "bg-card-elevated text-fg hover:bg-surface-elevated",
    ghost: "text-fg hover:bg-card",
  };
  return `${base} ${styles[variant]} ${extra}`.trim();
}

export function Button({
  variant = "primary",
  className = "",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  return <button className={buttonClass(variant, className)} {...props} />;
}

export function LinkButton({
  href,
  variant = "primary",
  className = "",
  children,
}: {
  href: string;
  variant?: Variant;
  className?: string;
  children: ReactNode;
}) {
  return (
    <Link href={href} className={buttonClass(variant, className)}>
      {children}
    </Link>
  );
}

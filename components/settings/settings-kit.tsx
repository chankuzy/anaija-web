"use client";
import { openAuth } from "@/lib/auth/auth-modal";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Icon, type IconName, type IconTone } from "@/components/ui/icon";
import { useAuth } from "@/lib/auth/auth-context";

// Colour by meaning. Any icon not listed keeps the neutral grey. A row can still override with its own `tone`.
const ICON_TONE: Partial<Record<IconName, IconTone>> = {
  bell: "gold",
  clockCircle: "sky",
  userPlus: "mint",
  notebookMinimalistic: "amber",
  message: "sky",
  chatLine: "orange",
  logout: "rose",
  bellOff: "steel",
  moon: "violet",
  eye: "sky",
  eyeClosed: "steel",
  user: "sky",
  userRounded: "sky",
  userCross: "rose",
  usersGroupRounded: "sky",
  forbidden: "rose",
  shieldCross: "mint",
  infoCircle: "sky",
  questionCircle: "mint",
  dangerTriangle: "fire",
  dangerCircle: "fire",
  bug: "fire",
  mapPointSchool: "sky",
  school: "sky",
  squareAcademicCap: "violet",
  diploma: "gold",
  settings: "steel",
  link: "mint",
  linkRound: "mint",
  earth: "sky",
  letter: "gold",
  phone: "mint",
  tuning2: "violet",
  filters: "violet",
  pen: "orange",
  pen2: "orange",
  edit: "orange",
  gift: "rose",
  stars: "gold",
  star: "gold",
  fire: "fire",
  tag: "orange",
  calendar: "fire",
  camera: "violet",
  gallery: "mint",
  microphone: "rose",
  volumeOn: "sky",
  volumeOff: "steel",
  heart: "rose",
  bookmark: "amber",
  bag: "orange",
  bag2: "orange",
  shop: "orange",
  book: "violet",
  verifiedCheck: "sky",
  checkCircle: "mint",
  chatRoundDots: "sky",
  buildings: "steel",
  compass: "orange",
  hashtag: "violet",
  copy: "steel",
  pin: "rose",
  pointOnMap: "rose",
};

export function useRequireAuth() {
  const router = useRouter();
  const { status } = useAuth();
  useEffect(() => {
    if (status === "guest") openAuth();
  }, [status, router]);
  return status === "authed";
}

export function useToast() {
  const [msg, setMsg] = useState<string | null>(null);
  const timer = useRef<number | null>(null);
  const show = useCallback((m: string) => {
    setMsg(m);
    if (timer.current !== null) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setMsg(null), 2200);
  }, []);
  useEffect(
    () => () => {
      if (timer.current !== null) window.clearTimeout(timer.current);
    },
    [],
  );
  const toast = msg ? (
    <div className="pointer-events-none fixed inset-x-0 bottom-24 z-50 flex justify-center">
      <span className="rounded-full bg-surface-elevated px-4 py-2 text-secondary font-bold text-fg shadow-lg">{msg}</span>
    </div>
  ) : null;
  return { toast, show };
}

export function SettingsPage({
  title,
  backHref,
  action,
  onBack,
  children,
}: {
  title: string;
  backHref: string;
  action?: ReactNode;
  onBack?: () => void;
  children: ReactNode;
}) {
  return (
    <div className="mx-auto w-full max-w-[640px] px-4 pb-12 pt-3 md:pt-8">
      <header className="mb-4 flex items-center gap-3.5 py-2">
        {onBack ? (
          <button
            type="button"
            onClick={onBack}
            aria-label="Back"
            className="press grid size-11 place-items-center rounded-full bg-surface-subtle text-fg transition-colors hover:bg-surface-interactive"
          >
            <Icon name="back" className="size-6" />
          </button>
        ) : (
          <Link
            href={backHref}
            aria-label="Back"
            className="press grid size-11 place-items-center rounded-full bg-surface-subtle text-fg transition-colors hover:bg-surface-interactive"
          >
            <Icon name="back" className="size-6" />
          </Link>
        )}
        <h1 className="t-title min-w-0 flex-1 truncate text-fg">{title}</h1>
        {action}
      </header>
      {children}
    </div>
  );
}

export function SectionLabel({ children }: { children: ReactNode }) {
  return <p className="px-1.5 pb-2 pt-2 text-[13px] font-normal uppercase tracking-[0.02em] text-muted">{children}</p>;
}

export function Group({ children }: { children: ReactNode }) {
  return <div className="ios-card overflow-hidden">{children}</div>;
}

export function Footnote({ children }: { children: ReactNode }) {
  return <p className="px-2 pt-2.5 text-secondary leading-[1.4] text-muted">{children}</p>;
}

const rowCls = "flex w-full items-center gap-3.5 px-4 py-4 text-left transition-colors hover:bg-fg/5";

export function Tile({
  icon,
  label,
  href,
  onClick,
  trailing,
  danger = false,
  tone,
}: {
  icon: IconName;
  label: string;
  href?: string;
  onClick?: () => void;
  trailing?: string;
  danger?: boolean;
  tone?: IconTone;
}) {
  const inner = (
    <>
      <Icon
        name={icon}
        tone={danger ? undefined : (tone ?? ICON_TONE[icon] ?? "steel")}
        className={`size-6 shrink-0 ${danger ? "text-danger" : "text-fg/75"}`}
      />
      <span className={`min-w-0 flex-1 truncate text-[16px] font-normal tracking-[-0.011em] ${danger ? "text-danger" : "text-fg"}`}>{label}</span>
      {trailing ? <span className="shrink-0 truncate text-secondary text-muted">{trailing}</span> : null}
      {!danger && <Icon name="chevronRight" className="size-5 shrink-0 text-muted" />}
    </>
  );
  return href ? (
    <Link href={href} className={rowCls}>
      {inner}
    </Link>
  ) : (
    <button type="button" onClick={onClick} className={rowCls}>
      {inner}
    </button>
  );
}

export function Toggle({
  icon,
  label,
  value,
  onChange,
  disabled = false,
  tone,
}: {
  icon: IconName;
  label: string;
  value: boolean;
  onChange: (v: boolean) => void;
  disabled?: boolean;
  tone?: IconTone;
}) {
  return (
    <div className={`flex items-center gap-3.5 px-4 py-3 ${disabled ? "opacity-50" : ""}`}>
      <Icon name={icon} tone={tone ?? ICON_TONE[icon] ?? "steel"} className="size-6 shrink-0 text-fg/75" />
      <span className="min-w-0 flex-1 text-[16px] font-normal tracking-[-0.011em] text-fg">{label}</span>
      <button
        type="button"
        role="switch"
        aria-checked={value}
        aria-label={label}
        disabled={disabled}
        onClick={() => onChange(!value)}
        className={`relative h-[31px] w-[51px] shrink-0 rounded-full transition-colors duration-300 ${value ? "bg-success" : "bg-surface-elevated"}`}
      >
        <span
          className={`absolute left-[2px] top-[2px] size-[27px] rounded-full bg-white shadow-[0_2px_6px_rgba(0,0,0,0.3)] transition-transform duration-300 [transition-timing-function:cubic-bezier(0.34,1.4,0.64,1)] ${value ? "translate-x-[20px]" : ""}`}
        />
      </button>
    </div>
  );
}

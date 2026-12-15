import { Icon } from "@/components/ui/icon";

export const TOP_CONTRIBUTOR_LABEL = "Anaija Top Contributor";

// Violet star: deliberately not the yellow Verified seal (commerce) and not the campus check.
export function TopContributorMark({ size = 18, className = "" }: { size?: number; className?: string }) {
  return (
    <span
      role="img"
      aria-label={TOP_CONTRIBUTOR_LABEL}
      title={TOP_CONTRIBUTOR_LABEL}
      className={`inline-grid shrink-0 place-items-center rounded-full bg-[#6652D8] text-white ${className}`}
      style={{ width: size, height: size }}
    >
      <Icon name="star" filled className="size-[62%]" />
    </span>
  );
}

// Labelled form for About panels.
export function TopContributorPill({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex h-8 items-center gap-1.5 rounded-full bg-[#6652D8] pl-2 pr-3.5 text-[13px] font-extrabold text-white ${className}`}>
      <Icon name="star" filled className="size-4" />
      {TOP_CONTRIBUTOR_LABEL}
    </span>
  );
}

// Uses currentColor, so it takes the colour of whatever button it sits in.
export function Spinner({ className = "size-[22px]" }: { className?: string }) {
  return <span role="status" aria-label="Loading" className={`inline-block animate-spin rounded-full border-2 border-current border-t-transparent ${className}`} />;
}

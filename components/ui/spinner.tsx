// iOS-style 12-tick spinner. Uses currentColor, so it takes the colour of whatever it sits in.
export function Spinner({ className = "size-[22px]" }: { className?: string }) {
  return (
    <span role="status" aria-label="Loading" className={`inline-block ${className}`}>
      <svg viewBox="0 0 24 24" className="ap-spin size-full" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
        {Array.from({ length: 12 }, (_, i) => (
          <line key={i} x1="12" y1="2.5" x2="12" y2="6.5" opacity={0.15 + (i / 11) * 0.85} transform={`rotate(${i * 30} 12 12)`} />
        ))}
      </svg>
    </span>
  );
}

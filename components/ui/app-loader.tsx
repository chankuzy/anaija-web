import { AppLogo } from "./app-logo";

// The one startup screen: fixed and centred on the whole viewport (never inside the shell), so splash, cache curtain
// and the home loading state are the same picture in the same place. Theme tokens only, no motion under reduced-motion.
export function AppLoader() {
  return (
    <div role="status" aria-label="Loading" className="fixed inset-0 z-[100] grid place-items-center bg-bg">
      <div className="relative grid size-[112px] place-items-center">
        <span
          aria-hidden
          className="absolute -inset-10 rounded-full"
          style={{ background: "radial-gradient(closest-side, color-mix(in srgb, var(--c-brand) 20%, transparent), transparent)" }}
        />
        <span aria-hidden className="al-track" />
        <span aria-hidden className="al-ring" />
        <span className="al-mark relative grid place-items-center">
          <AppLogo size={46} showWordmark={false} />
        </span>
      </div>
    </div>
  );
}

/* eslint-disable @next/next/no-img-element */
"use client";

import { useState } from "react";

// The photo fades in over the tonal initial, so a slow avatar never pops.
function AvatarImg({ url, name, size, className }: { url: string; name: string; size: number; className: string }) {
  const [failed, setFailed] = useState(false);
  const [loaded, setLoaded] = useState(false);
  if (failed) return <Initial name={name} size={size} className={className} />;
  return (
    <span className="relative inline-block shrink-0 rounded-full bg-card-elevated" style={{ width: size, height: size }}>
      <img
        ref={(el) => {
          if (el?.complete && el.naturalWidth > 0) setLoaded(true);
        }}
        src={url}
        alt=""
        width={size}
        height={size}
        loading="lazy"
        decoding="async"
        onLoad={() => setLoaded(true)}
        onError={() => setFailed(true)}
        className={`rounded-full object-cover transition-opacity duration-300 ${loaded ? "opacity-100" : "opacity-0"} ${className}`}
        style={{ width: size, height: size }}
      />
    </span>
  );
}

function Initial({ name, size, className }: { name: string; size: number; className: string }) {
  const c = name.trim().charAt(0).toUpperCase() || "?";
  return (
    <span
      className={`inline-flex items-center justify-center rounded-full bg-card-elevated font-semibold text-fg ${className}`}
      style={{ width: size, height: size, fontSize: size * 0.42 }}
    >
      {c}
    </span>
  );
}

export function Avatar({
  url,
  name,
  size = 34,
  className = "",
}: {
  url?: string | null;
  name?: string | null;
  size?: number;
  className?: string;
}) {
  if (!url) return <Initial name={name ?? "?"} size={size} className={className} />;
  return <AvatarImg key={url} url={url} name={name ?? "?"} size={size} className={className} />;
}

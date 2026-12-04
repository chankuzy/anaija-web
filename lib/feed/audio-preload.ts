// Warm-audio slots for Home. A post whose image sound is about to come into view may buffer it early, but only a few
// at once, so audio never competes with the video and images the viewer is actually looking at.
const MAX_WARM = 3;
const warm = new Set<number>();

export function acquireWarm(id: number): boolean {
  if (warm.has(id)) return true;
  if (warm.size >= MAX_WARM) return false;
  warm.add(id);
  return true;
}

export function releaseWarm(id: number) {
  warm.delete(id);
}

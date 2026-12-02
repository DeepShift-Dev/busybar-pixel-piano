// When to write the state to flash. The first change is written at once, so an app closed from outside (another app
// started, the mode selector) never loses it; while changes go on, at most one write every `every` ms, because each
// write rewrites the BUSY Bar's flash. Pure, so tests/controls.test.ts can check it without a bar.

/** How long to wait before writing a change made at `now`, when the last write was at `savedAt`: 0 means at once. */
export function saveDelay(now: number, savedAt: number, every: number): number {
  return Math.max(0, savedAt + every - now);
}

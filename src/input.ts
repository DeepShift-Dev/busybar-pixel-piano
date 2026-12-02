// What a BUSY Bar input event means to the app. Pure, so the rules can be tested away from the bar.

/** A control used: the wheel turned; OK or Start/Pause pressed or held; Back pressed. */
export type Intent =
  | { readonly kind: "turn"; readonly delta: number }
  | { readonly kind: "ok" }
  | { readonly kind: "holdOk" }
  | { readonly kind: "start" }
  | { readonly kind: "holdStart" }
  | { readonly kind: "back" };

/** The part of a BUSY Bar input event the app reads. */
export interface InputEvent {
  readonly key: "encoder" | "ok" | "start" | "back";
  readonly action: string;
  readonly delta?: number;
}

/**
 * A button sends press, then short (let go within 0.3 s) or long (held past it, followed by repeats), then release.
 * Only the middle one is a control used: short is a press, long a hold. Press, repeat and release count for nothing,
 * so a release can never move on a tip card that has just appeared. Back has no hold of its own.
 */
export function decode(event: InputEvent): Intent | null {
  if (event.key === "encoder") return { kind: "turn", delta: event.delta ?? 0 };
  const held = event.action === "long";
  if (!held && event.action !== "short") return null;
  if (event.key === "ok") return { kind: held ? "holdOk" : "ok" };
  if (event.key === "start") return { kind: held ? "holdStart" : "start" };
  return held ? null : { kind: "back" };
}

// The tips: a few cards, one control each (their words and pictures are in views.ts), shown after the opening at the
// first launch, or at every launch with the Show tips setting on Always. They follow each other by themselves. A
// control used while a card shows moves on to the next card and does nothing else, so no card is skipped and nothing
// changes by accident; Back puts them away and stays in the app. They count as seen once the last card has shown or
// Back put them away: an app closed partway through shows them again next time.
import { later } from "./later.ts";
import { markTipsSeen, tipsSeen } from "./store.ts";

/** How long each card stays, unless a control moves it on sooner. */
export const CARD_MS = 2800;

/**
 * A wheel turn this soon after a card came up does not move it on: one turn of the wheel sends several clicks, and
 * the rest of a turn that moved on one card must not skip the next.
 */
export const TURN_GUARD_MS = 600;

export interface Hints {
  /** Whether the tips are still to show in this run: not yet shown, and wanted (Always, or never seen). */
  readonly due: boolean;
  /** Shows the first card, if the tips are due. */
  start(): void;
  /** A control used while a card shows: the next card, or the end after the last. A turn too soon counts for nothing. */
  step(turn: boolean): void;
  /** Back: puts the cards away and remembers them as seen. */
  dismiss(): void;
  /** Leaving the app: stops the cards without counting them as seen. */
  cancel(): void;
  /** The card showing (0 the first), or -1. */
  readonly card: number;
}

/**
 * `cards` is how many there are; `changed` is called whenever the card showing changes; `always` says whether the
 * Show tips setting is on Always. `now`, `seen` and `markSeen` are replaceable in tests.
 */
export function createHints(
  cards: number,
  changed: () => void,
  always: () => boolean,
  now: () => number = Date.now,
  seen: () => boolean = tipsSeen,
  markSeen: () => void = markTipsSeen,
): Hints {
  const timer = later();
  let started = false;
  let card = -1;
  let shownAt = 0;

  const due = (): boolean => !started && (always() || !seen());

  const finish = (): void => {
    card = -1;
    timer.clear();
    markSeen();
  };

  const advance = (): void => {
    if (card + 1 < cards) {
      card += 1;
      shownAt = now();
      timer.set(CARD_MS, advance);
    } else {
      finish();
    }
    changed();
  };

  return {
    get due() {
      return due();
    },
    start() {
      if (!due()) return;
      started = true;
      advance();
    },
    step(turn) {
      if (card < 0) return;
      if (turn && now() - shownAt < TURN_GUARD_MS) return;
      advance();
    },
    dismiss() {
      if (card < 0) return;
      finish();
      changed();
    },
    cancel() {
      card = -1;
      timer.clear();
    },
    get card() {
      return card;
    },
  };
}

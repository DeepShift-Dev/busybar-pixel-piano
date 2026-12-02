// The tips' cards (src/hints.ts): how they follow each other, and when they count as seen. Run: npm test
import assert from "node:assert/strict";
import { test } from "node:test";
import { CARD_MS, TURN_GUARD_MS, createHints } from "../src/hints.ts";

const CARDS = 5;
const wait = (ms: number): Promise<void> => new Promise((done) => setTimeout(done, ms));

/** A clock the test moves by hand, and a store that is one flag. */
function rig(always = false, seenBefore = false) {
  let t = 0;
  let seen = seenBefore;
  let changes = 0;
  const hints = createHints(
    CARDS,
    () => (changes += 1),
    () => always,
    () => t,
    () => seen,
    () => (seen = true),
  );
  return { hints, seen: () => seen, changes: () => changes, wait: (ms: number) => (t += ms) };
}

test("each control moves on one card and the last one ends them, marking them seen", () => {
  const { hints, seen, changes } = rig();
  assert.equal(hints.due, true);
  hints.start();
  assert.equal(hints.card, 0);
  for (let card = 1; card < CARDS; card += 1) {
    hints.step(false);
    assert.equal(hints.card, card);
    assert.equal(seen(), false, "not seen before the last card");
  }
  hints.step(false);
  assert.equal(hints.card, -1);
  assert.equal(seen(), true);
  assert.equal(changes(), CARDS + 1, "the display is told of every card, and of the end");
  assert.equal(hints.due, false, "and they do not show again in this run");
});

test("a wheel turn moves on a card only once the card has shown for a moment", () => {
  const { hints, wait } = rig();
  hints.start();
  hints.step(true);
  assert.equal(hints.card, 0, "a turn at once does nothing");
  wait(TURN_GUARD_MS);
  hints.step(true);
  hints.step(true);
  assert.equal(hints.card, 1, "one turn later moves on one card, and the rest of the turn does not skip the next");
  hints.step(false);
  assert.equal(hints.card, 2, "a press needs no wait");
  hints.cancel();
});

test("Back puts the cards away and marks them seen; leaving partway does not", () => {
  const first = rig();
  first.hints.start();
  first.hints.dismiss();
  assert.equal(first.hints.card, -1);
  assert.equal(first.seen(), true);

  const second = rig();
  second.hints.start();
  second.hints.step(false);
  second.hints.cancel();
  assert.equal(second.hints.card, -1);
  assert.equal(second.seen(), false);
});

test("before any card shows, Back and the other controls mark nothing seen", () => {
  // Back during the opening animation: no card has shown yet, so nothing counts as seen.
  const { hints, seen } = rig();
  hints.dismiss();
  hints.step(false);
  assert.equal(seen(), false);
  assert.equal(hints.due, true, "the tips are still to come");
});

test("seen tips stay away on Once and show again on Always", () => {
  const once = rig(false, true);
  assert.equal(once.hints.due, false);
  once.hints.start();
  assert.equal(once.hints.card, -1);

  const always = rig(true, true);
  assert.equal(always.hints.due, true);
  always.hints.start();
  assert.equal(always.hints.card, 0);
  always.hints.cancel();
});

test("the cards follow each other by themselves", async () => {
  // The real clock: the first card gives way to the second after CARD_MS.
  let changes = 0;
  const hints = createHints(CARDS, () => (changes += 1), () => false, Date.now, () => false, () => {});
  hints.start();
  await wait(CARD_MS + 50);
  assert.equal(hints.card, 1);
  assert.equal(changes, 2);
  hints.cancel();
});

// What each control does to where the wheel stands. Pure (no displays, no timers, no sound), so
// tests/controls.test.ts can play the controls out without a BUSY Bar. main.ts carries out the outcome.
import { CHORD_PAGE, KEY_PAGE, PAGES, PAGE_NAMES, PAGE_WORD, SCALE_PAGE, WORDS, type State } from "./model.ts";
import { CHORDS, KEY_CHORDS, SCALES, degrees, hasChords, keyChord, mod, spell } from "./theory.ts";

/** What a control came to: the state changed (and maybe the page), it was refused, or the app ends. */
export type Outcome =
  | { readonly kind: "changed"; readonly newPage: boolean }
  | { readonly kind: "refused" }
  | { readonly kind: "leave" };

const CHANGED: Outcome = { kind: "changed", newPage: false };
const REFUSED: Outcome = { kind: "refused" };

/** Whether the page shows nothing to change: the KEY page of a scale without chords of its own. */
export function isEmpty(state: State): boolean {
  return state.page === KEY_PAGE && !hasChords(SCALES[state.scale]);
}

/** Whether the line can be under this word: on an empty page only the page's name is there. */
export function canFocus(state: State, focus: number): boolean {
  return focus === PAGE_WORD || !isEmpty(state);
}

/** Puts the line under a word the page has: after loading, and after the page or the scale changed. */
export function settle(state: State): void {
  if (!canFocus(state, state.focus[state.page])) state.focus[state.page] = PAGE_WORD;
}

/**
 * What Back does from here, in the words of the back display's help line: LEAVE the app, or the name of the page it
 * goes back to (SCALE, or KEY for a chord opened from there).
 */
export function backTarget(state: State): string {
  if (state.page === SCALE_PAGE) return "LEAVE";
  return PAGE_NAMES[state.page === CHORD_PAGE ? state.backTo : SCALE_PAGE];
}

/**
 * Whether holding Start/Pause does something of its own here. Where it does not (the SCALE page), a held press does
 * what a short one does, so a slow press is never lost.
 */
export function holdsStart(state: State): boolean {
  return state.page !== SCALE_PAGE;
}

function noteCount(state: State): number {
  return degrees(CHORDS[state.chord].formula).length;
}

function goTo(state: State, page: number): Outcome {
  state.page = page;
  settle(state);
  return { kind: "changed", newPage: true };
}

/** The wheel turned: the underlined word changes; with the line under the page's name, the page does. */
export function turn(state: State, by: number): Outcome {
  const focus = state.focus[state.page];
  if (focus === PAGE_WORD) {
    // The line stays on the page's name, so each click is one page.
    const page = mod(state.page + by, PAGES);
    state.focus[page] = PAGE_WORD;
    state.backTo = SCALE_PAGE;
    return goTo(state, page);
  }
  if (state.page === KEY_PAGE) {
    if (focus === 0) state.step = mod(state.step + by, KEY_CHORDS);
    else state.four = !state.four;
  } else if (state.page === CHORD_PAGE) {
    // A chord dialled here is named by its own kind, no longer as the key it came from named it.
    state.chordSpelling = null;
    if (focus === 0) state.chordRoot = mod(state.chordRoot + by, 12);
    else {
      state.chord = mod(state.chord + by, CHORDS.length);
      // A chord of three notes has no third inversion.
      if (state.inversion >= noteCount(state)) state.inversion = 0;
    }
  } else if (focus === 0) {
    // The scale's root is the chord's too, until the chord's is dialled on its own.
    state.root = mod(state.root + by, 12);
    state.chordRoot = state.root;
    state.chordSpelling = null;
  } else {
    state.scale = mod(state.scale + by, SCALES.length);
  }
  return CHANGED;
}

/** OK (the wheel pressed): the line moves to the next word. */
export function pressOk(state: State): Outcome {
  if (isEmpty(state)) return REFUSED;
  state.focus[state.page] = mod(state.focus[state.page] + 1, WORDS);
  return CHANGED;
}

/**
 * Start held. CHORD page: the next inversion, then root position again. KEY page: that chord on the CHORD page.
 * Not used on the SCALE page, where a held Start plays as a short one does (`holdsStart`).
 */
export function holdStart(state: State): Outcome {
  if (state.page === CHORD_PAGE) {
    state.inversion = mod(state.inversion + 1, noteCount(state));
    return CHANGED;
  }
  if (state.page === SCALE_PAGE || isEmpty(state)) return REFUSED;
  const chord = keyChord(spell(state.root, SCALES[state.scale]), state.step, state.four ? 4 : 3);
  if (chord === undefined) return REFUSED;
  // The chord takes its root's name from the key (E# in F# major, not F); the scale, and so the key, stays as it
  // was for Back to return to.
  const root = chord.notes[0];
  state.chordRoot = root.pc;
  state.chordSpelling = { letter: root.letter, alter: root.alter };
  state.chord = CHORDS.indexOf(chord.kind);
  state.inversion = 0;
  state.backTo = KEY_PAGE;
  return goTo(state, CHORD_PAGE);
}

/** Back: one level back (CHORD returns to where it was opened from), and out of the app from the SCALE page. */
export function back(state: State): Outcome {
  if (state.page === SCALE_PAGE) return { kind: "leave" };
  const page = state.page === CHORD_PAGE ? state.backTo : SCALE_PAGE;
  state.backTo = SCALE_PAGE;
  return goTo(state, page);
}

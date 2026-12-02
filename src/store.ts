// What the app remembers between launches: where the wheel stood, and whether the tips were seen.
// Every write rewrites the BUSY Bar's flash, so main.ts writes the state at most every few seconds (throttle.ts).
import { PAGES, WORDS, freshState, type State } from "./model.ts";
import { CHORDS, KEY_CHORDS, SCALES, degrees, type Spelling } from "./theory.ts";

const STATE = "state";
const HINT = "hint";

/** A whole number in 0..below, or 0 for anything else. */
function index(value: unknown, below: number): number {
  const n = Number(value);
  return Number.isInteger(n) && n >= 0 && n < below ? n : 0;
}

function spellingFrom(value: unknown): Spelling | null {
  if (typeof value !== "object" || value === null) return null;
  const { letter, alter } = value as { letter?: unknown; alter?: unknown };
  return Number.isInteger(letter) && Number.isInteger(alter) && Math.abs(Number(alter)) <= 2
    ? { letter: index(letter, 7), alter: Number(alter) }
    : null;
}

/** The state as saved, with whatever is not sane put right; a fresh one the first time. */
export function loadState(): State {
  const state = freshState();
  try {
    const text = localStorage.getItem(STATE);
    if (text === null) return state;
    const saved = JSON.parse(text) as Record<string, unknown>;
    state.page = index(saved.page, PAGES);
    state.root = index(saved.root, 12);
    state.chordRoot = index(saved.chordRoot, 12);
    // A spelling that does not name the chord's root is dropped when it is used (theory.ts: rootNamed).
    state.chordSpelling = spellingFrom(saved.chordSpelling);
    // Scales and chords are saved by name, so a list that grows in a later version does not shift them.
    state.scale = Math.max(0, SCALES.findIndex((scale) => scale.id === saved.scale));
    state.chord = Math.max(0, CHORDS.findIndex((chord) => chord.id === saved.chord));
    state.inversion = index(saved.inversion, degrees(CHORDS[state.chord].formula).length);
    state.step = index(saved.step, KEY_CHORDS);
    state.four = saved.four === true;
    if (Array.isArray(saved.focus)) {
      const focus: unknown[] = saved.focus;
      state.focus = state.focus.map((_, page) => index(focus[page], WORDS));
    }
  } catch {
    return freshState();
  }
  return state;
}

export function saveState(state: State): void {
  const saved = {
    page: state.page,
    root: state.root,
    chordRoot: state.chordRoot,
    chordSpelling: state.chordSpelling,
    scale: SCALES[state.scale].id,
    chord: CHORDS[state.chord].id,
    inversion: state.inversion,
    step: state.step,
    four: state.four,
    focus: state.focus,
  };
  localStorage.setItem(STATE, JSON.stringify(saved));
}

/**
 * Whether the tips were seen: their last card showed, or Back put them away. Until then they show at every launch,
 * so an app closed partway through the cards shows them again.
 */
export function tipsSeen(): boolean {
  try {
    const saved = JSON.parse(localStorage.getItem(HINT) ?? "{}") as { done?: unknown };
    return saved.done === true;
  } catch {
    return false;
  }
}

/** The tips' last card showed, or Back ended them: with the "Once" setting they do not show again. */
export function markTipsSeen(): void {
  if (!tipsSeen()) localStorage.setItem(HINT, JSON.stringify({ done: true }));
}

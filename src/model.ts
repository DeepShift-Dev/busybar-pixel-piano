// What the app shows for where the wheel stands: the words, the keys that are lit, the order they are played in,
// and the back display's table. Pure: it knows the music (theory.ts) and nothing about the displays.
import {
  CHORDS,
  KEYS,
  KEY_CHORDS,
  LIGHT,
  SCALES,
  aboutScale,
  chordLights,
  chordSymbol,
  hasChords,
  keyChord,
  noteName,
  rootNamed,
  scaleLights,
  scaleRun,
  spell,
  spellFrom,
  voicing,
  type Light,
  type Naming,
  type Note,
  type Spelling,
} from "./theory.ts";

/** The pages, in the order the wheel turns through them when the line is under the page's name. */
export const PAGE_NAMES: readonly string[] = ["SCALE", "CHORD", "KEY"];
export const PAGES = PAGE_NAMES.length;
export const SCALE_PAGE = 0;
export const CHORD_PAGE = 1;
export const KEY_PAGE = 2;

/** The words the line can be under: the first (root, or chord of the key), the kind, and the page's name. */
export const WORDS = 3;
export const PAGE_WORD = 2;

/** Where the wheel stands. All of it but `backTo` is remembered between launches. */
export interface State {
  page: number;
  /** The scale's root: 0 is C, 11 is B. Dialling it sets the chord's root too. */
  root: number;
  /** Which of SCALES. */
  scale: number;
  /** The chord's root, which follows the scale's but can be dialled on its own. */
  chordRoot: number;
  /** The chord root's name when the chord was opened from the KEY page, so it keeps the key's spelling; else null. */
  chordSpelling: Spelling | null;
  /** Which of CHORDS, and which inversion of it (0 is root position). */
  chord: number;
  inversion: number;
  /** On the KEY page: which chord of the key (0 the first), and whether it has four notes or three. */
  step: number;
  four: boolean;
  /** For each page, the word the line is under: 0 the first, 1 the kind, PAGE_WORD the page's name. */
  focus: number[];
  /** Where Back goes from the CHORD page: KEY for a chord opened from there, else SCALE. */
  backTo: number;
}

export function freshState(): State {
  return {
    page: SCALE_PAGE,
    root: 0,
    scale: 0,
    chordRoot: 0,
    chordSpelling: null,
    chord: 0,
    inversion: 0,
    step: 0,
    four: false,
    focus: [0, 0, 0],
    backTo: SCALE_PAGE,
  };
}

/** Everything the displays show for a state. */
export interface Picture {
  readonly page: number;
  /** The front display's words: a Roman numeral (KEY page), the root's name, the kind, the lowest note of an inversion. */
  readonly numeral: string;
  readonly root: string;
  readonly kind: string;
  readonly slash: string;
  /** True on the KEY page when the scale has no chords of its own. */
  readonly empty: boolean;
  /** What each of the 24 keys shows. */
  readonly lights: readonly Light[];
  /** The keys in the order they are played, the name of each, and whether they make a chord (seen whole at the end). */
  readonly play: readonly number[];
  readonly playNames: readonly string[];
  readonly isChord: boolean;
  /** The back display: a title, the notes, and the degree of each (1, b3, 5). */
  readonly title: string;
  readonly notes: readonly string[];
  readonly marks: readonly string[];
  /** For each of the 24 keys, the degree its note is ("" for a key that is not lit): shown by the keys on the back. */
  readonly keyMarks: readonly string[];
  /** Lines of context under the table. */
  readonly info: readonly string[];
  /** The KEY page: every chord of the key ("ii Dm"), and which one is shown. */
  readonly chords: readonly string[];
  readonly current: number;
}

const ORDINALS: readonly string[] = ["Root position", "1st inversion", "2nd inversion", "3rd inversion"];
const DARK: readonly Light[] = Array.from({ length: KEYS }, (): Light => LIGHT.OFF);
const NO_MARKS: readonly string[] = Array.from({ length: KEYS }, () => "");

/** The degree by each lit key: the mark of the note whose pitch class the key is. */
function marksByKey(lights: readonly Light[], notes: readonly Note[], marks: readonly string[]): string[] {
  return lights.map((light, key) => {
    if (light === LIGHT.OFF || light === LIGHT.IN_KEY) return "";
    const at = notes.findIndex((note) => note.pc === key % 12);
    return at < 0 ? "" : marks[at];
  });
}

/**
 * The order the lit keys sound in, as indexes into `Picture.play`: from the lowest up, or with `down` from the
 * highest down to the lowest (Hold OK).
 */
export function playOrder(count: number, down: boolean): number[] {
  const order: number[] = [];
  for (let at = 0; at < count; at += 1) order.push(down ? count - 1 - at : at);
  return order;
}

/** A picture with nothing in it, for each page to fill in. */
function blank(page: number, title: string): Picture {
  return {
    page,
    numeral: "",
    root: "",
    kind: "",
    slash: "",
    empty: false,
    lights: DARK,
    play: [],
    playNames: [],
    isChord: false,
    title,
    notes: [],
    marks: [],
    keyMarks: NO_MARKS,
    info: [],
    chords: [],
    current: -1,
  };
}

/** The chord on the CHORD page: its notes, spelled as its key spelled them if it came from one. */
export function chordNotes(state: State): Note[] {
  const chord = CHORDS[state.chord];
  return spellFrom(rootNamed(state.chordRoot, chord, state.chordSpelling), chord.formula);
}

export function picture(state: State, naming: Naming): Picture {
  const name = (note: Note): string => noteName(note, naming);
  if (state.page === CHORD_PAGE) return chordPicture(state, name);
  const scale = SCALES[state.scale];
  const notes = spell(state.root, scale);
  const title = `${name(notes[0])} ${scale.full}`;

  if (state.page === SCALE_PAGE) {
    const run = scaleRun(notes);
    const lights = scaleLights(notes);
    const marks = scale.formula.split(" ");
    return {
      ...blank(state.page, title),
      root: name(notes[0]),
      kind: scale.name,
      lights,
      play: run,
      // The run is the scale's notes in order, and the root again an octave up.
      playNames: run.map((_, at) => name(notes[at % notes.length])),
      notes: notes.map(name),
      marks,
      keyMarks: marksByKey(lights, notes, marks),
      info: [aboutScale(scale, notes, naming)],
    };
  }

  // The KEY page: the chords of the scale chosen on the SCALE page.
  const size = state.four ? 4 : 3;
  const chord = hasChords(scale) ? keyChord(notes, state.step, size) : undefined;
  if (chord === undefined) {
    return {
      ...blank(state.page, title),
      kind: "Needs 7 notes",
      empty: true,
      info: ["Chords are built from a scale", "of 7 notes. Press Back and", "choose Major, a minor or a mode."],
    };
  }
  const keys = voicing(chord.notes, 0);
  // The chord's keys are lit; the key's other notes glow dimly in both octaves, so the front display shows
  // which key the chord belongs to.
  const inKey = scaleLights(notes);
  const lights = chordLights(chord.notes, keys).map((light, key): Light =>
    light === LIGHT.OFF && inKey[key] !== LIGHT.OFF ? LIGHT.IN_KEY : light,
  );
  const all: string[] = [];
  for (let step = 0; step < KEY_CHORDS; step += 1) {
    const each = keyChord(notes, step, size);
    all.push(each === undefined ? "" : `${each.numeral} ${chordSymbol(each, naming)}`);
  }
  return {
    ...blank(state.page, `Chords in ${name(notes[0])} ${scale.name}`),
    numeral: chord.numeral,
    root: name(chord.notes[0]),
    kind: chord.kind.name,
    lights,
    play: keys,
    playNames: chord.notes.map(name),
    isChord: true,
    notes: chord.notes.map(name),
    marks: chord.kind.formula.split(" "),
    info: [`${chordSymbol(chord, naming)}: ${chord.notes.map(name).join(" ")}`],
    chords: all,
    current: state.step,
  };
}

function chordPicture(state: State, name: (note: Note) => string): Picture {
  const chord = CHORDS[state.chord];
  const notes = chordNotes(state);
  const inversion = state.inversion % notes.length;
  const keys = voicing(notes, inversion);
  // The notes in the order they lie on the keyboard, lowest first.
  const lowToHigh = notes.map((_, n) => name(notes[(inversion + n) % notes.length]));
  const lights = chordLights(notes, keys);
  const marks = chord.formula.split(" ");
  return {
    ...blank(state.page, `${name(notes[0])} ${chord.full}`),
    root: name(notes[0]),
    kind: chord.name,
    slash: inversion === 0 ? "" : `/${lowToHigh[0]}`,
    lights,
    play: keys,
    playNames: lowToHigh,
    isChord: true,
    notes: notes.map(name),
    marks,
    keyMarks: marksByKey(lights, notes, marks),
    info: [`${ORDINALS[inversion]}: ${lowToHigh.join(" ")}`],
  };
}

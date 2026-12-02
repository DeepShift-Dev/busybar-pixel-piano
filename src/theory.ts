// The music: scales and chords as data, and what follows from them. Nothing here knows about the BUSY Bar, so
// tests/theory.test.ts can run this file by itself and check every scale and chord against its formula.
//
// A scale or chord is written the way a theory book writes it: as degrees of the major scale, "1 b3 5". A degree
// says two things at once: how many semitones above the root the note is, and which letter it takes. That is
// what makes the spelling right: the third of C minor is the letter E lowered, Eb, never D#.
//
// A piano key is a number from 0 (the lowest C) to 23 (the B two octaves up). A pitch class is that number modulo
// 12: 0 is every C, 1 every C# or Db.

/** How notes are named: as the key spells them, or one fixed name for each piano key. */
export type Naming = "key" | "sharps" | "flats";

/** A note with its spelling: a letter (0 is C, 6 is B), how far it is bent (-1 flat, 1 sharp, 2 double sharp). */
export interface Note {
  readonly letter: number;
  readonly alter: number;
  /** The pitch class, 0 to 11. */
  readonly pc: number;
}

export interface Kind {
  readonly id: string;
  /** The name on the front display, short enough to stand beside a root and the page's name. */
  readonly name: string;
  /** The name in full, for the back display. */
  readonly full: string;
  /** The degrees, lowest first: "1 2 b3 4 5 b6 b7". */
  readonly formula: string;
  /**
   * The formula that decides whether a black-key root is a sharp or a flat, where that is not this kind's own:
   * a harmonic minor scale is named like the minor key it is a form of (G# harmonic minor, as G# minor).
   */
  readonly rootBy?: string;
}

export interface Scale extends Kind {
  /**
   * A line about the scale. `{n}` stands for the name of its n-th note (0 the root): "Same notes as {2} major"
   * is, for A minor, "Same notes as C major".
   */
  readonly about: string;
}

const MAJOR = "1 2 3 4 5 6 7";
const MINOR = "1 2 b3 4 5 b6 b7";

export const SCALES: readonly Scale[] = [
  { id: "major", name: "Major", full: "Major", formula: MAJOR, about: "Same notes as {5} minor" },
  { id: "minor", name: "Minor", full: "Natural minor", formula: MINOR, about: "Same notes as {2} major" },
  { id: "harmonic", name: "Harm min", full: "Harmonic minor", formula: "1 2 b3 4 5 b6 7", rootBy: MINOR, about: "Minor with a raised 7th" },
  { id: "melodic", name: "Mel min", full: "Melodic minor", formula: "1 2 b3 4 5 6 7", rootBy: MINOR, about: "Minor, raised 6th and 7th" },
  { id: "dorian", name: "Dorian", full: "Dorian", formula: "1 2 b3 4 5 6 b7", about: "Same notes as {6} major" },
  { id: "phrygian", name: "Phrygian", full: "Phrygian", formula: "1 b2 b3 4 5 b6 b7", about: "Same notes as {5} major" },
  { id: "lydian", name: "Lydian", full: "Lydian", formula: "1 2 3 #4 5 6 7", about: "Same notes as {4} major" },
  { id: "mixolydian", name: "Mixolydian", full: "Mixolydian", formula: "1 2 3 4 5 6 b7", about: "Same notes as {3} major" },
  { id: "locrian", name: "Locrian", full: "Locrian", formula: "1 b2 b3 4 b5 b6 b7", about: "Same notes as {1} major" },
  { id: "majpent", name: "Maj pent", full: "Major pentatonic", formula: "1 2 3 5 6", rootBy: MAJOR, about: "Major without 4 and 7" },
  { id: "minpent", name: "Min pent", full: "Minor pentatonic", formula: "1 b3 4 5 b7", rootBy: MINOR, about: "Minor without 2 and 6" },
  { id: "blues", name: "Blues", full: "Blues", formula: "1 b3 4 b5 5 b7", rootBy: MINOR, about: "Minor pentatonic plus b5" },
  { id: "phrygdom", name: "Phryg dom", full: "Phrygian dominant", formula: "1 b2 3 4 5 b6 b7", about: "Mode 5 of {3} harm minor" },
  { id: "whole", name: "Whole tone", full: "Whole tone", formula: "1 2 3 #4 #5 b7", about: "Six notes, all whole steps" },
];

const MAJOR_TRIAD = "1 3 5";
const MINOR_TRIAD = "1 b3 5";

/**
 * Every chord the app can name, in the order the wheel offers them. A chord's root is named like its plain triad
 * (C# minor, so C# min7 and C# dim; Db major, so Db maj7 and Db aug): the name does not flip while the chord's kind
 * is dialled.
 */
export const CHORDS: readonly Kind[] = [
  { id: "maj", name: "major", full: "major", formula: MAJOR_TRIAD },
  { id: "min", name: "minor", full: "minor", formula: MINOR_TRIAD },
  { id: "dim", name: "dim", full: "diminished", formula: "1 b3 b5", rootBy: MINOR_TRIAD },
  { id: "aug", name: "aug", full: "augmented", formula: "1 3 #5", rootBy: MAJOR_TRIAD },
  { id: "sus2", name: "sus2", full: "suspended 2nd", formula: "1 2 5", rootBy: MAJOR_TRIAD },
  { id: "sus4", name: "sus4", full: "suspended 4th", formula: "1 4 5", rootBy: MAJOR_TRIAD },
  { id: "7", name: "7", full: "dominant 7th", formula: "1 3 5 b7", rootBy: MAJOR_TRIAD },
  { id: "maj7", name: "maj7", full: "major 7th", formula: "1 3 5 7", rootBy: MAJOR_TRIAD },
  { id: "min7", name: "min7", full: "minor 7th", formula: "1 b3 5 b7", rootBy: MINOR_TRIAD },
  { id: "m7b5", name: "m7b5", full: "half-diminished", formula: "1 b3 b5 b7", rootBy: MINOR_TRIAD },
  { id: "dim7", name: "dim7", full: "diminished 7th", formula: "1 b3 b5 bb7", rootBy: MINOR_TRIAD },
  { id: "6", name: "6", full: "major 6th", formula: "1 3 5 6", rootBy: MAJOR_TRIAD },
  { id: "min6", name: "min6", full: "minor 6th", formula: "1 b3 5 6", rootBy: MINOR_TRIAD },
  { id: "mMaj7", name: "mM7", full: "minor major 7th", formula: "1 b3 5 7", rootBy: MINOR_TRIAD },
  // Named "+M7" rather than "maj7#5", which with an inversion's bass ("/C##") does not fit beside the page's name.
  { id: "maj7#5", name: "+M7", full: "augmented major 7th", formula: "1 3 #5 7", rootBy: MAJOR_TRIAD },
];

/** The pitch class of each letter, C to B. */
const NATURAL: readonly number[] = [0, 2, 4, 5, 7, 9, 11];
const LETTERS = "CDEFGAB";

/** One fixed name for each piano key, for people who think in a piano roll. */
const SHARP_NAMES: readonly string[] = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
const FLAT_NAMES: readonly string[] = ["C", "Db", "D", "Eb", "E", "F", "Gb", "G", "Ab", "A", "Bb", "B"];

/**
 * Where two names for a black-key root spell a kind equally simply, the one in commoner use: F# major (six
 * sharps) over Gb major (six flats), Eb minor over D# minor. True for a sharp.
 */
const SHARP_ON_A_TIE: readonly boolean[] = [false, false, false, false, false, false, true, false, false, false, false, false];

/** n modulo `by`, never negative: the wheel can take a value below zero and round to the top. */
export function mod(n: number, by: number): number {
  return ((n % by) + by) % by;
}

/** A degree of a formula: which step of the major scale (1 to 7), and how far it is bent. */
export interface Degree {
  readonly step: number;
  readonly alter: number;
  /** Semitones above the root. */
  readonly semitones: number;
}

/** Reads a formula: "b3" is step 3, bent by -1, three semitones above the root. */
export function degrees(formula: string): Degree[] {
  return formula.split(" ").map((token) => {
    let alter = 0;
    let at = 0;
    while (at < token.length && (token[at] === "b" || token[at] === "#")) {
      alter += token[at] === "b" ? -1 : 1;
      at += 1;
    }
    const step = Number(token.slice(at));
    return { step, alter, semitones: NATURAL[step - 1] + alter };
  });
}

/** A formula's notes as semitones above the root. */
export function semitones(formula: string): number[] {
  return degrees(formula).map((degree) => degree.semitones);
}

/** The notes of a formula on a root, each with the letter its degree gives it. */
export function spellFrom(root: Note, formula: string): Note[] {
  return degrees(formula).map((degree) => {
    const letter = mod(root.letter + degree.step - 1, 7);
    const pc = mod(root.pc + degree.semitones, 12);
    // How far the note is from its letter's own key, the short way round: B# is one above B, not eleven below.
    const alter = mod(pc - NATURAL[letter] + 6, 12) - 6;
    return { letter, alter, pc };
  });
}

/** The names a root can take: one for a white key; for a black key the sharp of the key below and the flat of the one above. */
function rootNames(pc: number): Note[] {
  const letter = NATURAL.indexOf(pc);
  if (letter >= 0) return [{ letter, alter: 0, pc }];
  const below = NATURAL.indexOf(pc - 1);
  return [
    { letter: below, alter: 1, pc },
    { letter: below + 1, alter: -1, pc },
  ];
}

/** How many sharps and flats a spelling takes; a double counts twice. */
export function accidentals(notes: readonly Note[]): number {
  return notes.reduce((sum, note) => sum + Math.abs(note.alter), 0);
}

function doubles(notes: readonly Note[]): number {
  return notes.filter((note) => Math.abs(note.alter) > 1).length;
}

/**
 * The root of a kind on a pitch class, named the way that spells the kind (or the kind it is named by) with the
 * fewest sharps and flats: Db major (five flats, not seven sharps), C# minor (four sharps, not eight flats).
 */
export function rootOf(pc: number, kind: Kind): Note {
  const names = rootNames(mod(pc, 12));
  if (names.length === 1) return names[0];
  const by = kind.rootBy ?? kind.formula;
  const [sharp, flat] = names;
  const asSharp = spellFrom(sharp, by);
  const asFlat = spellFrom(flat, by);
  const cost = accidentals(asSharp) - accidentals(asFlat) || doubles(asSharp) - doubles(asFlat);
  if (cost !== 0) return cost < 0 ? sharp : flat;
  return SHARP_ON_A_TIE[sharp.pc] ? sharp : flat;
}

/** The notes of a scale or chord on a pitch class, spelled as its key spells them. */
export function spell(pc: number, kind: Kind): Note[] {
  return spellFrom(rootOf(pc, kind), kind.formula);
}

/** A root's name, as a key gave it: a letter (0 is C) and how far it is bent. */
export interface Spelling {
  readonly letter: number;
  readonly alter: number;
}

/**
 * The root of a chord on a pitch class, named as a key named it when one did. F# major's seventh chord is E# dim
 * (E# G# B), which on its own would be named F dim: a chord taken from a key keeps the key's names.
 */
export function rootNamed(pc: number, kind: Kind, spelling: Spelling | null): Note {
  if (spelling === null) return rootOf(pc, kind);
  const named = { letter: mod(spelling.letter, 7), alter: spelling.alter, pc: mod(pc, 12) };
  // A spelling that does not name this pitch class (saved data gone wrong) is not used.
  return mod(NATURAL[named.letter] + named.alter, 12) === named.pc ? named : rootOf(pc, kind);
}

/** A note's name in ASCII: # for a sharp, b for a flat, ## and bb for doubles. */
export function noteName(note: Note, naming: Naming = "key"): string {
  if (naming === "sharps") return SHARP_NAMES[note.pc];
  if (naming === "flats") return FLAT_NAMES[note.pc];
  const mark = note.alter > 0 ? "#" : "b";
  let name = LETTERS[note.letter];
  for (let n = 0; n < Math.abs(note.alter); n += 1) name += mark;
  return name;
}

/** The steps from each note of a scale to the next, the last one up to the octave, in semitones. */
export function steps(formula: string): number[] {
  const above = semitones(formula);
  return above.map((semitone, at) => (at + 1 < above.length ? above[at + 1] : 12) - semitone);
}

// ---------------------------------------------------------------- the keyboard

/** How many keys the piano has: two octaves, C to B. */
export const KEYS = 24;

/** What a key shows: nothing, a note, the root, or (on the KEY page) a note of the key that is not in the chord. */
export const LIGHT = { OFF: 0, NOTE: 1, ROOT: 2, IN_KEY: 3 } as const;
export type Light = (typeof LIGHT)[keyof typeof LIGHT];

/** A scale on the keyboard: every key that belongs to it, in both octaves. */
export function scaleLights(notes: readonly Note[]): Light[] {
  const lights: Light[] = [];
  for (let key = 0; key < KEYS; key += 1) {
    const at = notes.findIndex((note) => note.pc === key % 12);
    lights.push(at < 0 ? LIGHT.OFF : at === 0 ? LIGHT.ROOT : LIGHT.NOTE);
  }
  return lights;
}

/** A scale as it is played: from the lowest root up to the root an octave above. */
export function scaleRun(notes: readonly Note[]): number[] {
  const root = notes[0].pc;
  const run: number[] = [];
  for (let key = root; key <= root + 12; key += 1) {
    if (notes.some((note) => note.pc === key % 12)) run.push(key);
  }
  return run;
}

/**
 * A chord as it is played, as keys from the lowest up. In root position the root is lowest; in the n-th inversion
 * the chord's n-th note is, with the notes before it moved above. The lowest note is in the left octave, and no
 * chord here is wider than an octave, so every one fits.
 */
export function voicing(notes: readonly Note[], inversion: number): number[] {
  const keys: number[] = [];
  for (let n = 0; n < notes.length; n += 1) {
    const pc = notes[(inversion + n) % notes.length].pc;
    if (n === 0) keys.push(pc);
    else keys.push(keys[n - 1] + mod(pc - keys[n - 1] - 1, 12) + 1);
  }
  return keys;
}

/** A chord on the keyboard: the keys of a voicing, the root marked wherever it lies. */
export function chordLights(notes: readonly Note[], keys: readonly number[]): Light[] {
  const lights: Light[] = [];
  for (let key = 0; key < KEYS; key += 1) {
    lights.push(keys.indexOf(key) < 0 ? LIGHT.OFF : key % 12 === notes[0].pc ? LIGHT.ROOT : LIGHT.NOTE);
  }
  return lights;
}

// ---------------------------------------------------------------- the chords of a key

/** A chord that belongs to a key: its notes as the key spells them, which chord it is, and its Roman numeral. */
export interface KeyChord {
  readonly notes: readonly Note[];
  readonly kind: Kind;
  /** Upper case for a chord with a major third, lower case for one with a minor third: "IV", "ii". */
  readonly numeral: string;
}

/** A key has seven chords, one on each note of its seven-note scale. */
export const KEY_CHORDS = 7;

const NUMERALS: readonly string[] = ["I", "II", "III", "IV", "V", "VI", "VII"];

/** Whether a key has chords of its own: they are built from every other note of a seven-note scale. */
export function hasChords(scale: Kind): boolean {
  return degrees(scale.formula).length === KEY_CHORDS;
}

/** The chord a set of notes makes, the first of them the root; undefined when the app has no name for it. */
export function chordOf(notes: readonly Note[]): Kind | undefined {
  const shape = notes.map((note) => mod(note.pc - notes[0].pc, 12)).join(" ");
  return CHORDS.find((chord) => semitones(chord.formula).join(" ") === shape);
}

/**
 * The chord on a step of a seven-note scale (0 the first): the step's note, and every other note of the scale
 * above it, three of them or four.
 */
export function keyChord(scaleNotes: readonly Note[], step: number, size: 3 | 4): KeyChord | undefined {
  if (scaleNotes.length !== KEY_CHORDS) return undefined;
  const notes: Note[] = [];
  for (let n = 0; n < size; n += 1) notes.push(scaleNotes[(step + 2 * n) % KEY_CHORDS]);
  const kind = chordOf(notes);
  if (kind === undefined) return undefined;
  const minor = semitones(kind.formula)[1] === 3;
  return { notes, kind, numeral: minor ? NUMERALS[step].toLowerCase() : NUMERALS[step] };
}

/** A chord in a line of text: "Dm", "G7", "Bdim", "F" for F major. */
export function chordSymbol(chord: KeyChord, naming: Naming): string {
  const root = noteName(chord.notes[0], naming);
  const kind = chord.kind.id;
  return root + (kind === "maj" ? "" : kind === "min" ? "m" : kind === "min7" ? "m7" : chord.kind.name);
}

/** The line about a scale, with the notes it names filled in: "Same notes as C major". */
export function aboutScale(scale: Scale, notes: readonly Note[], naming: Naming): string {
  const open = scale.about.indexOf("{");
  if (open < 0) return scale.about;
  const close = scale.about.indexOf("}", open);
  const note = notes[Number(scale.about.slice(open + 1, close))];
  return scale.about.slice(0, open) + noteName(note, naming) + scale.about.slice(close + 1);
}

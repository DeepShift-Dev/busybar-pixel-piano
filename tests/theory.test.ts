// Checks the music in src/theory.ts: every scale and chord against its interval formula, the spelling of the
// notes against what a theory book prints, every chord's voicings, and the chords of every key.
//
//   Run: npm test
//
// Runs under Node 24 (which reads TypeScript as it is), such as the one inside BUSY Bar Emulator. It does not
// touch a BUSY Bar. With the environment variable KEYS_THEORY_DUMP set to a file name it also writes every scale
// and chord on every root to that file, for tools/check_theory.py, which checks the same notes a second,
// independent way.
//
// Everything expected here was typed by hand from the definitions, not computed from the app's own data.
import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
import { after, test } from "node:test";
import {
  CHORDS,
  KEYS,
  SCALES,
  aboutScale,
  accidentals,
  chordLights,
  chordOf,
  chordSymbol,
  degrees,
  hasChords,
  keyChord,
  noteName,
  rootOf,
  scaleLights,
  scaleRun,
  semitones,
  spell,
  spellFrom,
  steps,
  voicing,
  type Kind,
  type Note,
} from "../src/theory.ts";

// ---------------------------------------------------------------- 1. formulas give the right semitones

/** Semitones above the root, from the definition of each scale. */
const SCALE_SEMITONES: Record<string, number[]> = {
  major: [0, 2, 4, 5, 7, 9, 11],
  minor: [0, 2, 3, 5, 7, 8, 10],
  harmonic: [0, 2, 3, 5, 7, 8, 11],
  melodic: [0, 2, 3, 5, 7, 9, 11],
  dorian: [0, 2, 3, 5, 7, 9, 10],
  phrygian: [0, 1, 3, 5, 7, 8, 10],
  lydian: [0, 2, 4, 6, 7, 9, 11],
  mixolydian: [0, 2, 4, 5, 7, 9, 10],
  locrian: [0, 1, 3, 5, 6, 8, 10],
  majpent: [0, 2, 4, 7, 9],
  minpent: [0, 3, 5, 7, 10],
  blues: [0, 3, 5, 6, 7, 10],
  phrygdom: [0, 1, 4, 5, 7, 8, 10],
  whole: [0, 2, 4, 6, 8, 10],
};

/** Whole and half steps, as a beginner's book gives them. */
const STEP_PATTERNS: Record<string, string> = {
  major: "WWHWWWH",
  minor: "WHWWHWW",
  dorian: "WHWWWHW",
  phrygian: "HWWWHWW",
  lydian: "WWWHWWH",
  mixolydian: "WWHWWHW",
  locrian: "HWWHWWW",
  whole: "WWWWWW",
};

const CHORD_SEMITONES: Record<string, number[]> = {
  maj: [0, 4, 7],
  min: [0, 3, 7],
  dim: [0, 3, 6],
  aug: [0, 4, 8],
  sus2: [0, 2, 7],
  sus4: [0, 5, 7],
  "7": [0, 4, 7, 10],
  maj7: [0, 4, 7, 11],
  min7: [0, 3, 7, 10],
  m7b5: [0, 3, 6, 10],
  dim7: [0, 3, 6, 9],
  "6": [0, 4, 7, 9],
  min6: [0, 3, 7, 9],
  mMaj7: [0, 3, 7, 11],
  "maj7#5": [0, 4, 8, 11],
};

test("every scale and chord gives the semitones of its formula", () => {
  assert.deepEqual(SCALES.map((scale) => scale.id), Object.keys(SCALE_SEMITONES), "the scales listed");
  // Sorted: an object lists number-like names ("6", "7") first.
  assert.deepEqual(CHORDS.map((chord) => chord.id).sort(), Object.keys(CHORD_SEMITONES).sort(), "the chords listed");
  for (const scale of SCALES) {
    assert.deepEqual(semitones(scale.formula), SCALE_SEMITONES[scale.id], `${scale.id}: semitones`);
    assert.deepEqual(steps(scale.formula).reduce((a, b) => a + b, 0), 12, `${scale.id}: steps add up to an octave`);
    const pattern = STEP_PATTERNS[scale.id];
    if (pattern !== undefined) assert.deepEqual(steps(scale.formula).map((s) => (s === 2 ? "W" : s === 1 ? "H" : "?")).join(""), pattern, `${scale.id}: whole and half steps`);
    assert.ok(scale.name.length <= 10 && scale.full.length <= 18, `${scale.id}: its names fit the display`);
  }
  for (const chord of CHORDS) assert.deepEqual(semitones(chord.formula), CHORD_SEMITONES[chord.id], `${chord.id}: semitones`);
});

// ---------------------------------------------------------------- 2. scales that are other scales turned round

function rotated(of: number[], by: number): number[] {
  return of.map((_, at) => (of[(at + by) % of.length] - of[by] + 12) % 12);
}

const byId = (id: string): Kind => [...SCALES, ...CHORDS].find((kind) => kind.id === id) as Kind;
const MAJOR = SCALE_SEMITONES.major;
test("scales that are other scales turned round are the same formulas", () => {
  (["dorian", "phrygian", "lydian", "mixolydian", "minor", "locrian"] as const).forEach((id, at) => {
    assert.deepEqual(semitones(byId(id).formula), rotated(MAJOR, at + 1), `${id} is mode ${at + 2} of major`);
  });
  assert.deepEqual(semitones(byId("phrygdom").formula), rotated(SCALE_SEMITONES.harmonic, 4), "phrygian dominant is mode 5 of harmonic minor");
  assert.deepEqual(semitones(byId("minpent").formula), rotated(SCALE_SEMITONES.majpent, 4), "minor pentatonic is major pentatonic from its 5th note");
  assert.deepEqual(SCALE_SEMITONES.harmonic, SCALE_SEMITONES.minor.map((s, at) => (at === 6 ? s + 1 : s)), "harmonic minor is minor with a raised 7th");
  assert.deepEqual(SCALE_SEMITONES.melodic, SCALE_SEMITONES.minor.map((s, at) => (at >= 5 ? s + 1 : s)), "melodic minor is minor with raised 6th and 7th");
  assert.deepEqual(SCALE_SEMITONES.blues.filter((s) => s !== 6), SCALE_SEMITONES.minpent, "blues is minor pentatonic plus b5");
});

// ---------------------------------------------------------------- 3. spelling, as a theory book prints it

const PC: Record<string, number> = { C: 0, "C#": 1, Db: 1, D: 2, "D#": 3, Eb: 3, E: 4, F: 5, "F#": 6, Gb: 6, G: 7, "G#": 8, Ab: 8, A: 9, "A#": 10, Bb: 10, B: 11 };

const names = (notes: readonly Note[]): string => notes.map((note) => noteName(note)).join(" ");

/** "Db major: Db Eb F Gb Ab Bb C": the root's name says which piano key and which name the app must choose. */
const SPELLED: string[] = [
  "C major: C D E F G A B",
  "G major: G A B C D E F#",
  "D major: D E F# G A B C#",
  "A major: A B C# D E F# G#",
  "E major: E F# G# A B C# D#",
  "B major: B C# D# E F# G# A#",
  "F# major: F# G# A# B C# D# E#",
  "Db major: Db Eb F Gb Ab Bb C",
  "Ab major: Ab Bb C Db Eb F G",
  "Eb major: Eb F G Ab Bb C D",
  "Bb major: Bb C D Eb F G A",
  "F major: F G A Bb C D E",
  "A minor: A B C D E F G",
  "E minor: E F# G A B C D",
  "B minor: B C# D E F# G A",
  "F# minor: F# G# A B C# D E",
  "C# minor: C# D# E F# G# A B",
  "G# minor: G# A# B C# D# E F#",
  "Eb minor: Eb F Gb Ab Bb Cb Db",
  "Bb minor: Bb C Db Eb F Gb Ab",
  "F minor: F G Ab Bb C Db Eb",
  "C minor: C D Eb F G Ab Bb",
  "G minor: G A Bb C D Eb F",
  "D minor: D E F G A Bb C",
  "A harmonic: A B C D E F G#",
  "E harmonic: E F# G A B C D#",
  "C harmonic: C D Eb F G Ab B",
  "C# harmonic: C# D# E F# G# A B#",
  "G# harmonic: G# A# B C# D# E F##",
  "Bb harmonic: Bb C Db Eb F Gb A",
  "A melodic: A B C D E F# G#",
  "C melodic: C D Eb F G A B",
  "G# melodic: G# A# B C# D# E# F##",
  "D dorian: D E F G A B C",
  "C# dorian: C# D# E F# G# A# B",
  "Eb dorian: Eb F Gb Ab Bb C Db",
  "E phrygian: E F G A B C D",
  "F lydian: F G A B C D E",
  "Db lydian: Db Eb F G Ab Bb C",
  "G mixolydian: G A B C D E F",
  "Ab mixolydian: Ab Bb C Db Eb F Gb",
  "B locrian: B C D E F G A",
  "C majpent: C D E G A",
  "F# majpent: F# G# A# C# D#",
  "A minpent: A C D E G",
  "C# minpent: C# E F# G# B",
  "C blues: C Eb F Gb G Bb",
  "A blues: A C D Eb E G",
  "E blues: E G A Bb B D",
  "E phrygdom: E F G# A B C D",
  "C whole: C D E F# G# Bb",
  "C maj: C E G",
  "Db maj: Db F Ab",
  "F# maj: F# A# C#",
  "Ab maj: Ab C Eb",
  "Bb maj: Bb D F",
  "C# min: C# E G#",
  "Eb min: Eb Gb Bb",
  "F# min: F# A C#",
  "G# min: G# B D#",
  "Bb min: Bb Db F",
  "B dim: B D F",
  "C# dim: C# E G",
  "C aug: C E G#",
  "Ab aug: Ab C E",
  "E aug: E G# B#",
  "C sus2: C D G",
  "C sus4: C F G",
  "G 7: G B D F",
  "Db 7: Db F Ab Cb",
  "F maj7: F A C E",
  "Db maj7: Db F Ab C",
  "D min7: D F A C",
  "C# min7: C# E G# B",
  "B m7b5: B D F A",
  "C dim7: C Eb Gb Bbb",
  "C# dim7: C# E G Bb",
  "C 6: C E G A",
  "A min6: A C E F#",
  "A mMaj7: A C E G#",
  "C maj7#5: C E G# B",
  "Eb maj7#5: Eb G B D",
];
test("spelling matches what a theory book prints", () => {
  for (const line of SPELLED) {
    const [head, notes] = line.split(": ");
    const [root, id] = head.split(" ");
    assert.deepEqual(names(spell(PC[root], byId(id))), notes, line);
  }
});

// ---------------------------------------------------------------- 4. every root, every kind

const dump: unknown[] = [];
test("every root and kind: pitch classes, names, letters, lights and voicings", () => {
  for (let pc = 0; pc < 12; pc += 1) {
    for (const kind of [...SCALES, ...CHORDS]) {
      const isScale = SCALES.some((scale) => scale === kind);
      const notes = spell(pc, kind);
      const what = `${noteName(notes[0])} ${kind.id}`;
      const want = (isScale ? SCALE_SEMITONES : CHORD_SEMITONES)[kind.id];
      assert.deepEqual(notes.map((note) => note.pc), want.map((s) => (pc + s) % 12), `${what}: pitch classes`);
      // Each name, read back on its own, is the right piano key.
      const NATURAL = [0, 2, 4, 5, 7, 9, 11];
      assert.deepEqual(notes.map((note) => (NATURAL[note.letter] + note.alter + 12) % 12), notes.map((note) => note.pc), `${what}: every name is its key`);
      assert.deepEqual(notes.map((note) => (note.letter - notes[0].letter + 7) % 7), degrees(kind.formula).map((d) => d.step - 1), `${what}: letters follow the degrees`);
      assert.ok(notes.every((note) => Math.abs(note.alter) <= 2), `${what}: nothing beyond a double sharp or flat`);
      if (degrees(kind.formula).length === 7) assert.deepEqual(new Set(notes.map((note) => note.letter)).size, 7, `${what}: seven different letters`);
      // The root's name is the one that spells the kind (or the kind it is named by) more simply.
      const root = rootOf(pc, kind);
      const by = kind.rootBy ?? kind.formula;
      for (const other of [{ letter: (root.letter + 1) % 7, alter: root.alter - 2 }, { letter: (root.letter + 6) % 7, alter: root.alter + 2 }]) {
        if (root.alter === 0 || Math.abs(other.alter) !== 1) continue;
        assert.ok(accidentals(spellFrom(root, by)) <= accidentals(spellFrom({ ...other, pc }, by)), `${what}: the other name for the root is no simpler`);
      }
      assert.ok([0, 2, 4, 5, 7, 9, 11].indexOf(pc) < 0 || root.alter === 0, `${what}: a white-key root has its plain name`);

      if (isScale) {
        const lights = scaleLights(notes);
        assert.deepEqual(lights.length, KEYS, `${what}: one light per key`);
        assert.ok(lights.every((light, key) => (light !== 0) === want.includes((key - pc + 24) % 12)), `${what}: lit keys are the scale's`);
        assert.ok(lights.every((light, key) => (light === 2) === (key % 12 === pc)), `${what}: the roots are marked`);
        const run = scaleRun(notes);
        assert.deepEqual(run, [...want.map((s) => pc + s), pc + 12], `${what}: the run, root to root`);
        assert.ok(run.every((key) => key >= 0 && key < KEYS), `${what}: the run stays on the keyboard`);
      } else {
        for (let inversion = 0; inversion < notes.length; inversion += 1) {
          const keys = voicing(notes, inversion);
          const where = `${what}, inversion ${inversion}`;
          assert.ok(keys.every((key) => key >= 0 && key < KEYS), `${where}: on the keyboard`);
          assert.ok(keys[0] < 12, `${where}: lowest note in the left octave`);
          assert.ok(keys.every((key, at) => at === 0 || key > keys[at - 1]), `${where}: rising`);
          assert.ok(keys[keys.length - 1] - keys[0] < 12, `${where}: no wider than an octave`);
          assert.deepEqual(keys[0] % 12, notes[inversion].pc, `${where}: the bass`);
          assert.deepEqual(keys.map((key) => key % 12).sort((a, b) => a - b), notes.map((note) => note.pc).sort((a, b) => a - b), `${where}: the chord's notes, each once`);
          const lights = chordLights(notes, keys);
          assert.deepEqual(lights.filter((light) => light !== 0).length, notes.length, `${where}: as many lights as notes`);
          assert.deepEqual(lights.filter((light) => light === 2).length, 1, `${where}: one root`);
        }
        assert.deepEqual(chordOf(notes)?.id, kind.id, `${what}: named back from its notes`);
      }
      dump.push({ type: isScale ? "scale" : "chord", pc, id: kind.id, formula: kind.formula, names: notes.map((note) => noteName(note)) });
    }
  }
});

// Fixed names: one per piano key.
test("fixed names use sharps or flats on every key", () => {
  assert.deepEqual(spell(3, byId("maj")).map((note) => noteName(note, "sharps")).join(" "), "D# G A#", "sharps");
  assert.deepEqual(spell(6, byId("major")).map((note) => noteName(note, "flats")).join(" "), "Gb Ab Bb B Db Eb F", "flats");
});

// ---------------------------------------------------------------- 5. the chords of a key

function chordsOf(root: string, id: string, size: 3 | 4): string {
  const notes = spell(PC[root], byId(id));
  return [0, 1, 2, 3, 4, 5, 6].map((step) => {
    const chord = keyChord(notes, step, size);
    return chord === undefined ? "?" : `${chord.numeral}:${chordSymbol(chord, "key")}`;
  }).join(" ");
}

test("the chords of a key, written out with numerals and symbols", () => {
  assert.deepEqual(chordsOf("C", "major", 3), "I:C ii:Dm iii:Em IV:F V:G vi:Am vii:Bdim", "C major, triads");
  assert.deepEqual(chordsOf("C", "major", 4), "I:Cmaj7 ii:Dm7 iii:Em7 IV:Fmaj7 V:G7 vi:Am7 vii:Bm7b5", "C major, sevenths");
  assert.deepEqual(chordsOf("A", "minor", 3), "i:Am ii:Bdim III:C iv:Dm v:Em VI:F VII:G", "A minor, triads");
  assert.deepEqual(chordsOf("A", "minor", 4), "i:Am7 ii:Bm7b5 III:Cmaj7 iv:Dm7 v:Em7 VI:Fmaj7 VII:G7", "A minor, sevenths");
  assert.deepEqual(chordsOf("A", "harmonic", 3), "i:Am ii:Bdim III:Caug iv:Dm V:E VI:F vii:G#dim", "A harmonic minor, triads");
  assert.deepEqual(chordsOf("A", "harmonic", 4), "i:AmM7 ii:Bm7b5 III:C+M7 iv:Dm7 V:E7 VI:Fmaj7 vii:G#dim7", "A harmonic minor, sevenths");
  assert.deepEqual(chordsOf("A", "melodic", 4), "i:AmM7 ii:Bm7 III:C+M7 IV:D7 V:E7 vi:F#m7b5 vii:G#m7b5", "A melodic minor, sevenths");
  assert.deepEqual(chordsOf("D", "dorian", 3), "i:Dm ii:Em III:F IV:G v:Am vi:Bdim VII:C", "D dorian, triads");
  assert.deepEqual(chordsOf("G", "mixolydian", 3), "I:G ii:Am iii:Bdim IV:C v:Dm vi:Em VII:F", "G mixolydian, triads");
  assert.deepEqual(chordsOf("Eb", "major", 3), "I:Eb ii:Fm iii:Gm IV:Ab V:Bb vi:Cm vii:Ddim", "Eb major, triads");
  assert.deepEqual(chordsOf("F#", "minor", 3), "i:F#m ii:G#dim III:A iv:Bm v:C#m VI:D VII:E", "F# minor, triads");
  assert.deepEqual(chordsOf("E", "phrygdom", 3), "I:E II:F iii:G#dim iv:Am v:Bdim VI:Caug vii:Dm", "E phrygian dominant, triads");
});

test("every key's chords are stacked in thirds from the scale's own notes", () => {
  for (let pc = 0; pc < 12; pc += 1) {
    for (const scale of SCALES) {
      assert.deepEqual(hasChords(scale), SCALE_SEMITONES[scale.id].length === 7, `${scale.id}: has chords of its own`);
      if (!hasChords(scale)) continue;
      const notes = spell(pc, scale);
      for (let step = 0; step < 7; step += 1) {
        for (const size of [3, 4] as const) {
          const chord = keyChord(notes, step, size);
          const what = `${noteName(notes[0])} ${scale.id}, chord ${step + 1} of ${size} notes`;
          assert.ok(chord !== undefined, `${what}: has a name`);
          if (chord === undefined) continue;
          assert.ok(chord.notes.every((note) => notes.includes(note)), `${what}: made of the scale's notes`);
          assert.deepEqual(chord.notes.map((note) => (note.letter - chord.notes[0].letter + 7) % 7), [0, 2, 4, 6].slice(0, size), `${what}: stacked in thirds`);
          const keys = voicing(chord.notes, 0);
          assert.ok(keys.every((key) => key >= 0 && key < KEYS), `${what}: fits the keyboard`);
          dump.push({ type: "keychord", pc, id: scale.id, step, size, symbol: chordSymbol(chord, "key"), numeral: chord.numeral, names: chord.notes.map((note) => noteName(note)) });
        }
      }
    }
  }
});

// ---------------------------------------------------------------- 6. the line about a scale

const about = (root: string, id: string): string => {
  const scale = SCALES.find((each) => each.id === id);
  return scale === undefined ? "?" : aboutScale(scale, spell(PC[root], scale), "key");
};
test("the line about a scale names the scale it shares its notes with", () => {
  assert.deepEqual(about("C", "major"), "Same notes as A minor", "about C major");
  assert.deepEqual(about("A", "minor"), "Same notes as C major", "about A minor");
  assert.deepEqual(about("D", "dorian"), "Same notes as C major", "about D dorian");
  assert.deepEqual(about("E", "phrygian"), "Same notes as C major", "about E phrygian");
  assert.deepEqual(about("F", "lydian"), "Same notes as C major", "about F lydian");
  assert.deepEqual(about("G", "mixolydian"), "Same notes as C major", "about G mixolydian");
  assert.deepEqual(about("B", "locrian"), "Same notes as C major", "about B locrian");
  assert.deepEqual(about("C#", "dorian"), "Same notes as B major", "about C# dorian");
  assert.deepEqual(about("E", "phrygdom"), "Mode 5 of A harm minor", "about E phrygian dominant");
});

after(() => {
  const file = process.env.KEYS_THEORY_DUMP;
  if (file !== undefined) writeFileSync(file, JSON.stringify(dump));
});

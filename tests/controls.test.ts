// Plays out the controls (src/controls.ts) and the saved data (src/store.ts) without a BUSY Bar: every control on
// every page, Back's path through the pages, a chord opened from every chord of every key keeping the key's names,
// and saved data read back, including saved data gone wrong.
//
//   Run: npm test
//
// Runs under Node 24, which reads TypeScript as it is (the one inside BUSY Bar Emulator will do).
import assert from "node:assert/strict";
import { test } from "node:test";
import { back, backTarget, canFocus, holdStart, holdsStart, isEmpty, pressOk, settle, turn, type Outcome } from "../src/controls.ts";
import { saveDelay } from "../src/throttle.ts";
import { CHORD_PAGE, KEY_PAGE, PAGE_WORD, SCALE_PAGE, freshState, picture, playOrder } from "../src/model.ts";
import { loadState, saveState } from "../src/store.ts";
import { CHORDS, SCALES, hasChords, keyChord, noteName, spell } from "../src/theory.ts";

const changed = (newPage = false): Outcome => ({ kind: "changed", newPage });
const scaleIndex = (id: string): number => SCALES.findIndex((scale) => scale.id === id);
const chordIndex = (id: string): number => CHORDS.findIndex((chord) => chord.id === id);

// ---------------------------------------------------------------- the wheel and the line

test("the wheel turns the root, the kind and the page, and OK moves the line", () => {
  const state = freshState();
  assert.deepEqual(turn(state, 3), changed(), "turn the root");
  assert.deepEqual(state.root, 3, "the scale's root moved");
  assert.deepEqual(state.chordRoot, 3, "the chord's root follows it");
  assert.deepEqual([pressOk(state), state.focus[SCALE_PAGE]], [changed(), 1], "OK: the line goes to the kind");
  turn(state, 4);
  assert.deepEqual(SCALES[state.scale].id, "dorian", "turn the scale");
  assert.deepEqual([pressOk(state), state.focus[SCALE_PAGE]], [changed(), PAGE_WORD], "OK: the line goes to the page's name");
  assert.deepEqual([pressOk(state), state.focus[SCALE_PAGE]], [changed(), 0], "OK: and round to the root");
  state.focus[SCALE_PAGE] = PAGE_WORD;
  assert.deepEqual([turn(state, 1), state.page], [changed(true), CHORD_PAGE], "turn on the page's name: CHORD");
  assert.deepEqual(state.focus[CHORD_PAGE], PAGE_WORD, "the line stays on the page's name");
  turn(state, 1);
  assert.deepEqual(state.page, KEY_PAGE, "then KEY");
  turn(state, 1);
  assert.deepEqual(state.page, SCALE_PAGE, "then round to SCALE");
  turn(state, -1);
  assert.deepEqual(state.page, KEY_PAGE, "and back the other way to KEY");
  turn(state, -13);
  assert.deepEqual(state.page, CHORD_PAGE, "a large turn stays on the pages");
});

test("on the CHORD page the wheel sets the chord's own root and keeps its inversion valid", () => {
  const state = freshState();
  state.page = CHORD_PAGE;
  turn(state, 2);
  assert.deepEqual([state.chordRoot, state.root], [2, 0], "on CHORD the root is the chord's own");
  state.focus[CHORD_PAGE] = 1;
  state.chord = chordIndex("maj7");
  state.inversion = 3;
  turn(state, -1);
  assert.deepEqual([CHORDS[state.chord].id, state.inversion], ["7", 3], "a chord of three notes drops the third inversion");
  state.chord = chordIndex("maj7");
  turn(state, -6);
  assert.deepEqual([CHORDS[state.chord].id, state.inversion], ["min", 0], "to a triad: root position");
  turn(state, -100);
  assert.deepEqual(state.chord >= 0 && state.chord < CHORDS.length, true, "a large turn stays on the chords");
});

// ---------------------------------------------------------------- Start held, and Back

test("Start held and Back walk through the pages", () => {
  const state = freshState();
  assert.deepEqual([holdsStart(state), holdStart(state)], [false, { kind: "refused" }], "hold Start does nothing of its own on SCALE (it plays, as a press does)");
  state.page = CHORD_PAGE;
  const inversions = [1, 2, 0].map(() => (holdStart(state), state.inversion));
  assert.deepEqual(inversions, [1, 2, 0], "hold Start on CHORD: the inversions of a triad, round again");
  assert.deepEqual([back(state), state.page], [changed(true), SCALE_PAGE], "Back from CHORD: SCALE");
  assert.deepEqual(back(state), { kind: "leave" }, "Back from SCALE: leave");
  state.page = KEY_PAGE;
  assert.deepEqual([back(state), state.page], [changed(true), SCALE_PAGE], "Back from KEY: SCALE");
  assert.deepEqual(backTarget(state), "LEAVE", "the help line: Back leaves from SCALE");
  state.page = CHORD_PAGE;
  assert.deepEqual([backTarget(state), holdsStart(state)], ["SCALE", true], "the help line: Back from CHORD names SCALE");
  state.backTo = KEY_PAGE;
  assert.deepEqual(backTarget(state), "KEY", "the help line: a chord opened from KEY goes back to KEY");
  state.page = KEY_PAGE;
  assert.deepEqual([backTarget(state), holdsStart(state)], ["SCALE", true], "the help line: Back from KEY names SCALE");
});

// ---------------------------------------------------------------- saving: the first change at once, then every 2 s

test("saving goes at once the first time, then waits out the two seconds", () => {
  assert.deepEqual(saveDelay(5000, -2000, 2000), 0, "never saved: at once");
  assert.deepEqual(saveDelay(5000, 3000, 2000), 0, "saved 2 s ago: at once");
  assert.deepEqual(saveDelay(5000, 4500, 2000), 1500, "saved 0.5 s ago: in 1.5 s");
  assert.deepEqual(saveDelay(5000, 5000, 2000), 2000, "saved this moment: in 2 s");
});

test("a chord opened from KEY by holding Start returns to KEY on Back", () => {
  // C major, chord ii with four notes: Dm7, opened on the CHORD page and back.
  const state = freshState();
  state.page = KEY_PAGE;
  state.step = 1;
  state.four = true;
  assert.deepEqual([holdStart(state), state.page], [changed(true), CHORD_PAGE], "hold Start on KEY opens the chord");
  const shown = picture(state, "key");
  assert.deepEqual(`${shown.root} ${shown.kind}`, "D min7", "it is Dm7");
  assert.deepEqual([back(state), state.page], [changed(true), KEY_PAGE], "Back returns to KEY");
  assert.deepEqual([state.root, SCALES[state.scale].id, state.step, state.four], [0, "major", 1, true], "the key is as it was");
  assert.deepEqual([back(state), state.page], [changed(true), SCALE_PAGE], "and Back from KEY goes to SCALE");
});

// ---------------------------------------------------------------- a chord from a key keeps the key's names

test("a chord opened from every chord of every key keeps the key's names", () => {
  for (let root = 0; root < 12; root += 1) {
    for (let scale = 0; scale < SCALES.length; scale += 1) {
      if (!hasChords(SCALES[scale])) continue;
      const keyNotes = spell(root, SCALES[scale]);
      for (let step = 0; step < 7; step += 1) {
        for (const four of [false, true]) {
          const state = freshState();
          Object.assign(state, { page: KEY_PAGE, root, chordRoot: root, scale, step, four });
          const chord = keyChord(keyNotes, step, four ? 4 : 3);
          const what = `${noteName(keyNotes[0])} ${SCALES[scale].id}, chord ${step + 1}${four ? " of four" : ""}`;
          holdStart(state);
          const shown = picture(state, "key");
          assert.deepEqual(shown.notes, chord?.notes.map((note) => noteName(note)), `${what}: opened with the key's names`);
          assert.deepEqual(CHORDS[state.chord], chord?.kind, `${what}: as its own chord`);
          // Dialling the chord's root on its own: named by its kind again.
          state.focus[CHORD_PAGE] = 0;
          turn(state, 12);
          assert.deepEqual(state.chordSpelling, null, `${what}: dialled, named by its kind`);
        }
      }
    }
  }
});

// ---------------------------------------------------------------- the KEY page of a scale without chords

test("the KEY page of a scale without chords is empty and refuses presses", () => {
  const state = freshState();
  Object.assign(state, { page: KEY_PAGE, scale: scaleIndex("blues"), focus: [0, 0, 0] });
  settle(state);
  assert.deepEqual(isEmpty(state), true, "empty KEY page");
  assert.deepEqual([state.focus[KEY_PAGE], canFocus(state, 0), canFocus(state, 1)], [PAGE_WORD, false, false], "only the page's name for the line");
  assert.deepEqual(pressOk(state), { kind: "refused" }, "a press is refused");
  assert.deepEqual(holdStart(state), { kind: "refused" }, "hold Start is refused");
  assert.deepEqual([turn(state, 1), state.page], [changed(true), SCALE_PAGE], "turning still changes page");
});

// ---------------------------------------------------------------- saved data

const memory = new Map<string, string>();
Object.assign(globalThis, {
  localStorage: {
    getItem: (key: string): string | null => memory.get(key) ?? null,
    setItem: (key: string, value: string): void => void memory.set(key, value),
  },
});

test("saved data reads back the same, and saved data gone wrong is put right", () => {
  const state = freshState();
  Object.assign(state, { page: CHORD_PAGE, root: 6, scale: scaleIndex("major"), step: 6, focus: [2, 1, 0] });
  state.page = KEY_PAGE;
  holdStart(state);
  holdStart(state);
  saveState(state);
  const loaded = loadState();
  assert.deepEqual({ ...loaded, backTo: state.backTo }, state, "saved and read back");
  assert.deepEqual(picture(loaded, "key").notes, picture(state, "key").notes, "the chord keeps its names across a launch");
  assert.deepEqual(`${picture(loaded, "key").root} ${picture(loaded, "key").slash}`, "E# /G#", "F# major's vii opened: E# dim, first inversion");

  memory.set("state", JSON.stringify({ page: 9, root: -4, scale: "nonsense", chord: "maj7", inversion: 7, focus: "x", chordSpelling: { letter: 1, alter: 9 } }));
  const repaired = loadState();
  assert.deepEqual([repaired.page, repaired.root, repaired.scale, CHORDS[repaired.chord].id, repaired.inversion, repaired.focus, repaired.chordSpelling], [0, 0, 0, "maj7", 0, [0, 0, 0], null], "saved data gone wrong is put right");
  memory.set("state", "{not json");
  assert.deepEqual(loadState(), freshState(), "unreadable saved data gives a fresh start");
});

// ---------------------------------------------------------------- Start/Pause plays up, Hold OK plays down

test("Start/Pause plays a scale or chord up and Hold OK plays it down", () => {
  const state = freshState();
  state.root = 2;
  state.scale = scaleIndex("dorian");
  const shown = picture(state, "key");
  const up = playOrder(shown.play.length, false).map((at) => shown.playNames[at]);
  const down = playOrder(shown.play.length, true).map((at) => shown.playNames[at]);
  assert.deepEqual(up, ["D", "E", "F", "G", "A", "B", "C", "D"], "Start/Pause plays D Dorian up, root to root");
  assert.deepEqual(down, ["D", "C", "B", "A", "G", "F", "E", "D"], "Hold OK plays it down, from the top root");
  const keysDown = playOrder(shown.play.length, true).map((at) => shown.play[at]);
  assert.deepEqual(keysDown, [...shown.play].reverse(), "down is the same keys, highest first");
  state.page = CHORD_PAGE;
  state.chordRoot = 0;
  state.chord = chordIndex("7");
  state.inversion = 1;
  const chord = picture(state, "key");
  assert.deepEqual(playOrder(chord.play.length, true).map((at) => chord.playNames[at]), ["C", "Bb", "G", "E"], "a chord's notes, down from the highest");
  assert.deepEqual(playOrder(0, true), [], "nothing lit, nothing played");
});

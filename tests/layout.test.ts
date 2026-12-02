// Checks that everything the app can show fits where it is put: on every page, for every root, scale, chord,
// inversion and way of naming notes, the front display's words stop short of the page's name, and the back
// display's lines fit their room.
//
//   Run: npm test
//
// Runs under Node 24, such as the one inside BUSY Bar Emulator; it does not touch a BUSY Bar.
import assert from "node:assert/strict";
import { test } from "node:test";
import { canFocus } from "../src/controls.ts";
import { LEFT, frontWords } from "../src/layout.ts";
import { CHORD_PAGE, KEY_PAGE, PAGE_NAMES, PAGE_WORD, SCALE_PAGE, freshState, picture, type Picture, type State } from "../src/model.ts";
import { CHORDS, SCALES, noteName, spell, type Naming } from "../src/theory.ts";
import { BIG_WIDTH, PIANO_LEFT, bigKeyMiddle, bigPianoPicture, isBlack, pianoPicture } from "../src/piano.ts";
import { BUTTON_BLUE } from "../src/buttons.ts";
import { HINTS, HINT_ROOM, HINT_TEXT_X, NOTES_X, back, hintFront } from "../src/views.ts";
import { smallWidth, tinyWidth } from "../src/widths.ts";

const scaleIndex = (id: string): number => SCALES.findIndex((scale) => scale.id === id);

/** The first column of each page's name: it is drawn in the tiny font with its right edge at the display's. */
const PAGE_STARTS: readonly number[] = [52, 51, 57];
/** The back display: a line of words, its right edge (the status bar starts after it), and the KEY page's columns. */
const BACK_LINE = 144;
const BACK_RIGHT = 146;
/** The large piano's left edge on the back display. */
const PIANO_X = 2;
const KEY_COLUMNS: readonly number[] = [66, 62];

/** The words a line can be under, as [first column, last column], for each focus. */
function spans(shown: Picture, focus: number): [number, number] {
  const { words, pageX } = frontWords(shown, focus);
  const at = (id: string): [number, number] => {
    const word = words.find((each) => each.id === id);
    return word === undefined ? [-1, -1] : [word.x, word.x + smallWidth(word.text) - 2];
  };
  if (focus === PAGE_WORD) return [pageX, pageX + tinyWidth(PAGE_NAMES[shown.page]) - 2];
  return focus === 1 ? at("kind") : at(shown.page === KEY_PAGE ? "num" : "root");
}

const COLORS = { off: "#111111", note: "#222222", root: "#333333", inKey: "#444444", sounding: "#555555" };
const WHITE_SEMITONES = [0, 2, 4, 5, 7, 9, 11];

/** The middle pixel of each key's lit part, and one pixel of its edge, read back from the piano picture. */
function keyPixels(shown: Picture): { middle: string; edge: string }[] {
  const rows = pianoPicture(shown.lights, [], COLORS).split("\n").slice(8);
  const pixels: { middle: string; edge: string }[] = [];
  for (let key = 0; key < 24; key += 1) {
    const pc = key % 12;
    const white = WHITE_SEMITONES.indexOf(pc);
    if (white >= 0) {
      const x = PIANO_LEFT + (7 * Math.floor(key / 12) + white) * 5;
      pixels.push({ middle: rows[6][x + 1], edge: rows[5][x] });
    } else {
      const x = PIANO_LEFT + (7 * Math.floor(key / 12) + WHITE_SEMITONES.indexOf(pc - 1)) * 5 + 3;
      pixels.push({ middle: rows[2][x + 1], edge: rows[0][x] });
    }
  }
  return pixels;
}

/** The middle pixel of each key's lit part, and one of its edge, read back from the back display's piano. */
function bigKeyPixels(shown: Picture): { middle: string; edge: string; rows: string[] } [] {
  const rows = bigPianoPicture(shown.lights, { off: "#111111", note: "#222222", root: "#333333" }).split("\n").slice(6);
  const pixels: { middle: string; edge: string; rows: string[] }[] = [];
  for (let key = 0; key < 24; key += 1) {
    const x = bigKeyMiddle(key);
    pixels.push(isBlack(key) ? { middle: rows[4][x], edge: rows[0][x], rows } : { middle: rows[12][x], edge: rows[10][x], rows });
  }
  return pixels;
}

/** The degrees by the back display's piano: over the black keys and under the white ones, none touching another. */
function checkDegrees(shown: Picture, what: string): void {
  assert.ok(shown.keyMarks.length === 24, `${what}: a degree for each key`);
  shown.lights.forEach((light, key) => {
    const lit = light === 1 || light === 2;
    assert.ok(lit === (shown.keyMarks[key] !== ""), `${what}: key ${key} has a degree only if lit`);
    if (light === 2) assert.ok(shown.keyMarks[key] === "1", `${what}: the root's degree is 1`);
  });
  for (const black of [true, false]) {
    const placed = shown.keyMarks
      .map((mark, key) => ({ mark, key, x: PIANO_X + bigKeyMiddle(key), ink: smallWidth(mark) - 1 }))
      .filter((each) => each.mark !== "" && isBlack(each.key) === black);
    placed.forEach((each, at) => {
      assert.ok(each.x - each.ink / 2 >= 0 && each.x + each.ink / 2 <= BACK_RIGHT, `${what}: "${each.mark}" stays on the display`);
      if (at > 0) {
        const before = placed[at - 1];
        assert.ok(each.x - before.x >= Math.ceil((before.ink + each.ink) / 2) + 1, `${what}: "${before.mark}" and "${each.mark}" do not touch`);
      }
    });
  }
  assert.ok(NOTES_X + smallWidth(shown.notes.join("  ")) <= BACK_RIGHT, `${what}: the notes' names fit their line`);
}

function check(state: State, shown: Picture, what: string): void {
  // The root is told apart by shape too: hollow (a dark middle) where every other lit key is solid.
  keyPixels(shown).forEach(({ middle, edge }, key) => {
    const light = shown.lights[key];
    if (light === 2) assert.ok(middle === "." && edge === "r", `${what}: root key ${key} is hollow`);
    else if (light === 1 || light === 3) assert.ok(middle !== "." && middle === edge, `${what}: lit key ${key} is solid`);
  });
  assert.ok(frontWords(shown, 0).pageX === PAGE_STARTS[shown.page], `${what}: PAGE_STARTS agrees with the page's name`);
  for (const focus of [0, 1, 2]) {
    if (!canFocus(state, focus)) continue;
    const { words, line, end } = frontWords(shown, focus);
    assert.ok(end < PAGE_STARTS[shown.page] - 1, `${what}: the words leave a gap before ${PAGE_NAMES[shown.page]} (they end at ${end})`);
    assert.ok(words.every((word) => word.x >= LEFT), `${what}: no word starts left of the piano`);
    assert.ok(words.every((word, at) => at === 0 || word.x >= words[at - 1].x + smallWidth(words[at - 1].text) - 1), `${what}: words follow one another`);
    // The line is under the word it is for: it covers the word's middle, sticks out at most two columns either
    // side, and stays on the display.
    const [first, last] = spans(shown, focus);
    const middle = Math.floor((first + last) / 2);
    assert.ok(line.width >= 3 && line.x <= middle && line.x + line.width - 1 >= middle && line.x >= first - 2 && line.x + line.width - 1 <= last + 2 && line.x >= 0 && line.x + line.width <= 72, `${what}, word ${focus}: the line (${line.x}+${line.width}) is under its word (${first}..${last})`);
  }
  assert.ok(shown.empty === (!canFocus(state, 0) && !canFocus(state, 1)), `${what}: an empty page has only its name to be under`);
  assert.ok(shown.lights.length === 24, `${what}: one light per key`);
  assert.ok(shown.empty === (shown.play.length === 0), `${what}: something to play`);
  assert.ok(shown.play.every((key) => shown.lights[key] === 1 || shown.lights[key] === 2), `${what}: only lit keys are played`);
  assert.ok(shown.playNames.length === shown.play.length && shown.playNames.every((name) => name.length > 0), `${what}: a name for every note played`);
  // While a note plays its name stands at the top right in the small font, with a column's gap after the words.
  const wordsEnd = frontWords(shown, 0).end;
  assert.ok(shown.playNames.every((name) => 72 - smallWidth(name) > wordsEnd + 1), `${what}: a playing note's name clears the words`);
  assert.ok(shown.page === KEY_PAGE || shown.lights.every((light) => light !== 3), `${what}: the dim light is only on the KEY page`);
  if (shown.page !== KEY_PAGE) {
    assert.ok(shown.notes.length <= 7 && shown.notes.length === shown.marks.length, `${what}: a degree for every note`);
    checkDegrees(shown, what);
    // The back display's piano: every row as wide as the picture, the root hollow, every other lit key solid.
    const pixels = bigKeyPixels(shown);
    assert.ok(pixels[0].rows.length === 16 && pixels[0].rows.every((row) => row.length === BIG_WIDTH), `${what}: the large piano's rows are ${BIG_WIDTH} wide`);
    pixels.forEach(({ middle, edge }, key) => {
      const light = shown.lights[key];
      if (light === 2) assert.ok(middle === "." && edge === "r", `${what}: large root key ${key} is hollow`);
      else if (light === 1) assert.ok(middle === "n" && edge === "n", `${what}: large lit key ${key} is solid`);
      else assert.ok(middle === (isBlack(key) ? "." : "w"), `${what}: large unlit key ${key} is unlit`);
    });
  }
  for (const text of shown.info) assert.ok(smallWidth(text) <= BACK_LINE, `${what}: "${text}" fits a line (${smallWidth(text)})`);
  shown.chords.forEach((chord, at) => assert.ok(smallWidth(chord) <= KEY_COLUMNS[at < 4 ? 0 : 1], `${what}: "${chord}" fits its column`));
}

test("everything every page can show fits where it is put, for every root, scale, chord, inversion and naming", () => {
  for (const naming of ["key", "sharps", "flats"] as Naming[]) {
    for (let root = 0; root < 12; root += 1) {
      const state = freshState();
      state.root = root;
      for (let scale = 0; scale < SCALES.length; scale += 1) {
        state.scale = scale;
        state.page = SCALE_PAGE;
        check(state, picture(state, naming), `${naming}, scale ${root} ${SCALES[scale].id}`);
        state.page = KEY_PAGE;
        const scaleKeys = spell(root, SCALES[scale]).map((note) => note.pc);
        for (let step = 0; step < 7; step += 1) {
          for (const four of [false, true]) {
            state.step = step;
            state.four = four;
            const what = `${naming}, key ${root} ${SCALES[scale].id}, chord ${step + 1}${four ? " of four" : ""}`;
            const shown = picture(state, naming);
            check(state, shown, what);
            if (shown.empty) continue;
            // Every key of the scale is lit, brightly in the chord, dimly outside it; nothing else is.
            assert.ok(shown.lights.every((light, key) => (light !== 0) === scaleKeys.includes(key % 12)), `${what}: lit keys are the key's`);
            assert.ok(shown.lights.filter((light) => light === 1 || light === 2).length === (four ? 4 : 3), `${what}: the chord is bright`);
          }
        }
      }
      state.page = CHORD_PAGE;
      // The chord's root is its own: dialled away from the scale's, the scale's stays put.
      state.chordRoot = root;
      state.root = (root + 5) % 12;
      for (let chord = 0; chord < CHORDS.length; chord += 1) {
        for (let inversion = 0; inversion < 4; inversion += 1) {
          state.chord = chord;
          state.inversion = inversion;
          const what = `${naming}, chord ${root} ${CHORDS[chord].id}, inversion ${inversion}`;
          const shown = picture(state, naming);
          check(state, shown, what);
          assert.ok(shown.root === noteName(spell(root, CHORDS[chord])[0], naming), `${what}: on the chord's own root`);
        }
      }
    }
  }
});

// The back display's help lines, on every page and for everything Back does (leave, or the page it goes back to):
// small capitals within the line, in the shared format (Start/Pause first, pairs three spaces apart, Back named
// last), the last a pixel above the edge.
test("the back display's help lines fit their line and follow the shared format on every page", () => {
  for (const page of [SCALE_PAGE, CHORD_PAGE, KEY_PAGE]) {
    for (const backWord of ["LEAVE", ...PAGE_NAMES]) {
      for (const scale of [scaleIndex("major"), scaleIndex("blues")]) {
        const state = freshState();
        state.page = page;
        state.scale = scale;
        const shown = picture(state, "key");
        const lines = back(shown, backWord).filter((element) => element.id.startsWith("b_h"));
        const texts = lines.map((element) => (element.type === "text" ? element.text : ""));
        const what = `page ${page}${shown.empty ? " (empty)" : ""}, Back ${backWord}`;
        for (const element of lines) {
          if (element.type !== "text") continue;
          assert.ok(element.font === "small", `help line "${element.text}" is small (${element.font})`);
          assert.ok(smallWidth(element.text) <= BACK_LINE, `help line "${element.text}" fits a line (${smallWidth(element.text)})`);
          assert.ok(element.text === element.text.toUpperCase(), `help line "${element.text}" is in capitals`);
        }
        assert.ok(shown.empty || texts[0].startsWith("START: PLAY"), `${what}: Start/Pause comes first`);
        assert.ok(texts[texts.length - 1].endsWith(`BACK: ${backWord}`), `${what}: Back is named last`);
        assert.ok(texts.every((text) => !/[^ ]  [^ ]|    /.test(text)), `${what}: pairs three spaces apart`);
        const last = lines[lines.length - 1];
        assert.ok(last.type === "text" && last.y === 72, `${what}: the last line ends a pixel above the edge`);
      }
    }
  }
});

// The first launch's cards: the control and what it does fit beside the button's picture, at most 56 px each (x 15
// to x 70, leaving the 1 px right margin). smallWidth counts the gap after the last letter, so the letters end 1 px
// sooner.
test("the first launch's cards fit beside the button's picture", () => {
  assert.ok(HINT_ROOM === 56, "a card's words have 56 px");
  for (const [button, control, effect] of HINTS) {
    assert.ok(smallWidth(control) - 1 <= HINT_ROOM, `hint "${control}" fits (${smallWidth(control) - 1})`);
    assert.ok(smallWidth(effect) - 1 <= HINT_ROOM, `hint "${effect}" fits (${smallWidth(effect) - 1})`);
    // The picture fills the corner left of the words and stays on the display.
    const picture = hintFront(HINTS.findIndex((hint) => hint[0] === button))[0];
    const rows = picture.type === "xpmbitmap" ? String(picture.data).split("\n") : [];
    const [w, h] = (rows[1] ?? "0 0").split(" ").map(Number);
    assert.ok(picture.type === "xpmbitmap" && picture.id === "h_btn", `${button}: one button picture`);
    assert.ok(Number(picture.x) + w <= HINT_TEXT_X - 2 && Number(picture.y) + h <= 16, `${button}: picture left of the words (${w}x${h})`);
  }
});
// Button words: on every card, each control's name ("Turn", "OK", "Start", "Hold OK", "Hold Start") is drawn in button
// blue and the rest in the line's own colour, the parts side by side as one line would be.
const CONTROL_NAMES = ["Hold Start", "Hold OK", "Start", "OK", "Back", "Turn"];
test("on every card each control's name is drawn in button blue", () => {
  HINTS.forEach(([button, control, effect], card) => {
    const texts = hintFront(card).filter((e) => e.type === "text");
    for (const [id, line, own] of [["h0", control, "#FFFFFFFF"], ["h1", effect, "#FFFFFFB0"]] as const) {
      const parts = texts.filter((e) => e.id === id || e.id.startsWith(`${id}_`));
      const words = parts.map((e) => String(e.text));
      assert.ok(words.join(" ") === line, `${button} ${id}: the parts make the line ("${words.join("|")}")`);
      for (const part of parts) {
        const blue = CONTROL_NAMES.includes(String(part.text));
        assert.ok(part.color === (blue ? BUTTON_BLUE : own), `${button} ${id}: "${part.text}" in ${blue ? "button blue" : "its own colour"}`);
      }
      // Each part starts where the one before it ends, plus a space.
      for (let i = 1; i < parts.length; i += 1) {
        const want = Number(parts[i - 1].x) + smallWidth(`${parts[i - 1].text} `);
        assert.ok(parts[i].x === want, `${button} ${id}: "${parts[i].text}" follows on (${parts[i].x}, ${want})`);
      }
    }
    assert.ok(texts.some((e) => e.color === BUTTON_BLUE), `${button}: the control is named in blue`);
  });
});

// Every card is about a different control, and the held ones are amber.
test("every card is about a different control, and the held ones are amber", () => {
  assert.ok(new Set(HINTS.map((hint) => hint[0])).size === HINTS.length, "five cards, five pictures");
  for (const held of ["hold", "holdStart"] as const) {
    const picture = hintFront(HINTS.findIndex((hint) => hint[0] === held))[0];
    assert.ok(picture.type === "xpmbitmap" && picture.data.includes("#FFB020"), `${held} is amber`);
  }
});

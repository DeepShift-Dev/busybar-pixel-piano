// The piano on the front display: two octaves, C to B, as one small picture the BUSY Bar draws in a single piece.
//
// It is 8 rows high. A white key is 4 px wide with 1 px between keys; a black key is 3 px wide and takes the upper
// 5 rows. A lit key is a solid block of color: a black key all of it, a white key the 3 rows below the black keys,
// where the finger goes. That way a lit white key never runs into the lit black key beside it.
//
// The root is told apart by shape as well as by its orange: its keys are hollow, a ring of colour round a dark
// middle, where every other lit key is solid. Someone who cannot tell orange from aqua still finds the root.
import { LIGHT, type Light } from "./theory.ts";

/** The picture is as wide as the display; its first key starts here, and the words above line up with it. */
const WIDTH = 72;
export const PIANO_LEFT = 2;
const HEIGHT = 8;
const BLACK_ROWS = 5;
const WHITE_KEYS = 14;

/** The semitone each white key of an octave is, and whether a black key follows it. */
const WHITE_SEMITONES: readonly number[] = [0, 2, 4, 5, 7, 9, 11];
const HAS_BLACK: readonly boolean[] = [true, true, false, true, true, true, false];

/** The picture's one-letter colors, in the order of `PianoColors`. */
const MARKS = { off: "w", note: "n", root: "r", inKey: "k", sounding: "p" } as const;

/** #RRGGBB for each thing a key can show. */
export interface PianoColors {
  /** An unlit white key; an unlit black key is not drawn, so the display's black shows. */
  readonly off: string;
  readonly note: string;
  readonly root: string;
  /** A note of the key that is not in the chord (KEY page). */
  readonly inKey: string;
  /** A key that sounds now. */
  readonly sounding: string;
}

function mark(light: Light, sounding: boolean, unlit: string): string {
  if (sounding) return MARKS.sounding;
  if (light === LIGHT.ROOT) return MARKS.root;
  if (light === LIGHT.NOTE) return MARKS.note;
  if (light === LIGHT.IN_KEY) return MARKS.inKey;
  return unlit;
}

/** The key (0 to 23) a white key is, counted from the left (0 to 13); and the black key after it. */
function whiteKey(white: number): number {
  return 12 * Math.floor(white / 7) + WHITE_SEMITONES[white % 7];
}

/**
 * One row of a black key's 3 columns: its letter, or for a root that is not sounding a ring, its middle column dark
 * in the rows inside. An unlit black key is not drawn.
 */
function smallBlackRow(light: Light, sounding: boolean, y: number): string {
  const letter = mark(light, sounding, ".");
  const hollow = light === LIGHT.ROOT && !sounding && y > 0 && y < BLACK_ROWS - 1;
  return hollow ? `${letter}.${letter}` : `${letter}${letter}${letter}`;
}

/** One row of a white key's lit part, 4 columns: for a root that is not sounding, its middle row hollow. */
function smallWhiteRow(light: Light, sounding: boolean, y: number): string {
  const letter = mark(light, sounding, MARKS.off);
  const hollow = light === LIGHT.ROOT && !sounding && y > BLACK_ROWS && y < HEIGHT - 1;
  return hollow ? `${letter}..${letter}` : `${letter}${letter}${letter}${letter}`;
}

const UNLIT_WHITE = `${MARKS.off}${MARKS.off}${MARKS.off}${MARKS.off}`;

/**
 * The piano as an XPM2 picture. `lights` says what each of the 24 keys shows; the keys in `sounding` are drawn
 * white over whatever they show.
 *
 * It is built a row at a time from short strings, a key at a time, not pixel by pixel: the BUSY Bar's JavaScript is
 * slow at loops, and this picture is made again on every turn of the wheel.
 */
export function pianoPicture(lights: readonly Light[], sounding: readonly number[], colors: PianoColors): string {
  const rows: string[] = [];
  // The upper rows: the white keys unlit, a black key over the last column of one, the gap, and the first of the next.
  for (let y = 0; y < BLACK_ROWS; y += 1) {
    const parts = [".."];
    let carry = "";
    for (let white = 0; white < WHITE_KEYS; white += 1) {
      // The first column: the end of the black key before, or the white key's own.
      const first = carry === "" ? MARKS.off : carry;
      carry = "";
      if (HAS_BLACK[white % 7] && white < WHITE_KEYS - 1) {
        const key = whiteKey(white) + 1;
        const black = smallBlackRow(lights[key], sounding.indexOf(key) >= 0, y);
        parts.push(`${first}${MARKS.off}${MARKS.off}${black.slice(0, 2)}`);
        carry = black.slice(2);
      } else {
        parts.push(`${first}${MARKS.off}${MARKS.off}${MARKS.off}.`);
      }
    }
    rows.push(parts.join(""));
  }
  // The lower rows: each white key's lit part, then the gap.
  const faces: string[][] = [];
  for (let white = 0; white < WHITE_KEYS; white += 1) {
    const key = whiteKey(white);
    const light = lights[key];
    const on = sounding.indexOf(key) >= 0;
    faces.push(light === LIGHT.OFF && !on ? [UNLIT_WHITE, UNLIT_WHITE, UNLIT_WHITE] : [5, 6, 7].map((y) => smallWhiteRow(light, on, y)));
  }
  for (let y = BLACK_ROWS; y < HEIGHT; y += 1) {
    const parts = [".."];
    for (let white = 0; white < WHITE_KEYS; white += 1) parts.push(`${faces[white][y - BLACK_ROWS]}.`);
    rows.push(parts.join(""));
  }
  return [
    "! XPM2",
    `${WIDTH} ${HEIGHT} 6 1`,
    ". c none",
    `${MARKS.off} c ${colors.off}`,
    `${MARKS.note} c ${colors.note}`,
    `${MARKS.root} c ${colors.root}`,
    `${MARKS.inKey} c ${colors.inKey}`,
    `${MARKS.sounding} c ${colors.sounding}`,
    ...rows,
  ].join("\n");
}

// ---------------------------------------------------------------- the large piano on the back display
//
// The same two octaves, 139 px wide and 16 rows high, with room under and over the keys for each lit key's degree.
// A white key is 9 px wide with 1 px between keys. A black key is 5 px wide and 10 rows high, centred on the gap
// between two white keys: its 3 px middle lights up, and a dark pixel round it keeps a lit black key apart from a
// lit white key beside it. A white key lights below the black keys, as on the front. The back display is grey, so the
// root is told apart by shape alone: hollow, where every other lit key is solid.
//
// The picture is built a row at a time from strings, not pixel by pixel: the BUSY Bar's JavaScript is slow at loops.

const BIG_WHITE = 9;
const BIG_PITCH = BIG_WHITE + 1;
export const BIG_WIDTH = WHITE_KEYS * BIG_PITCH - 1;
export const BIG_HEIGHT = 16;
/** The black keys' rows, the last of them the dark edge under the lit middle. */
const BIG_BLACK_ROWS = 10;

/** Whether one of the 24 keys is a black key. */
export function isBlack(key: number): boolean {
  return WHITE_SEMITONES.indexOf(key % 12) < 0;
}

/** The column at the middle of a key on the large piano, counted from its left edge. */
export function bigKeyMiddle(key: number): number {
  const octave = Math.floor(key / 12);
  const semitone = key % 12;
  const white = WHITE_SEMITONES.indexOf(semitone);
  // A black key sits on the gap after the white key a semitone below it.
  if (white < 0) return (octave * 7 + WHITE_SEMITONES.indexOf(semitone - 1)) * BIG_PITCH + BIG_WHITE;
  return (octave * 7 + white) * BIG_PITCH + (BIG_WHITE - 1) / 2;
}

function repeat(letter: string, count: number): string {
  let text = "";
  for (let at = 0; at < count; at += 1) text += letter;
  return text;
}

const OFF_FACE = repeat(MARKS.off, BIG_WHITE);
const NOTE_FACE = repeat(MARKS.note, BIG_WHITE);
const ROOT_FACE = repeat(MARKS.root, BIG_WHITE);
const ROOT_HOLLOW = `${MARKS.root}${repeat(".", BIG_WHITE - 2)}${MARKS.root}`;

/** A lit part of a key, `width` px: unlit (`off`), solid, or for the root a ring (`edge` is its top or bottom row). */
function litPart(light: Light, edge: boolean, width: number, off: string): string {
  if (light === LIGHT.NOTE) return width === BIG_WHITE ? NOTE_FACE : repeat(MARKS.note, width);
  if (light === LIGHT.ROOT) {
    if (width === BIG_WHITE) return edge ? ROOT_FACE : ROOT_HOLLOW;
    return edge ? repeat(MARKS.root, width) : `${MARKS.root}${repeat(".", width - 2)}${MARKS.root}`;
  }
  return width === BIG_WHITE ? off : repeat(off === OFF_FACE ? MARKS.off : ".", width);
}

/** A row through the black keys: each white key's top, with the black keys' middles (3 letters each) cut into it. */
function blackRow(lights: readonly Light[], edge: boolean, dark: boolean): string {
  const parts: string[] = [];
  let before = "";
  for (let white = 0; white < WHITE_KEYS; white += 1) {
    const key = whiteKey(white);
    const hasBlack = HAS_BLACK[white % 7] && white < WHITE_KEYS - 1;
    const middle = hasBlack && !dark ? litPart(lights[key + 1], edge, 3, ".") : "...";
    // Columns 0-1: the end of the black key before, or the white key; 2-6: the white key; 7-8: the next black key's
    // start, or the white key; then the gap, which is the black key's middle column.
    parts.push(before === "" ? MARKS.off + MARKS.off : `${before}.`);
    parts.push(repeat(MARKS.off, 5));
    if (hasBlack) {
      parts.push(`.${middle[0]}`);
      parts.push(middle[1]);
      before = middle[2];
    } else {
      parts.push(MARKS.off + MARKS.off);
      if (white < WHITE_KEYS - 1) parts.push(".");
      before = "";
    }
  }
  return parts.join("");
}

/** A row below the black keys: each white key's face, lit or not. */
function faceRow(lights: readonly Light[], edge: boolean): string {
  const parts: string[] = [];
  for (let white = 0; white < WHITE_KEYS; white += 1) parts.push(litPart(lights[whiteKey(white)], edge, BIG_WHITE, OFF_FACE));
  return parts.join(".");
}

/** The large piano as an XPM2 picture, in three greys: an unlit key, a lit one, and the root's ring. */
export function bigPianoPicture(lights: readonly Light[], colors: { readonly off: string; readonly note: string; readonly root: string }): string {
  const blackTop = blackRow(lights, true, false);
  const blackMiddle = blackRow(lights, false, false);
  const blackEnd = blackRow(lights, false, true);
  const faceEdge = faceRow(lights, true);
  const faceMiddle = faceRow(lights, false);
  const rows: string[] = [];
  for (let y = 0; y < BIG_HEIGHT; y += 1) {
    if (y < BIG_BLACK_ROWS - 1) rows.push(y === 0 || y === BIG_BLACK_ROWS - 2 ? blackTop : blackMiddle);
    else if (y === BIG_BLACK_ROWS - 1) rows.push(blackEnd);
    else rows.push(y === BIG_BLACK_ROWS || y === BIG_HEIGHT - 1 ? faceEdge : faceMiddle);
  }
  return [
    "! XPM2",
    `${BIG_WIDTH} ${BIG_HEIGHT} 4 1`,
    ". c none",
    `${MARKS.off} c ${colors.off}`,
    `${MARKS.note} c ${colors.note}`,
    `${MARKS.root} c ${colors.root}`,
    ...rows,
  ].join("\n");
}

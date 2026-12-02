// What the app puts on the displays. The front one (72x16) is a line of words over the piano; the back one
// (160x80) says the same in full: a larger piano with each lit key's degree, every note's name, and what the
// controls do.
import { buttonLine, buttonPicture, type Button } from "./buttons.ts";
import { frontWords } from "./layout.ts";
import { KEY_PAGE, PAGE_NAMES, PAGE_WORD, type Picture } from "./model.ts";
import { BIG_HEIGHT, bigKeyMiddle, bigPianoPicture, isBlack, pianoPicture, type PianoColors } from "./piano.ts";
import type { Element } from "./screen.ts";
import { smallWidth } from "./widths.ts";

// The palette: white for words, orange for the root, aqua for the other notes, amber for "not here".
const WHITE = "#FFFFFFFF";
const SOFT = "#FFFFFFB0";
const DIM = "#FFFFFF80";
const FAINT = "#FFFFFF38";
export const AMBER = "#FFB020FF";
const ROOT_ORANGE = "#FF7814";
const NOTE_AQUA = "#28C8FF";
const PIANO_COLORS: PianoColors = {
  off: "#383838",
  note: NOTE_AQUA,
  root: ROOT_ORANGE,
  // The note's aqua, dimmed, still clear of an unlit key.
  inKey: "#0E5470",
  sounding: "#FFFFFF",
};

type Font = "tiny" | "small" | "normal";
type Align = "top_left" | "top_right" | "top_mid" | "bottom_left";
type Display = "front" | "back";

function label(id: string, value: string, font: Font, color: string, x: number, y: number, align: Align = "top_left", display: Display = "front"): Element {
  return { id, type: "text", display, text: value, font, color, x, y, align };
}

function bar(id: string, x: number, y: number, width: number, height: number, color: string, display: Display = "front"): Element {
  return { id, type: "rectangle", display, x, y, width, height, fill: "solid", fill_colors: [color], border_width: 0, align: "top_left" };
}

// ---------------------------------------------------------------- the front display

const FRONT_RIGHT = 72;
/** The words' capitals take rows 0 to 4; the line under a word is row 6; the piano is rows 8 to 15. */
const WORDS_Y = -2;
const PAGE_Y = 0;
const LINE_Y = 6;
const PIANO_Y = 8;

/** What is happening on the front display beyond the words: keys sounding, and the name of one. */
export interface Moment {
  /** Keys drawn white: the one that sounds now, or all of a chord seen whole after its notes. */
  readonly sounding: readonly number[];
  /** The name of the note that sounds now, shown where the page's name was; null when none sounds. */
  readonly noteName: string | null;
}

export const STILL: Moment = { sounding: [], noteName: null };

/** The front display: the words, a line under the one the wheel changes, the page's name, and the piano. */
export function front(shown: Picture, focus: number, moment: Moment): Element[] {
  const frame: Element[] = [];
  const { words, line } = frontWords(shown, focus);
  // The root is in the color of its keys; a page with nothing to show says why in amber.
  const colors = { num: WHITE, root: `${ROOT_ORANGE}FF`, kind: shown.empty ? AMBER : WHITE, slash: SOFT };
  for (const word of words) frame.push(label(word.id, word.text, "small", colors[word.id], word.x, WORDS_Y));
  // While a note sounds its name takes the page's place, and the line under the page's name waits with it.
  if (moment.noteName === null || focus !== PAGE_WORD) frame.push(bar("line", line.x, LINE_Y, line.width, 1, WHITE));
  if (moment.noteName !== null) {
    frame.push(label("now", moment.noteName, "small", WHITE, FRONT_RIGHT, WORDS_Y, "top_right"));
  } else {
    frame.push(label("page", PAGE_NAMES[shown.page], "tiny", focus === PAGE_WORD ? WHITE : DIM, FRONT_RIGHT, PAGE_Y, "top_right"));
  }
  frame.push({ id: "piano", type: "xpmbitmap", data: pianoPicture(shown.lights, moment.sounding, PIANO_COLORS), x: 0, y: PIANO_Y, align: "top_left" });
  return frame;
}

/** The keyboard lighting up from left to right as the app opens: an animation as large as the display. */
export function intro(): Element {
  return { id: "intro", type: "animation", path: "animations/intro.anim", loop: false, section: "default", x: 0, y: 0, align: "top_left" };
}

/** The first launch's cards: one control each, a picture of its button, and what it does. */
export const HINTS: readonly (readonly [Button, string, string])[] = [
  ["turn", "Turn", "changes note"],
  ["ok", "Press OK", "note, scale, page"],
  ["start", "Press Start", "plays the notes"],
  ["hold", "Hold OK", "plays downward"],
  ["holdStart", "Hold Start", "inverts chords"],
];

export const HINT_CARDS = HINTS.length;
/** The words start right of the 12x16 corner the button's picture sits in, and may run to 1 px before the edge. */
export const HINT_TEXT_X = 15;
export const HINT_ROOM = FRONT_RIGHT - 1 - HINT_TEXT_X;
/** A card's two lines: the control's capitals on rows 1 to 5, what it does ending on the bottom row. */
const HINT_TOP_Y = -1;
const HINT_BOTTOM_Y = 17;

export function hintFront(card: number): Element[] {
  const [button, control, effect] = HINTS[card] ?? HINTS[0];
  return [
    buttonPicture(button),
    // The control's name in button blue, the rest as before.
    ...buttonLine("h0", control, WHITE, HINT_TEXT_X, HINT_TOP_Y, "top_left"),
    ...buttonLine("h1", effect, SOFT, HINT_TEXT_X, HINT_BOTTOM_Y, "bottom_left"),
  ];
}

// ---------------------------------------------------------------- the back display

/** The back display is 160x80; its right 12 px are the BUSY Bar's own status bar. */
const BACK_LEFT = 2;
const BACK_RIGHT = 146;
const RULE_Y = 13;
/**
 * The SCALE and CHORD pages: the piano, the degrees of its black keys over it and of its white keys under it, then
 * the notes' names and a line about them. Small capitals are 5 px tall and start 2 px below their y.
 */
const PIANO_X = 2;
const OVER_Y = 13;
const BIG_PIANO_Y = 21;
const UNDER_Y = BIG_PIANO_Y + BIG_HEIGHT - 1;
const NOTES_Y = 43;
/** Where the notes' names start, after their label. */
export const NOTES_X = 32;
const INFO_Y = 50;
/** The back display is grey: an unlit key, and a lit one, the root a ring of the same white. */
const BIG_PIANO_COLORS = { off: "#404040", note: "#FFFFFF", root: "#FFFFFF" };
/** The KEY page: seven chords in two columns, the one on the piano marked with ">". */
const KEY_COLUMNS = [10, 84] as const;
const KEY_ROW_Y = 16;
const KEY_ROW_PITCH = 9;
const KEY_PER_COLUMN = 4;
const MARK_BEFORE = 7;
/** The empty KEY page's explanation. */
const EMPTY_Y = 18;
const EMPTY_PITCH = 11;
/** The help lines: small capitals 5 px tall, 2 px apart, the last ending a pixel above the bottom edge. */
const HELP_LAST_Y = 72;
const HELP_PITCH = 7;
/** A help line ends before the status bar. */
export const HELP_WIDTH = BACK_RIGHT - BACK_LEFT;

/** The back display's text is small or normal, never tiny: BUSY's guidelines say tiny reads poorly there. */
function backLabel(id: string, value: string, font: "small" | "normal", color: string, x: number, y: number, align: Align = "top_left"): Element {
  return label(id, value, font, color, x, y, align, "back");
}

// What the controls do, in the format every app of this author shares: presses on the first line (Start/Pause, then
// OK, then the wheel), then holds and Back, each pair "CONTROL: ACTION", three spaces between pairs. A line that would
// run past its room goes on in the next one.
const PRESSES = ["START: PLAY", "OK: NEXT", "TURN: CHANGE"] as const;
const HOLD_OK = "HOLD OK: PLAY DOWN";
/** Hold Start/Pause on each page; on the SCALE page it plays, as a press does, so it is not named. */
const HOLD_START = ["", "HOLD START: INVERT", "HOLD START: TO CHORD"] as const;
const PAIR_GAP = "   ";

/** Pairs packed into as few lines as fit. */
function pack(pairs: readonly string[]): string[] {
  const lines: string[] = [];
  for (const pair of pairs) {
    const last = lines.length - 1;
    const joined = last >= 0 ? `${lines[last]}${PAIR_GAP}${pair}` : pair;
    if (last >= 0 && smallWidth(joined) <= HELP_WIDTH) lines[last] = joined;
    else lines.push(pair);
  }
  return lines;
}

/**
 * The back display's help lines for a page; `backWord` is what Back does: "LEAVE" the app, or the page it goes back
 * to ("SCALE", "KEY"). On an empty page only the wheel and Back do anything.
 */
export function helpLines(page: number, empty: boolean, backWord: string): readonly string[] {
  const backPair = `BACK: ${backWord}`;
  if (empty) return [PRESSES[2], backPair];
  const holds = HOLD_START[page] === "" ? [HOLD_OK] : [HOLD_OK, HOLD_START[page]];
  return [...pack(PRESSES), ...pack([...holds, backPair])];
}

/** The back display. `backWord` is what Back does, in its help line's words ("LEAVE", "SCALE", "KEY"). */
export function back(shown: Picture, backWord: string): Element[] {
  const page = PAGE_NAMES[shown.page];
  const frame: Element[] = [
    {
      id: "b_title",
      type: "text",
      display: "back",
      text: shown.title,
      font: "normal",
      color: WHITE,
      x: BACK_LEFT,
      y: 0,
      align: "top_left",
      // A title longer than its room is scrolled by the BUSY Bar itself.
      width: BACK_RIGHT - smallWidth(page) - 6,
      scroll_rate: 900,
      scroll_start_delay: 900,
      scroll_repeat_delay: 1500,
    },
    backLabel("b_page", page, "small", DIM, BACK_RIGHT, 1, "top_right"),
    bar("b_rule", BACK_LEFT, RULE_Y, BACK_RIGHT - BACK_LEFT, 1, FAINT, "back"),
  ];
  // The help lines sit at the bottom, the last a pixel above the edge, however many a page needs.
  const help = helpLines(shown.page, shown.empty, backWord);
  help.forEach((line, at) => {
    const y = HELP_LAST_Y - (help.length - 1 - at) * HELP_PITCH;
    frame.push(backLabel(`b_h${at}`, line, "small", DIM, BACK_LEFT, y));
  });
  if (shown.page === KEY_PAGE) {
    if (shown.empty) {
      shown.info.forEach((line, at) => frame.push(backLabel(`b_i${at}`, line, "small", SOFT, BACK_LEFT, EMPTY_Y + at * EMPTY_PITCH)));
      return frame;
    }
    shown.chords.forEach((chord, at) => {
      const x = KEY_COLUMNS[at < KEY_PER_COLUMN ? 0 : 1];
      const y = KEY_ROW_Y + (at % KEY_PER_COLUMN) * KEY_ROW_PITCH;
      const current = at === shown.current;
      frame.push(backLabel(`b_c${at}`, chord, "small", current ? WHITE : DIM, x, y));
      if (current) frame.push(backLabel("b_mark", ">", "small", WHITE, x - MARK_BEFORE, y));
    });
  } else {
    frame.push({ id: "b_piano", type: "xpmbitmap", display: "back", data: bigPianoPicture(shown.lights, BIG_PIANO_COLORS), x: PIANO_X, y: BIG_PIANO_Y, align: "top_left" });
    // Each lit key's degree: over a black key, under a white one. The root's 1 is the brightest.
    shown.keyMarks.forEach((mark, key) => {
      if (mark === "") return;
      const y = isBlack(key) ? OVER_Y : UNDER_Y;
      frame.push(backLabel(`b_k${key}`, mark, "small", mark === "1" ? WHITE : SOFT, PIANO_X + bigKeyMiddle(key), y, "top_mid"));
    });
    frame.push(
      backLabel("b_nl", "NOTES", "small", DIM, BACK_LEFT, NOTES_Y),
      backLabel("b_notes", shown.notes.join("  "), "small", WHITE, NOTES_X, NOTES_Y),
    );
  }
  shown.info.forEach((line, at) => frame.push(backLabel(`b_i${at}`, line, "small", WHITE, BACK_LEFT, INFO_Y + at * KEY_ROW_PITCH)));
  return frame;
}

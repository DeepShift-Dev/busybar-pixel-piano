// Where the front display's words go. Pure arithmetic on the fonts' widths, apart from the displays, so
// tests/layout.test.ts can check that every root, scale, chord and inversion fits beside the page's name.
import { KEY_PAGE, PAGE_NAMES, type Picture } from "./model.ts";
import { PIANO_LEFT } from "./piano.ts";
import { smallWidth, tinyWidth } from "./widths.ts";

/** The display's width; the words start where the piano's first key does. */
const WIDTH = 72;
export const LEFT = PIANO_LEFT;
/**
 * On the SCALE and CHORD pages the root ends here and the kind starts here, whatever the root: nothing jumps as
 * the wheel goes from C to C#.
 */
const ROOT_RIGHT = 12;
const KIND_X = 14;
/** On the KEY page a Roman numeral has the room of the widest one, "VII": the chord's name stays put from I to VII. */
const NUMERAL_WIDTH = 8;
/** A line under a word is never shorter than this, so it reads as a line even under "I". */
const SHORTEST_LINE = 3;

/** A word of the line: a Roman numeral, the root, the kind, or the lowest note of an inversion ("/E"). */
export interface Word {
  readonly id: "num" | "root" | "kind" | "slash";
  readonly text: string;
  readonly x: number;
}

/** A line under a word: its first column and how many columns it takes. */
export interface Line {
  readonly x: number;
  readonly width: number;
}

export interface Words {
  readonly words: readonly Word[];
  /** The page's name, in the tiny font at the top right: its first column. */
  readonly pageX: number;
  /** The line under the word the wheel changes. */
  readonly line: Line;
  /** The last column the words take, page's name apart (the layout test checks it clears the page's name). */
  readonly end: number;
}

/** A line under a text that starts at x and is so wide (with the gap after its last letter), centred under it. */
function under(x: number, width: number): Line {
  const ink = width - 1;
  const length = Math.max(ink, SHORTEST_LINE);
  return { x: x + Math.floor((ink - length) / 2), width: length };
}

/**
 * The words of the front display and the line under one of them (`focus`: 0 the first word, 1 the kind, 2 the
 * page's name). A page with nothing to change has only its name to be under.
 */
export function frontWords(shown: Picture, focus: number): Words {
  const words: Word[] = [];
  let kindX = KIND_X;
  let first: Line | null = null;
  if (shown.page === KEY_PAGE) {
    kindX = LEFT;
    if (!shown.empty) {
      const rootX = LEFT + NUMERAL_WIDTH + 2;
      kindX = rootX + smallWidth(shown.root) + 1;
      // The numeral stands at the right of its room, next to the chord it numbers.
      const numX = rootX - 2 - smallWidth(shown.numeral);
      words.push({ id: "num", text: shown.numeral, x: numX }, { id: "root", text: shown.root, x: rootX });
      first = under(numX, smallWidth(shown.numeral));
    }
  } else {
    const rootX = ROOT_RIGHT + 1 - smallWidth(shown.root);
    words.push({ id: "root", text: shown.root, x: rootX });
    first = under(rootX, smallWidth(shown.root));
  }
  words.push({ id: "kind", text: shown.kind, x: kindX });
  if (shown.slash !== "") words.push({ id: "slash", text: shown.slash, x: kindX + smallWidth(shown.kind) });
  const last = words[words.length - 1];
  const name = PAGE_NAMES[shown.page];
  const pageX = WIDTH - tinyWidth(name);
  const pageLine = under(pageX, tinyWidth(name));
  const lines = [first, shown.empty ? null : under(kindX, smallWidth(shown.kind)), pageLine];
  return {
    words,
    pageX,
    line: lines[focus] ?? pageLine,
    end: last.x + smallWidth(last.text) - 1,
  };
}

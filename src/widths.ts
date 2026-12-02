// How wide a text comes out in the small and tiny fonts, to put one word right after another and a line under a
// word. The numbers are the fonts' own advances (the glyph and the gap after it), taken once from busy-lib's font
// maps: tables this small save the 9 KiB of heap each of the library's full maps would take.

/** The advance in px of each printable ASCII character, from the space (code 32) to the tilde (126). */
const SMALL = "22464552334423234344444444234444555555555245465555554546444333444444443442342644443434464444245";

/** The same for the tiny font. */
const TINY = "32464552334424254444444444224444444444444445465545444566465353443444443342242644443444464444245";

function width(text: string, table: string): number {
  let sum = 0;
  for (let at = 0; at < text.length; at += 1) {
    const code = text.charCodeAt(at) - 32;
    sum += code >= 0 && code < table.length ? Number(table[code]) : 4;
  }
  return sum;
}

/** Width in px of a text in the small font, with the one-pixel gap after its last letter. */
export function smallWidth(text: string): number {
  return width(text, SMALL);
}

/** Width in px of a text in the tiny font, with the one-pixel gap after its last letter. */
export function tinyWidth(text: string): number {
  return width(text, TINY);
}

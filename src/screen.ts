// The app's one way to the displays. It keeps a single request in flight, sends only the elements that changed,
// and takes away the ones a new frame no longer has.
//
// A new frame replaces the old one in a single draw: the elements it no longer has go in the same request, moved off
// the display (x OFF_X), so the bar never shows old and new together, nor a gap between them. They are cleared after,
// which shows nothing. (A draw can only add or replace elements; only a clear removes them.)
//
// A refused clear never stops the drawing. Firmware 1.5.1 answers 409 to every clear while a BUSY or custom timer
// runs; the new frame is then drawn all the same, the old elements stay until the bar lets them go, and the whole
// display is cleared and drawn again as soon as it does. A failed draw is tried again after a pause that grows, and
// is reported once, not on every try (1.5.1 refuses draws for as long as a timer runs).
//
// After a short Back, firmware 1.3.1 has cleared the app's elements and 1.4.1 has not: the next frame is sent whole,
// with the old elements moved off as usual, so on neither is there a moment with nothing drawn.
// tests/screen.test.ts plays this out against a stand-in for the bar.
import type { DisplayClearParams, DisplayDrawParams } from "@busy-app/busy-lib";
import { later } from "./later.ts";

export type Element = NonNullable<DisplayDrawParams["elements"]>[number];

/** The two calls the screen makes: shared/device.ts on the bar, a stand-in in the tests. */
export interface DisplayClient {
  DisplayDraw(params: DisplayDrawParams): Promise<void>;
  DisplayClear(params: DisplayClearParams): Promise<void>;
}

export interface Timing {
  /** After a failed draw, the first wait before trying again, and the longest. */
  readonly retryFirstMs: number;
  readonly retryMaxMs: number;
  /** While the bar refuses to clear, how often it is asked again. */
  readonly clearAgainMs: number;
}

const TIMING: Timing = { retryFirstMs: 500, retryMaxMs: 8000, clearAgainMs: 3000 };

/** The middle of the BUSY Bar's 1-100: this app never needs to take the display from another. */
const PRIORITY = 50;

/** Where an element the new frame no longer has goes until it is cleared: far off the left of both displays. */
export const OFF_X = -1000;
/**
 * Elements a draw request carries at most, so a whole page change (the back display's 30-odd elements going, as many
 * coming) does not have to fit the heap at once. Every element going away rides in the first request, so the old frame
 * is gone at once; changed elements past the limit follow in the next ones.
 */
export const MAX_PER_REQUEST = 24;

/** A frame, or what makes it when it is about to be sent. */
export type Frame = Element[] | (() => Element[]);

export interface Screen {
  /**
   * Shows this frame. Frames asked for while one is being sent are skipped, except the newest. A frame may be given
   * as a function that makes it: it is then made only when the screen is ready to send it, so a fast-turned wheel
   * does not build a frame for every click while one is on its way.
   * With `led`, the status lights blink in that color (#RRGGBBAA) as the frame goes out.
   */
  show(frame: Frame, led?: string): void;
  /** After a short Back, when the bar may have cleared the app's elements: the next frame is sent whole. */
  reset(): void;
  /** Stops sending. */
  close(): void;
}

export function createScreen(app: string, client: DisplayClient, report: (err: unknown) => void, timing: Timing = TIMING): Screen {
  /** What the displays show, as far as the app knows: element id to the JSON last sent. */
  let shown = new Map<string, string>();
  let wanted: Frame | null = null;
  let last: Element[] | null = null;
  let busy = false;
  let closed = false;
  /** After a failed draw the displays are unknown: the next frame starts from a clear display. */
  let clearFirst = false;
  /** After a reset: the next frame is sent whole, every element drawn again whether it changed or not. */
  let whole = false;
  let blink: string | undefined;
  /** True while elements the app no longer wants may still be on the displays, because the bar refused to clear. */
  let stale = false;
  /** The wait before trying again after a failed draw, and its timer. */
  let pause = 0;
  const retry = later();
  const clearAgain = later();

  /** Clears the app's elements; false (said once per refusal, not on every try) when the bar refuses. */
  async function clearAll(): Promise<boolean> {
    try {
      await client.DisplayClear({ application_name: app });
      return true;
    } catch (err) {
      if (!stale) report(err);
      return false;
    }
  }

  async function send(frame: Element[]): Promise<void> {
    if (clearFirst || (stale && !clearAgain.pending)) {
      if (await clearAll()) {
        stale = false;
        shown = new Map();
      } else {
        stale = true;
        // After a failed draw the displays are unknown: draw everything again, over what is there.
        if (clearFirst) whole = true;
      }
      clearFirst = false;
    }
    const sendAll = whole;
    whole = false;
    const next = new Map<string, string>();
    const changed: Element[] = [];
    for (const element of frame) {
      const json = JSON.stringify(element);
      next.set(element.id, json);
      if (sendAll || shown.get(element.id) !== json) changed.push(element);
    }
    const gone: string[] = [];
    const away: Element[] = [];
    shown.forEach((json, id) => {
      if (next.has(id)) return;
      gone.push(id);
      // The element as last drawn, its type kept (the bar refuses a different type under the same id), moved off.
      away.push({ ...(JSON.parse(json) as Element), x: OFF_X });
    });
    // The front display first, then the back: the front is what the hand on the wheel is watching, and its request is
    // small. Each display's change is one request (what changed, and what goes, moved off), so it swaps at once.
    // The blink rides on the first draw; with nothing to draw it is sent on the frame's first element.
    let led = blink;
    blink = undefined;
    for (const back of [false, true]) {
      const mine = (element: Element): boolean => (element.display === "back") === back;
      const going = away.filter(mine);
      const room = Math.max(0, MAX_PER_REQUEST - going.length);
      const drawn = changed.filter(mine);
      let first = [...drawn.slice(0, room), ...going];
      if (first.length === 0 && led !== undefined && !back && frame.length > 0) first = [frame[0]];
      let rest = drawn.slice(room);
      if (first.length > 0) {
        await client.DisplayDraw({ application_name: app, priority: PRIORITY, elements: first, ...(led === undefined ? {} : { led_notification_color: led }) });
        led = undefined;
      }
      while (rest.length > 0) {
        await client.DisplayDraw({ application_name: app, priority: PRIORITY, elements: rest.slice(0, MAX_PER_REQUEST) });
        rest = rest.slice(MAX_PER_REQUEST);
      }
    }
    shown = next;
    if (gone.length > 0) {
      try {
        await client.DisplayClear({ application_name: app, element_ids: gone });
      } catch (err) {
        if (!stale) report(err);
        stale = true;
      }
    }
    // Ask again later, with the newest frame, so leftovers go once the bar allows it even if nothing else changes.
    if (stale && !clearAgain.pending) {
      clearAgain.set(timing.clearAgainMs, () => {
        if (closed) return;
        if (wanted === null) wanted = last;
        void pump();
      });
    }
  }

  async function pump(): Promise<void> {
    if (busy || retry.pending) return;
    busy = true;
    while (wanted !== null && !closed) {
      const frame = typeof wanted === "function" ? wanted() : wanted;
      wanted = null;
      last = frame;
      try {
        await send(frame);
        pause = 0;
      } catch (err) {
        // A draw failed and the displays are in an unknown state: start clean, after a pause that grows while it
        // keeps failing. Only the first failure in a row is reported.
        clearFirst = true;
        if (pause === 0) report(err);
        if (wanted === null) wanted = frame;
        pause = Math.min(timing.retryMaxMs, pause === 0 ? timing.retryFirstMs : pause * 2);
        retry.set(pause, () => void pump());
        break;
      }
    }
    busy = false;
  }

  return {
    show(frame: Frame, led?: string): void {
      if (led !== undefined) blink = led;
      wanted = frame;
      void pump();
    },
    reset(): void {
      whole = true;
    },
    close(): void {
      closed = true;
      retry.clear();
      clearAgain.clear();
    },
  };
}

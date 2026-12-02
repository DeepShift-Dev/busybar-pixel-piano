// Plays out the screen helper (src/screen.ts) against a stand-in for the BUSY Bar. Firmware 1.5.1 refuses every
// clear (409) while a BUSY or custom timer runs: the app must go on drawing, say so once, and tidy up as soon as the
// bar lets it. A failed draw must be tried again, said once however long the bar refuses, and the status lights' blink
// must ride on a draw. After a short Back the next frame is sent whole, with no clear before it.
//
//   Run: npm test
//
// Runs under Node 24, which reads TypeScript as it is (the one inside BUSY Bar Emulator will do).
import assert from "node:assert/strict";
import { test } from "node:test";
import { MAX_PER_REQUEST, OFF_X, createScreen, type DisplayClient, type Element } from "../src/screen.ts";

const TIMING = { retryFirstMs: 5, retryMaxMs: 20, clearAgainMs: 30 };
const wait = (ms: number): Promise<void> => new Promise((done) => setTimeout(done, ms));
const text = (id: string, words: string): Element => ({ id, type: "text", text: words, x: 1, y: 1, font: "small", color: "#FFFFFFFF" });

/** A bar that keeps its elements by id; while `timerRuns` it answers 409 to every clear, while `drawFails` to every draw. */
function fakeBar() {
  const elements = new Map<string, string>();
  /** Each element's x, to tell what is on the display from what was moved off it. */
  const xs = new Map<string, number>();
  /** What the display showed after each request: the ids on it, outside the ones moved off. */
  const frames: string[][] = [];
  const calls: string[] = [];
  const bar = {
    timerRuns: false,
    drawFails: false,
    elements,
    xs,
    frames,
    calls,
    ids: (): string[] => [...elements.keys()].sort(),
    visible: (): string[] => [...elements.keys()].filter((id) => xs.get(id) !== OFF_X).sort(),
    client: {
      async DisplayDraw(params) {
        const led = params.led_notification_color === undefined ? "" : ` led ${params.led_notification_color}`;
        calls.push(`draw ${(params.elements ?? []).map((e) => e.id).join(",")}${led}`);
        if (bar.drawFails) throw new Error("HTTP 500");
        for (const e of params.elements ?? []) {
          elements.set(e.id, e.type === "text" ? e.text : e.type);
          xs.set(e.id, Number(e.x));
        }
        frames.push(bar.visible());
      },
      async DisplayClear(params) {
        calls.push(`clear ${params.element_ids?.join(",") ?? "all"}`);
        if (bar.timerRuns) throw new Error("HTTP 409");
        if (params.element_ids === undefined) elements.clear();
        else for (const id of params.element_ids) elements.delete(id);
        frames.push(bar.visible());
      },
    } satisfies DisplayClient,
  };
  return bar;
}

test("a timer starting mid-run: frames keep coming, the refusal is said once, the leftover goes when the bar allows", async () => {
  // A timer starts while the app runs: the next frame drops the hint, whose clear is refused.
  const bar = fakeBar();
  const errors: unknown[] = [];
  const screen = createScreen("app", bar.client, (err) => errors.push(err), TIMING);
  screen.show([text("hint", "Turn wheel"), text("back", "help")]);
  await wait(5);
  assert.deepEqual(bar.ids(), ["back", "hint"], "first frame drawn");
  bar.timerRuns = true;
  screen.show([text("root", "C"), text("back", "help")]);
  await wait(5);
  assert.deepEqual(bar.elements.get("root"), "C", "the new frame is drawn although the clear was refused");
  assert.deepEqual(errors.length, 1, "the refusal is said once");
  screen.show([text("root", "D"), text("back", "help")]);
  await wait(5);
  assert.deepEqual(bar.elements.get("root"), "D", "frames keep coming through");
  await wait(45);
  assert.deepEqual(errors.length, 1, "and the refusal is not said again");
  assert.deepEqual(bar.elements.has("hint"), true, "the leftover stays while the bar refuses");
  // The timer ends: with no new frame, the next try clears everything and draws the newest frame whole.
  bar.timerRuns = false;
  await wait(50);
  assert.deepEqual(bar.ids(), ["back", "root"], "once the bar allows it, the leftover goes");
  assert.deepEqual(bar.elements.get("root"), "D", "and the newest frame is on show");
  screen.close();
});

test("a short Back while the bar refuses to clear draws the whole frame again", async () => {
  // A short Back (firmware 1.3.1 empties the display) while the bar refuses to clear.
  const bar = fakeBar();
  const screen = createScreen("app", bar.client, () => {}, TIMING);
  screen.show([text("root", "C")]);
  await wait(5);
  bar.elements.clear();
  bar.timerRuns = true;
  screen.reset();
  screen.show([text("root", "C"), text("page", "SCALE")]);
  await wait(5);
  assert.deepEqual(bar.ids(), ["page", "root"], "after a reset with clears refused, the whole frame is drawn");
  screen.close();
});

test("after a short Back the next frame is sent whole, with no clear first, so the display is never empty", async () => {
  for (const emptied of [false, true]) {
    // Firmware 1.4.1 keeps the app's elements on a short Back; 1.3.1 clears them.
    const bar = fakeBar();
    const screen = createScreen("app", bar.client, () => {}, TIMING);
    screen.show([text("a", "1"), text("b", "2")]);
    await wait(5);
    if (emptied) bar.elements.clear();
    bar.frames.length = 0;
    screen.reset();
    screen.show([text("a", "1"), text("c", "3")]);
    await wait(5);
    assert.deepEqual(bar.calls.slice(1), ["draw a,c,b", "clear b"], "every element drawn again, the gone one moved off, then cleared");
    assert.deepEqual(bar.frames[0], ["a", "c"], "the first request leaves the whole new frame on show");
    assert.deepEqual(bar.ids(), ["a", "c"], "and nothing else is left");
    screen.close();
  }
});

test("a draw refused again and again is said once, and again only after one goes through", async () => {
  // Firmware 1.5.1 refuses draws for as long as a timer runs: the app keeps trying, quietly.
  const bar = fakeBar();
  const errors: unknown[] = [];
  const screen = createScreen("app", bar.client, (err) => errors.push(err), TIMING);
  bar.drawFails = true;
  screen.show([text("root", "C")]);
  await wait(80);
  assert.ok(bar.calls.filter((call) => call.startsWith("draw")).length >= 4, "the draw is tried again and again");
  assert.deepEqual(errors.length, 1, "but the refusal is said once");
  bar.drawFails = false;
  await wait(30);
  assert.deepEqual(bar.elements.get("root"), "C", "once the bar takes draws, the frame is on show");
  bar.drawFails = true;
  screen.show([text("root", "D")]);
  await wait(10);
  assert.deepEqual(errors.length, 2, "a new run of refusals is said again");
  screen.close();
});

test("a failed draw is tried again, whole, after a clear", async () => {
  // A draw fails: it is tried again after a pause, the display cleared first, and the frame sent whole.
  const bar = fakeBar();
  const errors: unknown[] = [];
  const screen = createScreen("app", bar.client, (err) => errors.push(err), TIMING);
  screen.show([text("root", "C"), text("kind", "Major")]);
  await wait(5);
  bar.drawFails = true;
  screen.show([text("root", "D"), text("kind", "Major")]);
  await wait(3);
  bar.drawFails = false;
  await wait(30);
  assert.deepEqual(errors.length, 1, "a failed draw is said");
  assert.deepEqual(bar.calls.slice(-2), ["clear all", "draw root,kind"], "and tried again, whole, after a clear");
  assert.deepEqual(bar.elements.get("root"), "D", "the frame is on show");
  screen.close();
});

test("only changes are sent, gone elements move off then are cleared, a blink rides on a draw", async () => {
  // Only changes are sent; gone elements move off in the same draw, then are cleared by id; a blink rides on a draw
  // even with nothing changed.
  const bar = fakeBar();
  const screen = createScreen("app", bar.client, () => {}, TIMING);
  screen.show([text("a", "1"), text("b", "2")]);
  await wait(5);
  screen.show([text("a", "1"), text("c", "3")]);
  await wait(5);
  screen.show([text("a", "1"), text("c", "3")], "#FFA000FF");
  await wait(5);
  assert.deepEqual(bar.calls, ["draw a,b", "draw c,b", "clear b", "draw a led #FFA000FF"], "changes only, gone ones moved off then cleared by id, the blink on a draw");
  screen.close();
  screen.show([text("a", "2")]);
  await wait(5);
  assert.deepEqual(bar.calls.length, 4, "nothing is sent after close");
});

test("the screen swap shows the old frame or the new one, never both, never neither", async () => {
  // The screen swap: the first request after a frame change carries every gone element at OFF_X, its type kept, and no
  // clear comes before it; so every frame the display shows is the old one or the new one, never both, never neither.
  const bar = fakeBar();
  const sent: Element[][] = [];
  const client: DisplayClient = {
    async DisplayDraw(params) {
      sent.push(params.elements ?? []);
      await bar.client.DisplayDraw(params);
    },
    DisplayClear: (params) => bar.client.DisplayClear(params),
  };
  const screen = createScreen("app", client, () => {}, TIMING);
  const card = (n: number): Element[] => [
    { id: "h_btn", type: "xpmbitmap", data: `! XPM2\n1 1 1 1\n. c none\n${n}`, x: 1, y: 2 },
    text("h0", `card ${n}`),
  ];
  const piano: Element[] = [text("root", "C"), text("kind", "Major"), { id: "piano", type: "xpmbitmap", data: "! XPM2\n1 1 1 1\n. c none\n.", x: 0, y: 8 }];
  screen.show(card(1));
  await wait(5);
  screen.show(piano);
  await wait(5);
  assert.deepEqual(bar.calls.slice(1), ["draw root,kind,piano,h_btn,h0", "clear h_btn,h0"], "the swap: one draw, then the clear");
  const away = sent[1].filter((e) => e.id === "h_btn" || e.id === "h0");
  assert.deepEqual(away.map((e) => [e.id, e.type, e.x]), [["h_btn", "xpmbitmap", OFF_X], ["h0", "text", OFF_X]], "gone elements are moved off as they were drawn");
  assert.deepEqual(bar.frames, [["h0", "h_btn"], ["kind", "piano", "root"], ["kind", "piano", "root"]], "the display only ever shows a whole frame");
  // Brought back in the next frame, an element is drawn again where it belongs.
  screen.show(card(2));
  await wait(5);
  assert.deepEqual(bar.visible(), ["h0", "h_btn"], "a card back after the piano");
  assert.deepEqual(bar.xs.get("h_btn"), 1, "at its own x");
  screen.close();
});

test("a page change bigger than one request sends everything going in the first", async () => {
  // A page change bigger than one request: everything going rides in the first, with as many new elements as fit.
  const bar = fakeBar();
  const sizes: number[] = [];
  const client: DisplayClient = {
    async DisplayDraw(params) {
      sizes.push((params.elements ?? []).length);
      await bar.client.DisplayDraw(params);
    },
    DisplayClear: (params) => bar.client.DisplayClear(params),
  };
  const screen = createScreen("app", client, () => {}, TIMING);
  const many = (prefix: string, n: number): Element[] => Array.from({ length: n }, (_, i) => text(`${prefix}${i}`, `${prefix}${i}`));
  screen.show(many("old", 20));
  await wait(5);
  screen.show(many("new", 20));
  await wait(5);
  assert.deepEqual(sizes.slice(1), [MAX_PER_REQUEST, 20 - (MAX_PER_REQUEST - 20)], "no request passes the limit, and the old frame goes in the first");
  assert.deepEqual(bar.frames[1].some((id) => id.startsWith("old")), false, "none of the old frame is on show after the first request");
  assert.deepEqual(bar.visible().length, 20, "the new frame is whole in the end");
  assert.deepEqual(bar.ids().length, 20, "and the old ones are cleared");
  screen.close();
});

test("a frame given as a function is made once from the newest state, front before back", async () => {
  // A frame given as a function is made only when the screen is ready: shown many times while a draw is on its way,
  // it is made once, from the newest state, and the front display's request goes before the back's.
  const bar = fakeBar();
  let release: () => void = () => {};
  let slow = false;
  const order: string[] = [];
  const client: DisplayClient = {
    async DisplayDraw(params) {
      order.push((params.elements ?? []).map((e) => e.display ?? "front").join(","));
      if (slow) await new Promise<void>((done) => (release = done));
      await bar.client.DisplayDraw(params);
    },
    DisplayClear: (params) => bar.client.DisplayClear(params),
  };
  const screen = createScreen("app", client, () => {}, TIMING);
  let made = 0;
  let root = 0;
  const frameNow = (): Element[] => {
    made += 1;
    return [text("root", String(root)), { ...text("b_root", String(root)), display: "back" }];
  };
  slow = true;
  screen.show(frameNow);
  await wait(2);
  for (root = 1; root <= 5; root += 1) screen.show(frameNow);
  root = 5;
  slow = false;
  release();
  await wait(2);
  release();
  await wait(10);
  assert.deepEqual(made, 2, "made once for the first frame, once for all the clicks after");
  assert.deepEqual(bar.elements.get("root"), "5", "the newest state is on show");
  assert.deepEqual(order, ["front", "back", "front", "back"], "front before back, each its own request");
  screen.close();
});

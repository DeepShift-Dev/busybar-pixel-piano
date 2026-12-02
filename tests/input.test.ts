// What a BUSY Bar input event means (src/input.ts). Run: npm test
import assert from "node:assert/strict";
import { test } from "node:test";
import { decode } from "../src/input.ts";

test("a button counts once, on its short or long press: its press, repeats and release do nothing", () => {
  for (const key of ["ok", "start", "back"] as const) {
    for (const action of ["press", "repeat", "release"]) assert.equal(decode({ key, action }), null, `${key} ${action}`);
  }
});

test("short is a press and long a hold, for OK and for Start/Pause", () => {
  assert.deepEqual(decode({ key: "ok", action: "short" }), { kind: "ok" });
  assert.deepEqual(decode({ key: "ok", action: "long" }), { kind: "holdOk" });
  assert.deepEqual(decode({ key: "start", action: "short" }), { kind: "start" });
  assert.deepEqual(decode({ key: "start", action: "long" }), { kind: "holdStart" });
});

test("Back is a press only: it has no hold", () => {
  assert.deepEqual(decode({ key: "back", action: "short" }), { kind: "back" });
  assert.equal(decode({ key: "back", action: "long" }), null);
});

test("a wheel turn is one click either way", () => {
  assert.deepEqual(decode({ key: "encoder", action: "clockwise", delta: 1 }), { kind: "turn", delta: 1 });
  assert.deepEqual(decode({ key: "encoder", action: "counterclockwise", delta: -1 }), { kind: "turn", delta: -1 });
});

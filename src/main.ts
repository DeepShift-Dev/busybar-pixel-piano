// Pixel Piano: a chord and scale finder on a pixel piano.
//
//   Start/Pause        plays the lit keys one after another, each white as it sounds; pressed again, stops
//   OK                 moves the line to the next word: root, kind, page (SCALE, CHORD, KEY: the chords of the scale)
//   The wheel          changes the underlined word: the root, the scale or chord, or the page
//   Hold OK            plays the lit keys the other way, from the highest down to the lowest
//   Hold Start/Pause   CHORD page: the chord's next inversion; KEY page: that chord on the CHORD page; SCALE page:
//                      plays, as a press does, so a slow press is never lost
//   Back               to the SCALE page (or back to KEY, for a chord opened from there); from SCALE, leaves
//
// What an input event means is in input.ts, what each control does to the state in controls.ts, and the tips' cards in
// hints.ts; this file wires the controls, the displays, the sound and the saved data together. Between controls only
// the settings are read again, every few seconds.
import { device } from "@shared/device";
import manifest from "./appmeta/manifest.json";
import { DEFAULTS, loadConfig, sameConfig, type Config } from "./config.ts";
import { back as goBack, backTarget, holdStart, holdsStart, pressOk, settle, turn, type Outcome } from "./controls.ts";
import { createHints } from "./hints.ts";
import { decode } from "./input.ts";
import { later } from "./later.ts";
import { picture, playOrder, type Picture } from "./model.ts";
import { createScreen, type Element } from "./screen.ts";
import { createPlayer } from "./sound.ts";
import { loadState, markTipsSeen, saveState, tipsSeen } from "./store.ts";
import { saveDelay } from "./throttle.ts";
import { AMBER, HINT_CARDS, STILL, back, front, hintFront, intro, type Moment } from "./views.ts";

const APP = manifest.id;

/** From one played note to the next: the rhythm of a played scale, a little longer than a note (sound.ts) lasts. */
const STEP_MS = 340;
/** After a chord's notes, all its keys stay white this long: the chord seen whole. */
const CHORD_SEEN_MS = 600;
/** How long the opening animation plays. */
const INTRO_MS = 1300;
/** The settings' first answer is awaited this long at most; then the app starts with the defaults. */
const SETTINGS_WAIT_MS = 1500;
/** A change is written to flash at once, then at most this often while changes go on (and on leaving). */
const SAVE_EVERY_MS = 2000;
/** The settings are read again this often, so a change made in the web page shows within moments. */
const SETTINGS_EVERY_MS = 4000;

function main(): void {
  const report = (err: unknown): void =>
    console.error(`${APP}: ${err instanceof Error ? err.message : String(err)}`);

  const screen = createScreen(APP, device, report);
  let config: Config = DEFAULTS;
  const player = createPlayer(APP, () => config.sounds, report);
  const state = loadState();
  settle(state);
  let shown: Picture = picture(state, config.naming);
  /** While notes play: how far along `order` they are, or `order.length` while a chord is seen whole; -1 otherwise. */
  let playing = -1;
  /** The order the notes play in, as indexes into `shown.play`: up for Start/Pause, down for Hold OK. */
  let order: number[] = [];
  let opening = true;
  /** True when the state differs from what was saved. */
  let unsaved = false;
  let savedAt = -SAVE_EVERY_MS;
  /** False until the settings were read once (or the wait for them ran out): until then the notes have no names. */
  let ready = false;
  let readingSettings = false;
  let stopped = false;

  const playTimer = later();
  const introTimer = later();
  const saveTimer = later();
  const settingsTimer = later();
  const settingsWait = later();

  /** Saved data, written without letting a refused write stop the app. */
  const keep = (write: () => void): void => {
    try {
      write();
    } catch (err) {
      report(err);
    }
  };

  /** The tips' cards; seen is written as any saved data is, without letting a refused write stop the app. */
  const hints = createHints(HINT_CARDS, () => draw(), () => config.tipsAlways, Date.now, tipsSeen, () => keep(markTipsSeen));

  const moment = (): Moment => {
    if (playing < 0) return STILL;
    if (playing < order.length) return { sounding: [shown.play[order[playing]]], noteName: shown.playNames[order[playing]] };
    return { sounding: shown.play, noteName: null };
  };

  // The back display is built only when what it shows changes, not on every played note: its piano is a large picture.
  let behindFor: Picture | null = null;
  let behindTo = "";
  let behind: Element[] = [];
  const backFrame = (): Element[] => {
    const to = backTarget(state);
    if (behindFor !== shown || behindTo !== to) {
      behind = back(shown, to);
      behindFor = shown;
      behindTo = to;
    }
    return behind;
  };

  /** What the displays show now: made only when the screen is ready to send it, from the newest state. */
  const frameNow = (): Element[] => {
    const behind = backFrame();
    if (hints.card >= 0) return [...hintFront(hints.card), ...behind];
    // The opening has the front display to itself: the BUSY Bar draws words and the piano over an animation,
    // whatever their order, so they wait until it is over.
    const frame = opening ? [intro()] : front(shown, state.focus[state.page], moment());
    return [...frame, ...behind];
  };

  // A wheel turned fast sends a click every few dozen ms, faster than a frame is made and sent: each click only moves
  // the state on, and the frame is made once the one before it has gone out.
  const draw = (led?: string): void => {
    if (!ready || stopped) return;
    screen.show(frameNow, led);
  };

  const save = (): void => {
    saveTimer.clear();
    if (!unsaved) return;
    unsaved = false;
    savedAt = Date.now();
    keep(() => saveState(state));
  };

  /** The state changed: what is shown follows, and it is saved at once, or soon if it was saved a moment ago. */
  const changed = (): void => {
    shown = picture(state, config.naming);
    unsaved = true;
    const wait = saveDelay(Date.now(), savedAt, SAVE_EVERY_MS);
    if (wait === 0) save();
    else if (!saveTimer.pending) saveTimer.set(wait, save);
  };

  const stopPlaying = (): void => {
    if (playing < 0) return;
    playing = -1;
    playTimer.clear();
    player.stop();
  };

  /**
   * Plays the lit keys one after another, from the lowest up, or with `down` from the highest down; a chord's keys
   * then light white together.
   */
  const play = (down: boolean): void => {
    order = playOrder(shown.play.length, down);
    const step = (): void => {
      playing += 1;
      const notes = order.length;
      if (playing < notes) {
        player.play(shown.play[order[playing]]);
        playTimer.set(STEP_MS, step);
      } else if (playing === notes && shown.isChord) {
        playTimer.set(CHORD_SEEN_MS, step);
      } else {
        playing = -1;
      }
      draw();
    };
    playing = -1;
    step();
  };

  /** Carries out what a control came to; returns the color the lights blink, if they do. */
  const carryOut = (outcome: Outcome): string | undefined => {
    if (outcome.kind === "leave") {
      leave();
      return undefined;
    }
    if (outcome.kind === "refused") return AMBER;
    changed();
    // Arriving on a page with nothing to show (the KEY page of a scale without chords) asks for a look.
    return outcome.newPage && shown.empty ? AMBER : undefined;
  };

  /** Takes the settings as just read (or the defaults, if the first answer is slow); the first time, drawing starts. */
  const take = (loaded: Config): void => {
    const first = !ready;
    const different = first || !sameConfig(config, loaded);
    config = loaded;
    ready = true;
    settingsWait.clear();
    if (different) shown = picture(state, config.naming);
    if (first) {
      introTimer.set(INTRO_MS, endOpening);
    }
    if (different) draw();
  };

  /** The opening is over, by itself or cut short by a control: the tips follow if they are due. */
  function endOpening(): void {
    opening = false;
    introTimer.clear();
    if (hints.due) hints.start();
    else draw();
  }

  /** Reads the settings, and again a few seconds after each answer, for as long as the app runs. */
  const readSettings = (): void => {
    if (readingSettings) return;
    readingSettings = true;
    void loadConfig()
      .catch(() => null)
      .then((loaded) => {
        readingSettings = false;
        if (stopped) return;
        take(loaded ?? config);
        settingsTimer.set(SETTINGS_EVERY_MS, readSettings);
      })
      .catch(report);
  };

  const leave = (): void => {
    stopped = true;
    for (const timer of [playTimer, introTimer, settingsTimer, settingsWait]) timer.clear();
    hints.cancel();
    save();
    screen.close();
    // Not from inside the handler: with nothing else left, the unbind ends the app while this still runs.
    setTimeout(unbind, 0);
  };

  const unbind = listen("input", (event) => {
    if (stopped || !ready) return;
    const intent = decode(event);
    if (intent === null) return;
    // Firmware 1.3.1 clears the app's elements on a short Back: the next frame is sent whole.
    if (intent.kind === "back") screen.reset();

    // A control during the opening ends it, and the tips begin, if they are due. On a card a control moves on to the
    // next card (the last one ends them) and does nothing else, so no card is missed; Back puts them away and stays
    // in the app.
    if (opening && hints.due) {
      endOpening();
      return;
    }
    if (hints.card >= 0) {
      if (intent.kind === "back") hints.dismiss();
      else hints.step(intent.kind === "turn");
      return;
    }
    // Otherwise the first control ends the opening and does what it always does.
    opening = false;
    introTimer.clear();
    const wasPlaying = playing >= 0;
    stopPlaying();

    let led: string | undefined;
    if (intent.kind === "turn") led = carryOut(turn(state, intent.delta));
    else if (intent.kind === "back") led = carryOut(goBack(state));
    else if (intent.kind === "ok") led = carryOut(pressOk(state));
    else if (intent.kind === "holdStart" && holdsStart(state)) led = carryOut(holdStart(state));
    else if (!wasPlaying) {
      // Start/Pause plays the lit keys from the lowest up, as its sign says, and Hold OK from the highest down;
      // either, used while they play, stops them. Held on the SCALE page, Start/Pause plays as a press does.
      if (shown.play.length > 0) {
        play(intent.kind === "holdOk");
        return;
      }
      led = AMBER;
    }
    if (stopped) return;
    draw(led);
  });

  // Nothing is drawn before the settings say how to name the notes, but a slow answer does not keep the bar's
  // Loading screen up: after a moment the app starts with the defaults, and the answer, when it comes, is taken then.
  settingsWait.set(SETTINGS_WAIT_MS, () => take(config));
  readSettings();
}

main();

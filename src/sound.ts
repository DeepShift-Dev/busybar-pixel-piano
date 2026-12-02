// The piano's notes: one short sound for each of the 24 keys, made by tools/make_sounds.py.
import { device } from "@shared/device";

/** How long a note lasts, in ms: tools/make_sounds.py makes every note this long (its SECONDS). */
export const NOTE_MS = 250;
/** A note this close to its end is left to end: the BUSY Bar refuses a stop that comes after the sound is over. */
const NEARLY_OVER_MS = 80;

export interface Player {
  /** Plays the note of a key, 0 (the lowest C) to 23. */
  play(key: number): void;
  /** Stops the note, if one is still sounding. */
  stop(): void;
}

export function createPlayer(app: string, enabled: () => boolean, report: (err: unknown) => void): Player {
  /** When the note that sounds now ends, in ms since 1970. */
  let until = 0;
  return {
    play(key: number): void {
      if (!enabled()) return;
      until = Date.now() + NOTE_MS;
      const path = `sounds/n${key < 10 ? "0" : ""}${key}.snd`;
      void device.AudioPlay({ application_name: app, path }).catch(report);
    },
    stop(): void {
      // The BUSY Bar refuses a stop when no sound plays, so one is asked for only while a note still sounds.
      if (Date.now() >= until - NEARLY_OVER_MS) return;
      until = 0;
      void device.AudioStop().catch(report);
    },
  };
}

// The app's settings: how notes are named, whether Start/Pause makes a sound, and whether the tips show at every
// launch. The app reads them when it starts and again every few seconds, so a change made in the BUSY Bar's web page
// shows within moments, without a restart.
import { loadValues } from "@shared/settings";
import type { Naming } from "./theory.ts";

export interface Config {
  readonly naming: Naming;
  readonly sounds: boolean;
  /** The first-launch tips show at every launch, not only until they were seen once. */
  readonly tipsAlways: boolean;
}

/** Also what the app goes by when the settings cannot be read: tips then show only until seen once. */
export const DEFAULTS: Config = { naming: "key", sounds: true, tipsAlways: false };

/** The settings as saved; null when the BUSY Bar did not answer. */
export async function loadConfig(): Promise<Config | null> {
  const values = await loadValues();
  if (values === null) return null;
  const names = values.names;
  return {
    naming: names === "sharps" || names === "flats" ? names : "key",
    sounds: values.sounds !== false,
    tipsAlways: values.tips === "always",
  };
}

/** Whether two settings draw the same: the tips setting matters only at launch. */
export function sameConfig(a: Config, b: Config): boolean {
  return a.naming === b.naming && a.sounds === b.sounds;
}

// A timer for one thing at a time, which forgets itself as it fires: the BUSY Bar logs an error when a timer that
// already fired is cleared, so `clear()` only ever clears one still waiting.

export interface Later {
  /** Runs `run` after `ms`, in place of whatever was waiting. */
  set(ms: number, run: () => void): void;
  clear(): void;
  /** Whether a run is still waiting. */
  readonly pending: boolean;
}

export function later(): Later {
  let id: ReturnType<typeof setTimeout> | undefined;
  const clear = (): void => {
    if (id !== undefined) clearTimeout(id);
    id = undefined;
  };
  return {
    set(ms: number, run: () => void): void {
      clear();
      id = setTimeout(() => {
        id = undefined;
        run();
      }, ms);
    },
    clear,
    get pending(): boolean {
      return id !== undefined;
    },
  };
}

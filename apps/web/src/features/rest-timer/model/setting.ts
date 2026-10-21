import { useSyncExternalStore } from 'react';

/**
 * "Секундомер отдыха" on or off (SPEC notebook T4), on by default. Kept in localStorage; storage
 * may be blocked, then the choice lasts for this page only.
 */
const KEY = 'athletic.restTimer';
let memory: boolean | null = null;
const listeners = new Set<() => void>();

function read(): boolean {
  try {
    const stored = localStorage.getItem(KEY);
    if (stored !== null) return stored !== 'off';
  } catch {
    /* blocked storage: use the memory copy */
  }
  return memory ?? true;
}

export function setRestTimerOn(on: boolean): void {
  memory = on;
  try {
    localStorage.setItem(KEY, on ? 'on' : 'off');
  } catch {
    /* blocked storage: the memory copy is enough for this page */
  }
  for (const l of listeners) l();
}

/** The setting, re-rendering when it changes (the profile menu and the notebook agree). */
export function useRestTimerOn(): boolean {
  return useSyncExternalStore(
    (onChange) => {
      listeners.add(onChange);
      return () => listeners.delete(onChange);
    },
    read,
    () => true,
  );
}

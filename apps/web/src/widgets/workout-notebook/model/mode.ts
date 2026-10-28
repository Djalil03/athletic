/**
 * «Обзор» or «Фокус» (SPEC app-v2 W1), remembered on the device. Storage may be blocked: then
 * it is «Обзор» every time, nothing breaks.
 */
export type NotebookMode = 'overview' | 'focus';

const KEY = 'athletic.workout.mode';

export function loadMode(): NotebookMode {
  try {
    return localStorage.getItem(KEY) === 'focus' ? 'focus' : 'overview';
  } catch {
    return 'overview';
  }
}

export function saveMode(mode: NotebookMode): void {
  try {
    localStorage.setItem(KEY, mode);
  } catch {
    /* blocked storage: the mode is not remembered */
  }
}

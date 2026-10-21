import { tokens } from '@athletic/tokens';
import { useSyncExternalStore } from 'react';

/**
 * Light, dark or the system's choice (default). The inline script in index.html applies the
 * stored choice before the first paint; this module keeps it in sync afterwards.
 */
export type ThemeMode = 'system' | 'light' | 'dark';
export type Theme = 'light' | 'dark';

export const THEME_STORAGE_KEY = 'athletic.theme';
const MODES: readonly ThemeMode[] = ['system', 'light', 'dark'];

const darkQuery = () => window.matchMedia('(prefers-color-scheme: dark)');

function readMode(): ThemeMode {
  try {
    const stored = localStorage.getItem(THEME_STORAGE_KEY);
    if (stored && (MODES as readonly string[]).includes(stored)) return stored as ThemeMode;
  } catch {
    /* storage blocked: follow the system */
  }
  return 'system';
}

export const resolveTheme = (mode: ThemeMode): Theme =>
  mode === 'system' ? (darkQuery().matches ? 'dark' : 'light') : mode;

function apply(theme: Theme) {
  document.documentElement.dataset.theme = theme;
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute('content', tokens.color[theme].bg);
}

let mode: ThemeMode = readMode();
const listeners = new Set<() => void>();

export function setThemeMode(next: ThemeMode) {
  mode = next;
  try {
    localStorage.setItem(THEME_STORAGE_KEY, next);
  } catch {
    /* keep it for this tab only */
  }
  apply(resolveTheme(next));
  listeners.forEach((l) => l());
}

/** Call once at start-up: applies the theme and follows the system while the mode is "system". */
export function startTheme() {
  apply(resolveTheme(mode));
  darkQuery().addEventListener('change', () => {
    if (mode === 'system') apply(resolveTheme(mode));
  });
}

export function useThemeMode(): [ThemeMode, (mode: ThemeMode) => void] {
  const current = useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => mode,
  );
  return [current, setThemeMode];
}

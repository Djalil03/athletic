import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';

// The language detector reads this first: tests see the Russian strings.
localStorage.setItem('athletic.locale', 'ru');
await import('@/shared/i18n');

// jsdom has no scrolling; the router scrolls on navigation.
window.scrollTo = () => undefined;
// Nor does it scroll elements into view (the exercise picker follows the arrow keys, task 026).
Element.prototype.scrollIntoView = () => undefined;
// Nor does it lay anything out; Radix measures its radio items when one is chosen (task 044).
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
};

afterEach(cleanup);

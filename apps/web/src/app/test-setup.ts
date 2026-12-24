import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';

// The language detector reads this first: tests see the Russian strings.
localStorage.setItem('athletic.locale', 'ru');
const { i18nReady } = await import('@/shared/i18n');
await i18nReady;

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
// Nor pointer events: «Фокус» drags its numbers and swipes by them (task 050). A mouse event
// with a pointer id is enough for the coordinates.
globalThis.PointerEvent ??= class extends MouseEvent {
  readonly pointerId: number;
  constructor(type: string, init: PointerEventInit = {}) {
    super(type, init);
    this.pointerId = init.pointerId ?? 0;
  }
} as unknown as typeof PointerEvent;
// …nor pointer capture: the Radix toast asks for it when it is swiped or tapped (task 058).
if (!('hasPointerCapture' in Element.prototype))
  Object.assign(Element.prototype, {
    hasPointerCapture: () => false,
    setPointerCapture: () => undefined,
    releasePointerCapture: () => undefined,
  });

afterEach(cleanup);

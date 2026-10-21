import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';

// The language detector reads this first: tests see the Russian strings.
localStorage.setItem('athletic.locale', 'ru');
await import('@/shared/i18n');

// jsdom has no scrolling; the router scrolls on navigation.
window.scrollTo = () => undefined;

afterEach(cleanup);

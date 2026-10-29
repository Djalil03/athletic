import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { WaterCard } from './WaterCard';

let puts: { url: string; body: unknown }[] = [];
let goalMl = 2750;
beforeEach(() => {
  puts = [];
  goalMl = 2750;
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string, init?: RequestInit) => {
      const body = init?.body ? (JSON.parse(init.body as string) as { glasses: number }) : null;
      if (init?.method === 'PUT') puts.push({ url, body });
      return Promise.resolve(
        new Response(
          JSON.stringify({ date: '2026-10-28', glasses: body?.glasses ?? 0, glassMl: 250, goalMl }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        ),
      );
    }),
  );
});
afterEach(() => vi.unstubAllGlobals());

const renderCards = (n = 1) =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      {Array.from({ length: n }, (_, i) => (
        <section key={i} aria-label={`card ${String(i)}`}>
          <WaterCard date="2026-10-28" />
        </section>
      ))}
    </QueryClientProvider>,
  );
const glass = (n: number, scope: HTMLElement = document.body) =>
  within(scope).getByRole('button', { name: `Стакан ${String(n)}` });

describe('WaterCard (task 052)', () => {
  it('12 glasses for 2,75 l; five quick taps are one PUT with the last value', async () => {
    renderCards();
    expect(await screen.findByText('0 из 2,75 л')).toBeTruthy();
    expect(screen.getAllByRole('button', { name: /^Стакан \d+$/ })).toHaveLength(12);
    const user = userEvent.setup();
    for (const n of [1, 2, 3, 4, 3]) await user.click(glass(n));
    // Shown at once: 3 glasses.
    expect(screen.getByText('0,75 из 2,75 л')).toBeTruthy();
    expect(glass(3).getAttribute('aria-pressed')).toBe('true');
    expect(glass(4).getAttribute('aria-pressed')).toBe('false');
    await waitFor(() => expect(puts).toHaveLength(1));
    expect(puts[0]).toEqual({ url: '/api/me/water/2026-10-28', body: { glasses: 3 } });
    await new Promise((r) => setTimeout(r, 500));
    expect(puts).toHaveLength(1);
  });

  it('a tap on the last full glass takes one away', async () => {
    renderCards();
    await screen.findByText('0 из 2,75 л');
    const user = userEvent.setup();
    await user.click(glass(2));
    await user.click(glass(2));
    expect(screen.getByText('0,25 из 2,75 л')).toBeTruthy();
  });

  it('a goal over 3 l shows as many glasses as it takes', async () => {
    goalMl = 3500;
    renderCards();
    await screen.findByText('0 из 3,5 л');
    expect(screen.getAllByRole('button', { name: /^Стакан \d+$/ })).toHaveLength(14);
  });

  it('a tap and away before the pause: the PUT goes at once (task 058)', async () => {
    const view = render(
      <QueryClientProvider client={new QueryClient()}>
        <WaterCard date="2026-10-28" />
      </QueryClientProvider>,
    );
    await screen.findByText('0 из 2,75 л');
    await userEvent.setup().click(glass(2));
    view.unmount();
    expect(puts).toEqual([{ url: '/api/me/water/2026-10-28', body: { glasses: 2 } }]);
  });

  it('the screen going dark sends the tap waiting', async () => {
    renderCards();
    await screen.findByText('0 из 2,75 л');
    await userEvent.setup().click(glass(5));
    Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
    Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true });
    expect(puts.map((p) => p.body)).toEqual([{ glasses: 5 }]);
    // Sent once: the pause has nothing left to send.
    await new Promise((r) => setTimeout(r, 500));
    expect(puts).toHaveLength(1);
  });

  it('the same day on two screens is one value', async () => {
    renderCards(2);
    const [a, b] = await screen.findAllByText('0 из 2,75 л');
    expect(a && b).toBeTruthy();
    await userEvent.setup().click(glass(4, screen.getByRole('region', { name: 'card 0' })));
    expect(
      within(screen.getByRole('region', { name: 'card 1' })).getByText('1 из 2,75 л'),
    ).toBeTruthy();
  });
});

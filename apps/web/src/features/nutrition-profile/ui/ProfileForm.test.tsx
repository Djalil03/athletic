import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ProfileForm } from './ProfileForm';

afterEach(() => vi.unstubAllGlobals());

describe('ProfileForm: the ranges name their bounds (task 062)', () => {
  it('height 90 and weight 10: «Рост — от 100 до 250 см», «Вес — от 20 до 400 кг», nothing sent', async () => {
    const fetchMock = vi.fn(() => Promise.resolve(new Response('{}', { status: 200 })));
    vi.stubGlobal('fetch', fetchMock);
    render(
      <QueryClientProvider client={new QueryClient()}>
        <ProfileForm profile={null} latestWeightKg={null} onSaved={() => undefined} />
      </QueryClientProvider>,
    );
    const user = userEvent.setup();
    await user.type(screen.getByLabelText(/Дата рождения/), '1995-05-05');
    await user.type(screen.getByLabelText(/Рост/), '90');
    await user.type(screen.getByLabelText(/^Вес/), '10');
    await user.click(screen.getByRole('button', { name: /Сохранить|Рассчитать|Готово|Далее/ }));
    expect(await screen.findByText('Рост — от 100 до 250 см')).toBeTruthy();
    expect(screen.getByText('Вес — от 20 до 400 кг')).toBeTruthy();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

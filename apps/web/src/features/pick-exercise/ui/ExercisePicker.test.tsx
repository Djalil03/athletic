import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ExerciseListItemDto } from '@/shared/api';
import { Toaster } from '@/shared/ui';
import { ExercisePicker } from './ExercisePicker';

const item = (id: string, name: string, patch: Partial<ExerciseListItemDto> = {}) =>
  ({
    id,
    slug: id,
    name,
    technique: null,
    equipment: ['barbell'],
    primaryMuscles: ['lats'],
    secondaryMuscles: [],
    movements: [],
    bodyweightLoaded: false,
    repTolerance: 1,
    category: 'strength',
    level: 'beginner',
    images: [`exercises/${id}/0.webp`],
    aliases: [],
    translationStatus: 'reviewed',
    recent: false,
    own: false,
    ...patch,
  }) as ExerciseListItemDto;

const PULL = item('pullups', 'Подтягивания', { equipment: ['body-only', 'pull-up-bar'] });
const CHIN = item('chin-up', 'Подтягивания обратным хватом', { recent: true });
const ROW = item('barbell-row', 'Тяга штанги в наклоне', { primaryMuscles: ['upper-back'] });

let requests: URL[] = [];
let patched: unknown[] = [];
let created: unknown[] = [];
function serve({ gym = null as string[] | null, fail = false } = {}) {
  requests = [];
  patched = [];
  created = [];
  let profile = {
    id: 'u',
    email: 'a@b.c',
    displayName: 'A',
    locale: 'ru',
    role: 'user',
    gymEquipment: gym,
  };
  vi.stubGlobal(
    'fetch',
    vi.fn((input: string, init?: RequestInit) => {
      const url = new URL(input, 'http://localhost');
      const json = (body: unknown, status = 200) =>
        Promise.resolve(
          new Response(JSON.stringify(body), {
            status,
            headers: { 'content-type': 'application/json' },
          }),
        );
      if (url.pathname === '/api/me' && init?.method === 'PATCH') {
        const body = JSON.parse(init.body as string) as { gymEquipment: string[] | null };
        patched.push(body);
        profile = { ...profile, gymEquipment: body.gymEquipment };
        return json(profile);
      }
      if (url.pathname === '/api/me') return json(profile);
      if (url.pathname === '/api/me/exercises' && init?.method === 'POST') {
        const body = JSON.parse(init.body as string) as { name: string; primaryMuscle: string };
        created.push(body);
        if (!body.primaryMuscle) return json({ message: 'invalid_exercise' }, 400);
        return json(
          {
            ...item('own-1', body.name, { own: true, primaryMuscles: [body.primaryMuscle] }),
            mechanic: null,
            force: null,
            steps: [],
            similarTo: null,
          },
          201,
        );
      }
      if (url.pathname === '/api/exercises') {
        requests.push(url);
        if (fail) return json({ statusCode: 500, message: 'boom' }, 500);
        const q = url.searchParams.get('query') ?? '';
        const items = q === 'zzz' ? [] : q ? [PULL, CHIN] : [CHIN, PULL, ROW];
        return json({ items, nextCursor: null });
      }
      return json(null);
    }),
  );
}
afterEach(() => vi.unstubAllGlobals());

const renderPicker = (props: Partial<Parameters<typeof ExercisePicker>[0]> = {}) => {
  const onPick = vi.fn();
  const onOpenChange = vi.fn();
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <ExercisePicker
        open
        onOpenChange={onOpenChange}
        title="+ упражнение"
        onPick={onPick}
        {...props}
      />
      <Toaster />
    </QueryClientProvider>,
  );
  return { onPick, onOpenChange };
};
const last = () => requests.at(-1)!.searchParams;

describe('ExercisePicker', () => {
  it('the search has the focus; typing searches after a pause; a tap picks and closes', async () => {
    serve();
    const { onPick, onOpenChange } = renderPicker();
    const search = screen.getByRole('combobox', { name: 'Найти упражнение' });
    await waitFor(() => expect(document.activeElement).toBe(search));
    await userEvent.setup().type(search, 'подтягиваня');
    await waitFor(() => expect(last().get('query')).toBe('подтягиваня'));
    const option = await screen.findByRole('option', { name: /^Подтягивания обратным хватом/ });
    expect(within(option).getByText('недавнее')).toBeTruthy();
    await userEvent.setup().click(screen.getByRole('option', { name: /^Подтягивания Широчайшие/ }));
    expect(onPick).toHaveBeenCalledWith(PULL);
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('replacing: the list is asked for by the exercise; a typed text drops it (066)', async () => {
    serve();
    renderPicker({ similarTo: 'bench-press' });
    await screen.findByRole('option', { name: /^Тяга штанги/ });
    expect(last().get('similarTo')).toBe('bench-press');
    await userEvent.setup().type(screen.getByRole('combobox'), 'жим');
    await waitFor(() => expect(last().get('query')).toBe('жим'));
    expect(last().get('similarTo')).toBeNull();
  });

  it('arrows move through the results, Enter picks', async () => {
    serve();
    const { onPick } = renderPicker();
    const search = screen.getByRole('combobox');
    await screen.findByRole('option', { name: /^Тяга штанги/ });
    const user = userEvent.setup();
    await user.click(search);
    await user.keyboard('{ArrowDown}{ArrowDown}');
    const active = search.getAttribute('aria-activedescendant')!;
    expect(document.getElementById(active)?.textContent).toMatch(/^Тяга штанги/);
    await user.keyboard('{ArrowUp}{Enter}');
    expect(onPick).toHaveBeenCalledWith(PULL);
  });

  it('«Мой зал» is on when the profile has one; off sends no myGym', async () => {
    serve({ gym: ['barbell', 'dumbbells'] });
    renderPicker();
    const gym = await screen.findByRole('button', { name: 'Мой зал' });
    await waitFor(() => expect(gym.getAttribute('aria-pressed')).toBe('true'));
    await waitFor(() => expect(last().get('myGym')).toBe('true'));
    await userEvent.setup().click(gym);
    await waitFor(() => expect(last().get('myGym')).toBeNull());
  });

  it('filters by panel: a muscle group, equipment, category; each chosen one has its ×', async () => {
    serve();
    renderPicker();
    const user = userEvent.setup();
    await screen.findByRole('option', { name: /^Тяга штанги/ });

    await user.click(screen.getByRole('button', { name: 'Мышцы' }));
    await user.click(
      within(screen.getByRole('group', { name: 'Спина' })).getByRole('button', {
        name: 'Вся группа',
      }),
    );
    await waitFor(() => expect(last().get('muscleGroup')).toBe('back'));

    await user.click(screen.getByRole('button', { name: /^Оборудование/ }));
    await user.click(screen.getByRole('button', { name: 'Штанга' }));
    await user.click(screen.getByRole('button', { name: 'Гантели' }));
    await waitFor(() => expect(last().getAll('equipment')).toEqual(['barbell', 'dumbbells']));

    await user.click(screen.getByRole('button', { name: /^Категория/ }));
    await user.click(screen.getByRole('button', { name: 'Растяжка' }));
    await waitFor(() => expect(last().getAll('category')).toEqual(['stretching']));

    await user.click(screen.getByRole('button', { name: 'Убрать фильтр: Штанга' }));
    await waitFor(() => expect(last().getAll('equipment')).toEqual(['dumbbells']));
    await user.click(screen.getByRole('button', { name: 'Убрать фильтр: Спина' }));
    await waitFor(() => expect(last().get('muscleGroup')).toBeNull());
  });

  it('«Сохранить как мой зал» saves the equipment to the profile and switches the gym on', async () => {
    serve();
    renderPicker();
    const user = userEvent.setup();
    expect(screen.queryByRole('button', { name: 'Мой зал' })).toBeNull();
    await user.click(screen.getByRole('button', { name: /^Оборудование/ }));
    await user.click(screen.getByRole('button', { name: 'Штанга' }));
    await user.click(screen.getByRole('button', { name: 'Турник' }));
    await user.click(screen.getByRole('button', { name: 'Сохранить как мой зал' }));
    await waitFor(() => expect(patched).toEqual([{ gymEquipment: ['barbell', 'pull-up-bar'] }]));
    expect(await screen.findByText('Мой зал сохранён')).toBeTruthy();
    const gym = screen.getByRole('button', { name: 'Мой зал' });
    expect(gym.getAttribute('aria-pressed')).toBe('true');
    await waitFor(() => {
      expect(last().get('myGym')).toBe('true');
      expect(last().getAll('equipment')).toEqual([]);
    });
  });

  it('the alternatives first while nothing is typed; the excluded one is not offered', async () => {
    serve();
    renderPicker({ alternatives: [ROW, CHIN], exclude: ['chin-up'] });
    const alts = await screen.findByRole('group', { name: 'Альтернативы' });
    expect(
      within(alts)
        .getAllByRole('option')
        .map((o) => o.textContent),
    ).toEqual([expect.stringMatching(/^Тяга штанги/)]);
    const catalog = await screen.findByRole('group', { name: 'Каталог' });
    expect(
      within(catalog)
        .getAllByRole('option')
        .map((o) => o.textContent),
    ).toEqual([expect.stringMatching(/^Подтягивания/)]);
  });

  it('nothing found; an error offers «Повторить»', async () => {
    serve();
    renderPicker();
    await userEvent.setup().type(screen.getByRole('combobox'), 'zzz');
    expect(await screen.findByText('Ничего не нашлось')).toBeTruthy();
    vi.unstubAllGlobals();
    serve({ fail: true });
    await userEvent.setup().type(screen.getByRole('combobox'), 'q');
    const retry = await screen.findByRole('button', { name: 'Повторить' });
    const before = requests.length;
    await userEvent.setup().click(retry);
    await waitFor(() => expect(requests.length).toBeGreaterThan(before));
  });
});

describe('ExercisePicker: «Своё упражнение» (task 028)', () => {
  it('nothing exact: «Создать «…»» makes one from the text and picks it at once', async () => {
    serve();
    const { onPick } = renderPicker();
    const user = userEvent.setup();
    await user.type(screen.getByRole('combobox'), 'zzz');
    await user.click(await screen.findByRole('button', { name: 'Создать «zzz»' }));
    const form = await screen.findByRole('dialog', { name: 'Своё упражнение' });
    expect(within(form).getByLabelText<HTMLInputElement>(/^Название/).value).toBe('zzz');

    // The primary muscle is required: nothing is sent without it.
    await user.click(within(form).getByRole('button', { name: 'Создать' }));
    expect(within(form).getByRole('alert').textContent).toBe('Обязательное поле');
    expect(created).toEqual([]);

    await user.click(
      within(within(form).getByRole('group', { name: 'Спина' })).getByRole('button', {
        name: 'Широчайшие',
      }),
    );
    await user.click(within(form).getByRole('switch', { name: /Вес тела \+ отягощение/ }));
    await user.click(within(form).getByRole('button', { name: 'Создать' }));
    await waitFor(() => expect(onPick).toHaveBeenCalled());
    expect(created).toEqual([
      {
        name: 'zzz',
        primaryMuscle: 'lats',
        secondaryMuscles: [],
        equipment: [],
        bodyweightLoaded: true,
      },
    ]);
    expect(onPick.mock.calls[0][0]).toMatchObject({ id: 'own-1', name: 'zzz', own: true });
  });

  it('an exact match offers no «Создать»', async () => {
    serve();
    renderPicker();
    await userEvent.setup().type(screen.getByRole('combobox'), 'подтягивания');
    await screen.findByRole('option', { name: /^Подтягивания Широчайшие/ });
    expect(screen.queryByRole('button', { name: /^Создать/ })).toBeNull();
  });
});

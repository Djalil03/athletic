import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { MealParseDto, ParsedFoodDto } from '@/shared/api';
import { localIsoDate } from '@/shared/lib';
import { SayFood } from './SayFood';

const line = (patch: Partial<ParsedFoodDto>): ParsedFoodDto => ({
  text: 'картошка вареная',
  foodId: 'potato',
  name: 'Картофель отварной',
  grams: 200,
  amount: null,
  unit: null,
  kcal: 164,
  protein: 4,
  fat: 0.8,
  carbs: 33.4,
  source: 'base',
  needsConfirm: false,
  amountEstimated: false,
  ...patch,
});
const POTATO_CHICKEN: MealParseDto = {
  mode: 'ai',
  items: [
    line({}),
    line({
      text: 'курицей',
      foodId: 'chicken',
      name: 'Куриная грудка отварная',
      grams: 150,
      kcal: 230,
      protein: 44.7,
      fat: 5.4,
      carbs: 0,
      amountEstimated: true,
    }),
  ],
};

let calls: { method: string; url: string; body: unknown }[] = [];
let answer: MealParseDto = POTATO_CHICKEN;
beforeEach(() => {
  calls = [];
  answer = POTATO_CHICKEN;
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string, init?: RequestInit) => {
      const method = init?.method ?? 'GET';
      const body = init?.body ? (JSON.parse(init.body as string) as Record<string, unknown>) : null;
      calls.push({ method, url, body });
      const json = (b: unknown, status = 200) =>
        Promise.resolve(
          new Response(JSON.stringify(b), {
            status,
            headers: { 'content-type': 'application/json' },
          }),
        );
      if (url.endsWith('/parse')) return json(answer);
      if (url.includes('/frequent')) return json([]);
      if (url.endsWith('/me/foods'))
        return json({ id: body?.ingredients ? 'dish-1' : 'own-1', name: body?.name }, 201);
      if (url.endsWith('/entries')) return json({ id: `e${String(calls.length)}` }, 201);
      if (url.endsWith('/pins')) return json({ id: 'pin-1' }, 201);
      return json(null);
    }),
  );
});
afterEach(() => vi.unstubAllGlobals());

const renderSay = (onCreate = vi.fn(), onDone = vi.fn()) => {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <SayFood
        mealId="breakfast"
        mealTitle="Завтрак"
        date="2026-10-28"
        onCreate={onCreate}
        onDone={onDone}
      />
    </QueryClientProvider>,
  );
  return { onCreate, onDone };
};
const posts = (end: string) => calls.filter((c) => c.method === 'POST' && c.url.endsWith(end));

describe('SayFood (task 056, SPEC app-v2 N3)', () => {
  it('Ctrl+Enter counts; grams step and the total follows; «Добавить» writes a line each', async () => {
    const { onDone } = renderSay();
    const user = userEvent.setup();
    await user.type(screen.getByLabelText('Что съели'), 'картошка вареная с курицей');
    await user.keyboard('{Control>}{Enter}{/Control}');
    expect(await screen.findByText('Картофель отварной')).toBeTruthy();
    expect(posts('/parse')[0].body).toEqual({
      text: 'картошка вареная с курицей',
      date: localIsoDate(),
    });
    expect(screen.getByText(/^Итого/).textContent).toContain('394 ккал');
    // The chicken's amount was guessed: «примерно».
    const chicken = screen.getByText('Куриная грудка отварная').closest('li')!;
    expect(within(chicken).getByText('примерно')).toBeTruthy();

    await user.click(screen.getByRole('button', { name: 'Больше: Картофель отварной' }));
    expect(screen.getByLabelText<HTMLInputElement>('Картофель отварной, граммы').value).toBe('225');
    expect(screen.getByText(/^Итого/).textContent).toContain('415 ккал');

    await user.click(screen.getByRole('button', { name: 'Добавить в «Завтрак»' }));
    await waitFor(() => expect(onDone).toHaveBeenCalled());
    const entries = posts('/entries').map((c) => c.body as Record<string, unknown>);
    expect(entries.map((e) => [e.foodId, e.grams, e.mealId])).toEqual([
      ['potato', 225, 'breakfast'],
      ['chicken', 150, 'breakfast'],
    ]);
    expect(new Set(entries.map((e) => e.clientId)).size).toBe(2);
  });

  it('«200 г риса»: the cooked one shows «отварной»; a tap makes it dry, counted again; it is the dry one that is written (task 065)', async () => {
    answer = {
      mode: 'basic',
      items: [
        line({
          text: 'риса',
          foodId: 'rice-cooked',
          name: 'Рис отварной',
          grams: 200,
          unit: 'g',
          amount: 200,
          kcal: 260,
          protein: 5.4,
          fat: 0.6,
          carbs: 56.4,
          form: 'cooked',
          alternative: {
            foodId: 'rice-dry',
            name: 'Рис белый сухой',
            form: 'dry',
            grams: 200,
            per100: { kcal: 344, protein: 6.7, fat: 0.7, carbs: 78.9 },
          },
        }),
      ],
    };
    const { onDone } = renderSay();
    const user = userEvent.setup();
    await user.type(screen.getByLabelText('Что съели'), '200 г риса');
    await user.click(screen.getByRole('button', { name: 'Посчитать' }));
    expect(await screen.findByText('Рис отварной')).toBeTruthy();
    expect(screen.getByText(/^Итого/).textContent).toContain('260 ккал');

    await user.click(screen.getByRole('button', { name: /Рис отварной: отварной.*«сухой»/ }));
    expect(screen.getByText('Рис белый сухой')).toBeTruthy();
    expect(screen.getByText(/^Итого/).textContent).toContain('688 ккал');
    expect(screen.getByRole('button', { name: /Рис белый сухой: сухой.*«отварной»/ })).toBeTruthy();

    await user.click(screen.getByRole('button', { name: 'Добавить в «Завтрак»' }));
    await waitFor(() => expect(onDone).toHaveBeenCalled());
    expect(
      posts('/entries').map((c) => [
        (c.body as { foodId: string }).foodId,
        (c.body as { grams: number }).grams,
      ]),
    ).toEqual([['rice-dry', 200]]);
  });

  it('an estimate is «примерно» and gets a food of its own; not found leads to «Создать своё»', async () => {
    answer = {
      mode: 'ai',
      items: [
        line({
          text: 'опунция',
          foodId: null,
          name: 'Опунция жареная',
          source: 'estimate',
          grams: 200,
          kcal: 300,
          protein: 2,
          fat: 18,
          carbs: 30,
        }),
        line({ text: 'бозбаш', foodId: null, name: 'бозбаш', source: 'unknown', kcal: 0 }),
      ],
    };
    const { onCreate, onDone } = renderSay();
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'плов и салат' }));
    expect(await screen.findByText('Не нашли «бозбаш»')).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Создать своё' }));
    expect(onCreate).toHaveBeenCalledWith('бозбаш');

    await user.click(screen.getByRole('button', { name: 'Добавить в «Завтрак»' }));
    await waitFor(() => expect(onDone).toHaveBeenCalled());
    expect(posts('/me/foods')[0].body).toEqual({
      name: 'Опунция жареная',
      kcal: 150,
      protein: 1,
      fat: 9,
      carbs: 15,
      measures: [],
      estimate: true,
    });
    expect(posts('/entries')).toHaveLength(1);
    expect(posts('/entries')[0].body).toMatchObject({ foodId: 'own-1', grams: 200 });
  });

  it('the basic reading says so; over 3 kg asks «Точно … г?» first', async () => {
    answer = { mode: 'basic', items: [line({ grams: 3500, kcal: 2870 })] };
    renderSay();
    const user = userEvent.setup();
    await user.type(screen.getByLabelText('Что съели'), '3,5 кг картошки');
    await user.click(screen.getByRole('button', { name: 'Посчитать' }));
    expect(await screen.findByText('простой разбор')).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Добавить в «Завтрак»' }));
    expect(posts('/entries')).toHaveLength(0);
    await user.click(screen.getByRole('button', { name: /^Точно 3\s500 г\? Добавить$/ }));
    await waitFor(() => expect(posts('/entries')).toHaveLength(1));
    expect(posts('/entries')[0].body).toMatchObject({ grams: 3500, confirm: true });
  });

  it('«Сохранить как моё блюдо»: named from the phrase, made of its lines, pinned in the meal', async () => {
    renderSay();
    const user = userEvent.setup();
    await user.type(screen.getByLabelText('Что съели'), 'картошка вареная с курицей');
    await user.click(screen.getByRole('button', { name: 'Посчитать' }));
    await screen.findByText('Картофель отварной');
    await user.click(screen.getByRole('button', { name: 'Сохранить как моё блюдо' }));
    expect(screen.getByLabelText<HTMLInputElement>('Название блюда').value).toBe(
      'Картошка вареная с курицей',
    );
    await user.click(screen.getByRole('button', { name: 'Сохранить' }));
    await waitFor(() => expect(posts('/pins')).toHaveLength(1));
    expect(posts('/me/foods')[0].body).toEqual({
      name: 'Картошка вареная с курицей',
      ingredients: [
        { foodId: 'potato', grams: 200 },
        { foodId: 'chicken', grams: 150 },
      ],
    });
    expect(posts('/pins')[0].body).toEqual({ mealId: 'breakfast', foodId: 'dish-1' });
    expect(posts('/entries')).toHaveLength(0);
  });
});

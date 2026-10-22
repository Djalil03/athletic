import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import type { ExerciseCardDto, ExerciseHistoryDto } from '@/shared/api';
import { ExerciseCard } from './ExerciseCard';
import { setsLine } from './ExerciseHistoryCard';

const card: ExerciseCardDto = {
  id: 'pull',
  slug: 'weighted-pull-up',
  name: 'Подтягивания с отягощением',
  technique: null,
  equipment: ['pull-up-bar', 'dip-belt'],
  primaryMuscles: ['lats'],
  secondaryMuscles: ['biceps', 'rear-delts'],
  movements: [],
  bodyweightLoaded: true,
  repTolerance: 0.9,
  category: 'strength',
  level: 'intermediate',
  mechanic: 'compound',
  force: 'pull',
  images: ['exercises/weighted-pull-up/0.webp', 'exercises/weighted-pull-up/1.webp'],
  aliases: ['подтягивания с весом'],
  translationStatus: 'reviewed',
  own: false,
  steps: ['Повесьте блин на пояс.', 'Подтянитесь до подбородка над перекладиной.'],
};
const history: ExerciseHistoryDto = {
  last: {
    performedOn: '2026-10-14',
    sets: [
      { load: 22.5, totalLoad: 102.5, reps: 7 },
      { load: 22.5, totalLoad: 102.5, reps: 7 },
      { load: 22.5, totalLoad: 102.5, reps: 7 },
    ],
  },
  bestOneRepMax: 136.25,
  points: [
    { performedOn: '2026-10-07', oneRepMax: 130 },
    { performedOn: '2026-10-14', oneRepMax: 136.25 },
  ],
};

describe('ExerciseCard (task 027)', () => {
  it('names, kind, muscles in words, the steps and my history', () => {
    render(<ExerciseCard card={card} history={history} />);
    expect(screen.getByRole('heading', { level: 1, name: card.name })).toBeTruthy();
    expect(screen.getByText('подтягивания с весом')).toBeTruthy();
    for (const badge of ['Силовые', 'Средний', 'Турник', 'Пояс с цепью'])
      expect(screen.getByText(badge)).toBeTruthy();
    expect(screen.getByText('широчайшие')).toBeTruthy();
    expect(screen.getByText('бицепс, задняя дельта')).toBeTruthy();
    const steps = screen.getByRole('list');
    expect(
      within(steps)
        .getAllByRole('listitem')
        .map((li) => li.textContent),
    ).toEqual(card.steps);
    expect(screen.getByText('14 окт · 3 × +22,5 × 7')).toBeTruthy();
    expect(screen.getByText('Лучший 1ПМ с весом тела')).toBeTruthy();
    expect(screen.getByText('136,25 кг')).toBeTruthy();
    expect(screen.queryByText('перевод проверяется')).toBeNull();
  });

  it('nothing done yet; a machine translation is marked', () => {
    render(
      <ExerciseCard
        card={{ ...card, translationStatus: 'machine' }}
        history={{ last: null, bestOneRepMax: null, points: [] }}
      />,
    );
    expect(screen.getByText('Ещё не делали')).toBeTruthy();
    expect(screen.getByText('перевод проверяется')).toBeTruthy();
  });

  it('the two positions: a tap or a dot shows the other one', async () => {
    render(<ExerciseCard card={card} history={history} />);
    const user = userEvent.setup();
    const end = screen.getByRole('button', { name: 'Конец' });
    expect(end.getAttribute('aria-pressed')).toBe('false');
    await user.click(screen.getByRole('button', { name: `${card.name}: Начало` }));
    expect(end.getAttribute('aria-pressed')).toBe('true');
    await user.click(screen.getByRole('button', { name: 'Начало' }));
    expect(screen.getByRole('button', { name: 'Начало' }).getAttribute('aria-pressed')).toBe(
      'true',
    );
  });

  it('a set line: the same sets as "3 × …", different ones one by one', () => {
    expect(setsLine([{ load: 100, totalLoad: 100, reps: 5 }], false, 'ru')).toBe('100 × 5');
    expect(
      setsLine(
        [
          { load: 20, totalLoad: 100, reps: 6 },
          { load: 0, totalLoad: 80, reps: 8 },
        ],
        true,
        'ru',
      ),
    ).toBe('+20 × 6, 0 × 8');
  });
});

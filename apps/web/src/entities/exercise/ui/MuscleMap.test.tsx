import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { MUSCLES } from '@athletic/core';
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { BACK, FRONT } from './muscle-map.data';
import { MuscleMap, sidesOf } from './MuscleMap';

/** The muscle keys of an asset file, as the designer drew them. */
const assetKeys = (view: 'front' | 'back') =>
  new Set(
    [
      // Tests run in apps/web.
      ...readFileSync(
        resolve(process.cwd(), `../../docs/design/muscle-map/${view}.svg`),
        'utf8',
      ).matchAll(/data-muscle="([^"]+)"/g),
    ].map((m) => m[1]),
  );

describe('MuscleMap (task 030)', () => {
  it('every muscle of the vocabulary is in the asset, on one side or both; nothing else is', () => {
    const drawn = new Set([...Object.keys(FRONT.muscles), ...Object.keys(BACK.muscles)]);
    expect([...drawn].sort()).toEqual([...MUSCLES].sort());
    // The data is the asset: regenerate it (pnpm --filter @athletic/web muscle-map) when this fails.
    expect(new Set(Object.keys(FRONT.muscles))).toEqual(assetKeys('front'));
    expect(new Set(Object.keys(BACK.muscles))).toEqual(assetKeys('back'));
  });

  it('pull-ups: lats primary, biceps and rear delts secondary, front and back', () => {
    const { container } = render(
      <MuscleMap primary={['lats']} secondary={['biceps', 'rear-delts']} />,
    );
    expect(
      screen.getByRole('img', {
        name: 'Основные: широчайшие. Вспомогательные: бицепс, задняя дельта.',
      }),
    ).toBeTruthy();
    const lit = (state: string) =>
      [...container.querySelectorAll(`[data-lit="${state}"]`)].map((p) =>
        p.getAttribute('data-muscle'),
      );
    // Each muscle twice: the left half and the mirrored right one.
    expect(lit('primary')).toEqual(['lats', 'lats']);
    expect(new Set(lit('secondary'))).toEqual(new Set(['biceps', 'rear-delts']));
    expect(container.querySelectorAll('svg')).toHaveLength(2);
  });

  it('a squat: quads (front) and glutes (back) — both sides', () => {
    const { container } = render(<MuscleMap primary={['quads', 'glutes']} />);
    expect(container.querySelectorAll('svg')).toHaveLength(2);
    expect(container.querySelectorAll('[data-lit="primary"]')).toHaveLength(4);
  });

  it('one side when every lit muscle is on it; side asks for one', () => {
    expect(sidesOf(['lats', 'upper-back', 'rear-delts'])).toEqual(['back']);
    expect(sidesOf(['chest', 'front-delts'])).toEqual(['front']);
    // Seen from both sides: not enough to pick one.
    expect(sidesOf(['side-delts'])).toEqual(['front', 'back']);
    expect(sidesOf(['lats', 'biceps'])).toEqual(['front', 'back']);
    expect(sidesOf(['chest'], 'back')).toEqual(['back']);
    const { container } = render(<MuscleMap primary={['hamstrings']} />);
    expect(container.querySelectorAll('svg')).toHaveLength(1);
  });
});

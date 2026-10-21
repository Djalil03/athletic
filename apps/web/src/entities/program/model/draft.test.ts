import { describe, expect, it } from 'vitest';
import {
  defaultMethod,
  emptyProgram,
  programInputOf,
  withVariants,
  type ProgramForm,
} from './draft';

const program = (): ProgramForm => ({
  ...emptyProgram(),
  variants: ['strength', 'volume'],
  progression: {
    strength: { type: 'waveReview', increments: [2.5, 5] },
    volume: { type: 'none' },
  },
});

describe('progression in the programme draft', () => {
  it('a new variant gets no increases; renaming keeps the method, removing drops it', () => {
    const next = withVariants(program(), [
      { name: 'power', from: 'strength' },
      { name: 'endurance', from: null },
    ]);
    expect(next.progression).toEqual({
      power: { type: 'waveReview', increments: [2.5, 5] },
      endurance: { type: 'none' },
    });
  });

  it('sends a method for every variant, none where the form has none', () => {
    const f = { ...program(), variants: ['strength', 'volume', 'peak'] };
    expect(programInputOf(f).progression).toEqual({
      strength: { type: 'waveReview', increments: [2.5, 5] },
      volume: { type: 'none' },
      peak: { type: 'none' },
    });
  });

  it('switching to the wave review starts with 2,5 and 5', () => {
    expect(defaultMethod('waveReview')).toEqual({ type: 'waveReview', increments: [2.5, 5] });
    expect(emptyProgram().progression).toEqual({ strength: { type: 'none' } });
  });
});

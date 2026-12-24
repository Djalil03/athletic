import { describe, expect, it } from 'vitest';
import { nominativeReadings, splitDryWords } from './food-form';

describe('splitDryWords (task 065)', () => {
  it('takes «сухой / сырой / крупа» (any case) out of the name', () => {
    expect(splitDryWords('сухого риса')).toEqual({ name: 'риса', dry: true });
    expect(splitDryWords('сырых макарон')).toEqual({ name: 'макарон', dry: true });
    expect(splitDryWords('гречневой крупы')).toEqual({ name: 'гречневой', dry: true });
    expect(splitDryWords('гречка сухая')).toEqual({ name: 'гречка', dry: true });
  });

  it('kk and en words', () => {
    expect(splitDryWords('құрғақ күріш')).toEqual({ name: 'күріш', dry: true });
    expect(splitDryWords('dry rice')).toEqual({ name: 'rice', dry: true });
    expect(splitDryWords('raw buckwheat')).toEqual({ name: 'buckwheat', dry: true });
  });

  it('nothing dry said — the name as it is; only a dry word — kept, dry', () => {
    expect(splitDryWords('риса')).toEqual({ name: 'риса', dry: false });
    expect(splitDryWords('крупа')).toEqual({ name: 'крупа', dry: true });
    // A word that only starts alike is not one: «сыр» is cheese, «сухарики» are not «сухой».
    expect(splitDryWords('сыр')).toEqual({ name: 'сыр', dry: false });
    expect(splitDryWords('сухарики')).toEqual({ name: 'сухарики', dry: false });
  });
});

describe('nominativeReadings (task 065)', () => {
  it('the genitive of a noun: риса, кефира, творога, курицы, гречки', () => {
    expect(nominativeReadings('риса')).toContain('рис');
    expect(nominativeReadings('кефира')).toContain('кефир');
    expect(nominativeReadings('творога')).toContain('творог');
    expect(nominativeReadings('курицы')).toContain('курица');
    expect(nominativeReadings('гречки')).toContain('гречка');
    expect(nominativeReadings('макарон')).toContain('макароны');
  });

  it('an adjective and a noun together', () => {
    expect(nominativeReadings('гречневой каши')).toContain('гречневая каша');
  });

  it('never the phrase itself; a short or numeric word stays', () => {
    expect(nominativeReadings('рис')).toEqual([]);
    expect(nominativeReadings('хлеб')).toEqual([]);
    expect(nominativeReadings('5 %')).toEqual([]);
  });
});

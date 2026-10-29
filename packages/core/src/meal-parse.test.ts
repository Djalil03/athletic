import { describe, expect, it } from 'vitest';
import { basicParse } from './meal-parse';

describe('basicParse (task 047, N4)', () => {
  it('«картошка вареная с курицей» → two parts', () => {
    expect(basicParse('картошка вареная с курицей')).toEqual([
      { text: 'картошка вареная' },
      { text: 'курицей' },
    ]);
  });

  it('«3 манты и кефир» → manty 3 pcs and kefir; «200 г творога» → 200 g', () => {
    expect(basicParse('3 манты и кефир')).toEqual([
      { text: 'манты', amount: 3, unit: 'pcs' },
      { text: 'кефир' },
    ]);
    expect(basicParse('200 г творога')).toEqual([{ text: 'творога', amount: 200, unit: 'g' }]);
    expect(basicParse('200г творога')).toEqual([{ text: 'творога', amount: 200, unit: 'g' }]);
  });

  it('words for numbers, spoons and glasses, the separators', () => {
    expect(basicParse('два яйца, хлеб + 2 ст. ложки сметаны плюс стакан кефира')).toEqual([
      { text: 'яйца', amount: 2, unit: 'pcs' },
      { text: 'хлеб' },
      { text: 'сметаны', amount: 2, unit: 'tbsp' },
      { text: 'кефира', amount: 1, unit: 'cup' },
    ]);
    expect(basicParse('1 стакан молока')).toEqual([{ text: 'молока', amount: 1, unit: 'cup' }]);
    expect(basicParse('порция плова')).toEqual([{ text: 'плова', amount: 1, unit: 'portion' }]);
    expect(basicParse('пару бананов')).toEqual([{ text: 'бананов', amount: 2, unit: 'pcs' }]);
  });

  it('a big plate and a little: the size of the usual portion', () => {
    expect(basicParse('тарелка борща и немного хлеба')).toEqual([
      { text: 'борща', size: 1.3 },
      { text: 'хлеба', size: 0.6 },
    ]);
    expect(basicParse('шаурма большая')).toEqual([{ text: 'шаурма', size: 1.3 }]);
  });

  it('Kazakh: «картоп пен тауық», «нан мен шай және алма» (task 058)', () => {
    expect(basicParse('картоп пен тауық').map((p) => p.text)).toEqual(['картоп', 'тауық']);
    expect(basicParse('нан мен шай және алма').map((p) => p.text)).toEqual(['нан', 'шай', 'алма']);
  });

  it('nothing left — nothing', () => {
    expect(basicParse('')).toEqual([]);
    expect(basicParse(' , и ')).toEqual([]);
  });
});

import { describe, expect, it } from 'vitest';
import { kk } from './kk';
import { ru } from './ru';

/**
 * Task 066: a line of the Kazakh interface that is the Russian one, word for word,
 * is either forgotten or a word that is the same in both languages. The second kind
 * is listed here with a reason; anything else fails the test.
 */
const SAME_ON_PURPOSE: Record<string, string> = {
  // Units: written the same in Kazakh.
  кг: 'unit',
  г: 'unit',
  см: 'unit',
  мл: 'unit',
  ккал: 'unit',
  '+кг': 'unit',
  '{{kg}} кг: {{error}}': 'unit',
  '~{{m}} мин': 'unit',
  '~{{n}} мин': 'unit',
  '{{n}} мин': 'unit',
  '+{{kg}} кг': 'unit',
  '+{{n}} ккал': 'unit',
  '+{{n}} г': 'unit',
  'Ккал: {{eaten}}': 'unit',
  Ккал: 'unit',
  '{{amount}} · {{grams}} г': 'unit',
  '{{grams}} г': 'unit',
  '+ {{name}} · {{kcal}} ккал': 'unit',
  '1 {{unit}} = {{grams}} г': 'unit',
  '1ПМ': 'unit',
  '1ПМ, {{name}}': 'unit',
  // Names of languages: each in its own.
  Русский: 'language name',
  Қазақша: 'language name',
  // Loanwords, written the same way in Kazakh (sports, kitchen and screen words).
  Профиль: 'loanword',
  Прогресс: 'loanword',
  Аккаунт: 'loanword',
  лицензия: 'loanword',
  Каталог: 'loanword',
  Механика: 'loanword',
  Прогрессия: 'loanword',
  Суперсет: 'loanword',
  Фокус: 'loanword',
  Рекорд: 'loanword',
  рекорд: 'loanword',
  Масса: 'loanword',
  порция: 'loanword',
  Штрихкод: 'loanword',
  Бренд: 'loanword',
  Трицепс: 'muscle',
  Бицепс: 'muscle',
  Кор: 'muscle',
  Квадрицепс: 'muscle',
  Пауэрлифтинг: 'sport',
  Стронгмен: 'sport',
  Плиометрика: 'sport',
  Кардио: 'sport',
  Статика: 'sport',
  Армрестлинг: 'sport',
  Стритлифтинг: 'sport',
  Пронация: 'sport',
  Супинация: 'sport',
  Штанга: 'equipment',
  Блок: 'equipment',
  Турник: 'equipment',
  Брусья: 'equipment',
  Эспандер: 'equipment',
  'EZ-гриф': 'equipment',
  Медбол: 'equipment',
  Фитбол: 'equipment',
  Ролик: 'equipment',
};

const flat = (o: unknown, path = '', out: Record<string, string> = {}) => {
  if (typeof o === 'string') out[path] = o;
  else if (o && typeof o === 'object')
    for (const [k, v] of Object.entries(o)) flat(v, path ? `${path}.${k}` : k, out);
  return out;
};

const ruLines = flat(ru);
const kkLines = flat(kk);
const sameLines = Object.keys(ruLines).filter(
  (key) => ruLines[key] === kkLines[key] && /[а-яё]/i.test(ruLines[key]),
);

describe('the Kazakh interface has no Russian lines (066)', () => {
  it('every line that equals the Russian one is on the list of words that are the same', () => {
    const forgotten = sameLines
      .filter((key) => !(ruLines[key] in SAME_ON_PURPOSE))
      .map((key) => `${key} = ${ruLines[key]}`);
    expect(forgotten).toEqual([]);
  });

  it('the list holds no word that is no longer the same', () => {
    const used = new Set(sameLines.map((key) => ruLines[key]));
    const stale = Object.keys(SAME_ON_PURPOSE).filter((word) => !used.has(word));
    expect(stale).toEqual([]);
  });
});

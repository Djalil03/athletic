/**
 * Dry or cooked, and the cases of a word (task 065): what «200 г риса» says about the food.
 * Grains, pasta and pulses in a meal are the cooked ones unless the phrase says «сухой», «сырой»
 * or «крупа» (and the kk / en words). Which food is the pair of which is data (the base), not
 * a guess from the name; here are only the words of the phrase.
 */

export type FoodForm = 'dry' | 'cooked';

/** The words that make a food dry: ru, kk, en, in any case. */
const DRY_WORD = new RegExp(
  '^(?:' +
    [
      // «сыр» is cheese, «сухари» are rusks: only the forms of the adjectives.
      'сух(?:ой|ого|ому|им|ом|ая|ую|ою|ое|ие|их|ими)',
      'сыр(?:ой|ого|ому|ым|ом|ая|ую|ою|ое|ые|ых|ыми)',
      'круп(?:а|ы|е|у|ой|ою)',
      'құрғақ\\p{L}*',
      'шикі\\p{L}*',
      'dry',
      'raw',
      'uncooked',
    ].join('|') +
    ')$',
  'iu',
);

/** The phrase without its dry words, and whether it had any: «сухого риса» → «риса», dry. */
export function splitDryWords(name: string): { name: string; dry: boolean } {
  const words = name.trim().split(/\s+/).filter(Boolean);
  const rest = words.filter((w) => !DRY_WORD.test(w));
  const dry = rest.length < words.length;
  // «крупа» alone is no name: keep it as said.
  return { name: rest.length ? rest.join(' ') : name.trim(), dry };
}

/** The endings of a case, and what they may be in the nominative: «риса» → «рис». */
const ENDINGS: [ending: string, nominative: string[]][] = [
  ['ого', ['ый', 'ой']],
  ['его', ['ий']],
  ['ых', ['ые']],
  ['ой', ['ая']],
  ['ую', ['ая']],
  ['ы', ['а']],
  ['и', ['а', 'я']],
  ['а', ['']],
  ['я', ['й', 'ь']],
  ['у', ['']],
];

/** What a word may be in the nominative (not the word itself); none for a short word. */
function nominativesOf(word: string): string[] {
  const w = word.toLowerCase();
  if (w.length < 4 || /\d/.test(w)) return [];
  const out: string[] = [];
  for (const [ending, nominative] of ENDINGS)
    if (w.endsWith(ending)) {
      const stem = w.slice(0, -ending.length);
      if (stem.length >= 2) out.push(...nominative.map((n) => stem + n));
      break;
    }
  // «макарон» → «макароны»: the genitive plural without its ending.
  if (/[нк]$/.test(w) && !/(ый|ой|ий)$/.test(w)) out.push(`${w}ы`);
  return out;
}

/**
 * The phrase as it may be said in the nominative — the words of a case turned to their likely
 * nominative, one reading of the phrase after another: «гречневой крупы» → [«гречневая крупа»].
 * Never the phrase itself; empty when no word changes.
 */
export function nominativeReadings(name: string): string[] {
  const words = name.trim().split(/\s+/).filter(Boolean);
  const options = words.map(nominativesOf);
  const readings: string[] = [];
  for (let k = 0; k < Math.max(0, ...options.map((o) => o.length)); k++)
    readings.push(words.map((w, i) => options[i]?.[k] ?? options[i]?.[0] ?? w).join(' '));
  return [...new Set(readings)].filter((r) => r !== words.join(' '));
}

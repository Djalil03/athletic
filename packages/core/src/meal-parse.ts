/**
 * The basic reading of a meal in words (task 047, SPEC app-v2 N4): no model, only the phrase —
 * parts split by «, », « и », « с », «+», « плюс »; amounts  in grams, pieces and spoons; a big
 * or a small plate. What each part is, the server finds in the base.
 */

export const MEAL_UNITS = ['g', 'pcs', 'portion', 'tbsp', 'tsp', 'cup'] as const;
export type MealUnit = (typeof MEAL_UNITS)[number];

export interface ParsedPart {
  /** The words left once the amount is taken out: «картошка вареная». */
  text: string;
  amount?: number;
  unit?: MealUnit;
  /** «тарелка», «большая» ×1,3; «маленькая», «немного» ×0,6 — of the usual portion. */
  size?: number;
}

export const PARSE_SIZES = { large: 1.3, small: 0.6 } as const;

// Kazakh too (task 058): «картоп пен тауық», «нан мен шай», «және».
const SEPARATORS =
  /\s*,\s*|\s+и\s+|\s+с\s+|\s+со\s+|\s*\+\s*|\s+плюс\s+|\s+(?:пен|мен|бен|және)\s+/i;
const WORD_NUMBERS: Record<string, number> = {
  один: 1,
  одна: 1,
  одно: 1,
  два: 2,
  две: 2,
  пару: 2,
  пара: 2,
  три: 3,
  четыре: 4,
  пять: 5,
  полтора: 1.5,
  половина: 0.5,
  пол: 0.5,
};
const UNITS: { re: RegExp; unit: MealUnit }[] = [
  { re: /^(г|гр|грамм\p{L}*|g)$/iu, unit: 'g' },
  { re: /^(шт|штук\p{L}*|штуки)$/iu, unit: 'pcs' },
  { re: /^(порци\p{L}*)$/iu, unit: 'portion' },
  { re: /^(ст\.?|столов\p{L}*)$/iu, unit: 'tbsp' },
  { re: /^(ч\.?|чайн\p{L}*)$/iu, unit: 'tsp' },
  { re: /^(стакан\p{L}*|кружк\p{L}*|чашк\p{L}*)$/iu, unit: 'cup' },
];
const SPOON = /^(ложк\p{L}*|л\.?)$/iu;
const LARGE = /^(тарелк\p{L}*|больш\p{L}*)$/iu;
const SMALL = /^(маленьк\p{L}*|немного|чуть-чуть|чуть)$/iu;
/** A separator left on its own at an edge of the phrase: «, и». */
const STOP_WORDS = new Set(['и', 'с', 'со', 'плюс', 'пен', 'мен', 'бен', 'және']);

const unitOf = (word: string): MealUnit | null => UNITS.find((u) => u.re.test(word))?.unit ?? null;
const numberOf = (word: string): number | null => {
  const n = word.replace(',', '.');
  if (/^\d+(\.\d+)?$/.test(n)) return Number(n);
  return WORD_NUMBERS[word.toLowerCase()] ?? null;
};

/** One part: an amount (a number or a word, with or without a unit), a size, the rest is text. */
function parsePart(part: string): ParsedPart | null {
  // «200г» → «200 г».
  const words = part
    .replace(/(\d)([^\d\s.,])/gu, '$1 $2')
    .split(/\s+/)
    .filter(Boolean);
  const out: ParsedPart = { text: '' };
  const rest: string[] = [];
  for (let i = 0; i < words.length; i++) {
    const word = words[i] ?? '';
    const n = numberOf(word);
    if (n !== null && out.amount === undefined) {
      out.amount = n;
      const next = words[i + 1];
      const unit = next ? unitOf(next) : null;
      // «2 ст. ложки», «1 ложка»: the spoon after the size word.
      if (unit === 'tbsp' || unit === 'tsp') {
        out.unit = unit;
        i += SPOON.test(words[i + 2] ?? '') ? 2 : 1;
      } else if (next && SPOON.test(next)) {
        out.unit = 'tbsp';
        i += 1;
      } else if (unit) {
        out.unit = unit;
        i += 1;
      } else out.unit = 'pcs';
      continue;
    }
    // A unit with no number first: «стакан кефира», «порция плова» — one of it. A lone «ст.» is
    // no unit without its spoon.
    const unit = i === 0 && out.amount === undefined ? unitOf(word) : null;
    if (unit === 'cup' || unit === 'portion') {
      out.amount = 1;
      out.unit = unit;
      continue;
    }
    if (LARGE.test(word)) out.size = PARSE_SIZES.large;
    else if (SMALL.test(word)) out.size = PARSE_SIZES.small;
    else if (!STOP_WORDS.has(word.toLowerCase())) rest.push(word);
  }
  out.text = rest.join(' ').trim();
  return out.text ? out : null;
}

/**
 * «картошка вареная с курицей» → [картошка вареная, курицей]; «3 манты и кефир» → [манты 3 pcs,
 * кефир]; «200 г творога» → [творога 200 g]. Parts with no words left are dropped.
 */
export function basicParse(text: string): ParsedPart[] {
  return text
    .trim()
    .split(SEPARATORS)
    .map((p) => parsePart(p.trim()))
    .filter((p): p is ParsedPart => p !== null);
}

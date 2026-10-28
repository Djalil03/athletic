import type { NutrientsDto, ParsedFoodDto } from '@/shared/api';

/** A line of «Словами» as it is edited: the answer, its grams now, a clientId of its own. */
export interface SayLine extends ParsedFoodDto {
  key: string;
  /** One per line: a repeat of «Добавить» writes nothing twice. */
  clientId: string;
  /** The values the answer gave for its grams: scaled when the grams change. */
  first: { grams: number } & NutrientsDto;
  /** A food made for an estimate («примерно»), once — its id. */
  createdFoodId?: string;
}

/** «Точно {n} г?» from this much on one line (as an entry, 042). */
export const CONFIRM_GRAMS = 3000;
export const MAX_GRAMS = 5000;

export const lineOf = (p: ParsedFoodDto, i: number): SayLine => ({
  ...p,
  key: `${String(i)}-${p.text}`,
  clientId: crypto.randomUUID(),
  first: { grams: p.grams, kcal: p.kcal, protein: p.protein, fat: p.fat, carbs: p.carbs },
});

/** − / + of the grams (SPEC app-v2 N3): 10 g up to 100, 25 g after. */
export function stepGrams(grams: number, dir: 1 | -1): number {
  const step = dir > 0 ? (grams < 100 ? 10 : 25) : grams <= 100 ? 10 : 25;
  const next = Math.round((grams + dir * step) / step) * step;
  return Math.min(MAX_GRAMS, Math.max(step, next));
}

const round1 = (v: number) => Math.round(v * 10) / 10;

/** The line at new grams: its values in proportion. */
export function withGrams(line: SayLine, grams: number): SayLine {
  const k = line.first.grams > 0 ? grams / line.first.grams : 0;
  return {
    ...line,
    grams,
    kcal: Math.round(line.first.kcal * k),
    protein: round1(line.first.protein * k),
    fat: round1(line.first.fat * k),
    carbs: round1(line.first.carbs * k),
  };
}

/** What goes into the meal: every line but those not found. */
export const writable = (lines: readonly SayLine[]) => lines.filter((l) => l.source !== 'unknown');

export function totalOf(lines: readonly SayLine[]): NutrientsDto {
  const sum = (k: keyof NutrientsDto) => round1(writable(lines).reduce((s, l) => s + l[k], 0));
  return {
    kcal: Math.round(sum('kcal')),
    protein: sum('protein'),
    fat: sum('fat'),
    carbs: sum('carbs'),
  };
}

/** Per 100 g of a line: a food of one's own for an estimate. */
export const per100Of = (line: SayLine) => {
  const k = line.first.grams > 0 ? 100 / line.first.grams : 0;
  return {
    kcal: round1(line.first.kcal * k),
    protein: round1(line.first.protein * k),
    fat: round1(line.first.fat * k),
    carbs: round1(line.first.carbs * k),
  };
};

/** «Картошка вареная с курицей» from the phrase: a dish's first name. */
export const dishNameOf = (text: string) => {
  const s = text.trim().replace(/\s+/g, ' ');
  return s ? s[0].toLocaleUpperCase() + s.slice(1) : '';
};

/** Examples without a history (SPEC app-v2 N3). */
export const DEFAULT_EXAMPLES = ['картошка варёная с курицей', '2 яйца и хлеб', 'плов и салат'];

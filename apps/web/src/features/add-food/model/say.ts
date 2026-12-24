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

/**
 * The line as the other form of its food (task 065: «отварной» ↔ «сухой»): the same grams when
 * they were said or set by hand, the other form's own portion when not; the values are counted
 * again from its per 100 g. The line it was becomes the way back.
 */
export function switchForm(line: SayLine): SayLine {
  const to = line.alternative;
  if (!to || !line.foodId || !line.form) return line;
  const edited = line.grams !== line.first.grams;
  const grams = edited || line.unit === 'g' ? line.grams : to.grams;
  const k = grams / 100;
  const values = {
    kcal: Math.round(to.per100.kcal * k),
    protein: round1(to.per100.protein * k),
    fat: round1(to.per100.fat * k),
    carbs: round1(to.per100.carbs * k),
  };
  return {
    ...line,
    foodId: to.foodId,
    name: to.name,
    form: to.form,
    grams,
    ...values,
    first: { grams, ...values },
    alternative: {
      foodId: line.foodId,
      name: line.name,
      form: line.form,
      grams: line.grams,
      per100: per100Of(line),
    },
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

/** Examples without a history (SPEC app-v2 N3): keys in the language of the screen (066). */
export const DEFAULT_EXAMPLE_KEYS = ['say.example1', 'say.example2', 'say.example3'] as const;

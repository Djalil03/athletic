import type { Locale } from '@athletic/core';

/** One reading may take this long; then the basic one (SPEC app-v2 N5). */
export const AI_TIMEOUT_MS = 8000;

const LANGUAGE: Record<Locale, string> = { ru: 'Russian', kk: 'Kazakh', en: 'English' };

/**
 * What the model is told (task 055): the parts of the meal, an amount for each (the usual
 * portion when none is said), the user's language, the JSON shape and nothing else.
 */
export const systemPrompt = (locale: Locale) => `You read a description of food someone ate.
Split it into items: one food or dish each. For every item give:
- name: the food as it is usually called, in ${LANGUAGE[locale]}, without the amount;
- amount and unit: what was said; unit is one of g, pcs, portion, tbsp, tsp, cup;
  if no amount was said, take the usual portion and set amountEstimated to true;
- per100: your estimate of kcal, protein, fat and carbs in 100 g of it.
Answer with JSON only, exactly of this shape:
{"items":[{"name":"...","amount":1,"unit":"portion","amountEstimated":true,"per100":{"kcal":0,"protein":0,"fat":0,"carbs":0}}]}`;

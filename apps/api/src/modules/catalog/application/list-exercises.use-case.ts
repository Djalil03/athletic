import type { Locale } from '@athletic/core';
import { Inject, Injectable } from '@nestjs/common';
import type { Id } from '../../../shared/kernel/index.js';
import type { Exercise, ExerciseFilter } from '../domain/exercise.js';
import { EXERCISE_REPOSITORY, type ExerciseRepository } from '../domain/ports.js';
import { toExerciseView, type ExerciseView } from './views.js';

/** How many a search returns: the notebook shows a short list under the field. */
const SEARCH_LIMIT = 20;

@Injectable()
export class ListExercises {
  constructor(@Inject(EXERCISE_REPOSITORY) private readonly exercises: ExerciseRepository) {}

  async execute(userId: Id, filter: ExerciseFilter, locale: Locale): Promise<ExerciseView[]> {
    const rows = await this.exercises.listVisible(userId, filter);
    const query = filter.query?.trim().toLocaleLowerCase(locale);
    if (!query) return rows.map((e) => toExerciseView(e, locale));
    // The catalogue is small: matched here, names that start with the text first.
    return rows
      .map((e) => ({ e, rank: rank(e, query, locale) }))
      .filter((x) => x.rank !== null)
      .sort((a, b) => a.rank! - b.rank!)
      .slice(0, SEARCH_LIMIT)
      .map((x) => toExerciseView(x.e, locale));
  }
}

/** 0: the name starts with the text, 1: contains it, null: no match (user language, then ru). */
function rank(e: Exercise, query: string, locale: Locale): number | null {
  const names = [locale, 'ru']
    .map((l) => e.translations.find((t) => t.locale === l)?.name)
    .filter((n): n is string => Boolean(n))
    .map((n) => n.toLocaleLowerCase(locale));
  if (names.some((n) => n.startsWith(query))) return 0;
  if (names.some((n) => n.includes(query)) || e.slug.includes(query)) return 1;
  return null;
}

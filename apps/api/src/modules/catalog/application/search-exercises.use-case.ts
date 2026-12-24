import type {
  Equipment,
  ExerciseCategory,
  ExerciseLevel,
  Locale,
  Muscle,
  MuscleGroup,
} from '@athletic/core';
import { Inject, Injectable } from '@nestjs/common';
import { pickTranslation, type Id } from '../../../shared/kernel/index.js';
import { ExerciseNotFoundError, InvalidCursorError } from '../domain/errors.js';
import type { Exercise } from '../domain/exercise.js';
import { defaultCategories, SEARCH_SETTINGS } from '../domain/exercise-search.js';
import { EXERCISE_REPOSITORY, type ExerciseRepository } from '../domain/ports.js';
import { toExerciseView, type ExerciseView } from './views.js';

/** An exercise in a list of the catalogue: enough for a row of the picker (task 026). */
export interface ExerciseListItemView extends ExerciseView {
  category: Exercise['category'];
  level: Exercise['level'];
  images: string[];
  /** Gym names in the shown language. */
  aliases: string[];
  /** Of the shown translation: a machine draft is marked "перевод проверяется". */
  translationStatus: 'machine' | 'reviewed';
  /** In the user's workouts of the last 30 days. */
  recent: boolean;
  /** The user's own exercise (task 028). */
  own: boolean;
}

/** The exercise card (task 027): everything above plus how it is done, step by step. */
export interface ExerciseCardView extends Omit<ExerciseListItemView, 'recent'> {
  mechanic: Exercise['mechanic'];
  force: Exercise['force'];
  steps: string[];
  /** For an own exercise: a shared one that looks the same (task 028, "Есть в каталоге"). */
  similarTo: { id: Id; slug: string; name: string } | null;
}

export interface ExercisePageView {
  items: ExerciseListItemView[];
  nextCursor: string | null;
}

export interface ExerciseSearchInput {
  query?: string;
  muscleGroup?: MuscleGroup;
  muscle?: Muscle;
  equipment?: Equipment[];
  myGym?: boolean;
  category?: ExerciseCategory[];
  level?: ExerciseLevel;
  /** Id of the exercise being replaced (task 066). */
  similarTo?: string;
  cursor?: string;
  limit?: number;
}

/** pg_trgm similarity from which an own exercise is "the same" as a shared one (task 028). */
const SIMILAR_TO_CATALOGUE = 0.6;

/** The cursor is opaque to clients: base64url of the offset into the ranked list. */
const encode = (offset: number) => Buffer.from(JSON.stringify({ o: offset })).toString('base64url');
function decode(cursor: string): number {
  try {
    const { o } = JSON.parse(Buffer.from(cursor, 'base64url').toString('utf8')) as { o: unknown };
    if (typeof o === 'number' && Number.isInteger(o) && o >= 0) return o;
  } catch {
    // falls through
  }
  throw new InvalidCursorError();
}

function listItem(e: Exercise, userId: Id, locale: Locale, recent: boolean): ExerciseListItemView {
  const t = pickTranslation(e.translations, locale);
  return {
    ...toExerciseView(e, locale),
    category: e.category,
    level: e.level,
    images: e.images,
    aliases: t?.aliases ?? [],
    translationStatus: t?.status ?? 'reviewed',
    recent,
    own: e.ownerId === userId,
  };
}

/** GET /exercises: search, filters, the order of S3, a page at a time (task 025). */
@Injectable()
export class SearchExercises {
  constructor(@Inject(EXERCISE_REPOSITORY) private readonly exercises: ExerciseRepository) {}

  async execute(userId: Id, input: ExerciseSearchInput, locale: Locale): Promise<ExercisePageView> {
    const offset = input.cursor ? decode(input.cursor) : 0;
    const limit = Math.min(input.limit ?? SEARCH_SETTINGS.limit, SEARCH_SETTINGS.maxLimit);
    // An unknown or foreign id is not an error: the list is just not ordered by it.
    const base =
      input.similarTo && !input.query?.trim()
        ? await this.exercises.findVisible(userId, input.similarTo)
        : null;
    const { hits, more } = await this.exercises.search(userId, locale, {
      query: input.query ?? null,
      muscleGroup: input.muscleGroup ?? null,
      muscle: input.muscle ?? null,
      equipment: input.equipment ?? [],
      myGym: input.myGym ?? false,
      categories: defaultCategories(input.category),
      level: input.level ?? null,
      similarTo: base ? { primaryMuscles: base.primaryMuscles, force: base.force } : null,
      offset,
      limit,
    });
    return {
      items: hits.map((h) => listItem(h.exercise, userId, locale, h.recent)),
      nextCursor: more ? encode(offset + limit) : null,
    };
  }
}

/** GET /exercises/:idOrSlug: the card. Someone else's own exercise is "not found". */
@Injectable()
export class GetExercise {
  constructor(@Inject(EXERCISE_REPOSITORY) private readonly exercises: ExerciseRepository) {}

  async execute(userId: Id, idOrSlug: string, locale: Locale): Promise<ExerciseCardView> {
    const e = await this.exercises.findVisible(userId, idOrSlug);
    if (!e) throw new ExerciseNotFoundError();
    const { recent: _recent, ...item } = listItem(e, userId, locale, false);
    const similarTo = item.own
      ? await this.exercises.similarShared(item.name, SIMILAR_TO_CATALOGUE)
      : null;
    return {
      similarTo,
      ...item,
      mechanic: e.mechanic,
      force: e.force,
      steps: (item.technique ?? '')
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean),
    };
  }
}

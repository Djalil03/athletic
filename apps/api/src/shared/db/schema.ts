import type {
  Measure,
  PlannedSlotRef,
  ProgramOverrides,
  ProgramProgression,
  ProgressionRule,
  ReviewFacts,
  WeightRule,
} from '@athletic/core';
import { relations, sql } from 'drizzle-orm';
import {
  type AnyPgColumn,
  boolean,
  date,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  real,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';

// ---------------------------------------------------------------------------
// Enums
// ---------------------------------------------------------------------------

export const localeEnum = pgEnum('locale', ['ru', 'kk', 'en']);
export const roleEnum = pgEnum('role', ['user', 'admin']);
export const planEnum = pgEnum('plan', ['free', 'pro']);
export const sexEnum = pgEnum('sex', ['male', 'female']);
export const activityEnum = pgEnum('activity', [
  'sedentary',
  'light',
  'moderate',
  'high',
  'veryHigh',
]);
export const readinessEnum = pgEnum('readiness', ['green', 'orange', 'red']);
/** The nutrition profile (task 039): core ACTIVITY_LEVELS and NUTRITION_GOALS. */
export const nutritionActivityEnum = pgEnum('nutrition_activity', [
  'sedentary',
  'light',
  'moderate',
  'high',
  'athlete',
]);
export const nutritionGoalEnum = pgEnum('nutrition_goal', ['cut', 'maintain', 'bulk']);
/** author = Djalil's own programmes, base = proven programmes by sport, custom = built by a user. */
export const programTierEnum = pgEnum('program_tier', ['author', 'base', 'custom']);
/**
 * template: a programme to run (the catalogue, a copy); library: an athlete's container of «мои
 * тренировки», never run nor listed; custom: «моя программа» built from them (task 037).
 */
export const programKindEnum = pgEnum('program_kind', ['template', 'library', 'custom']);
/** The catalogue (task 033): core PROGRAM_GOALS / PROGRAM_LEVELS. */
export const programGoalEnum = pgEnum('program_goal', ['mass', 'strength', 'fitness', 'sport']);
export const programLevelEnum = pgEnum('program_level', ['novice', 'intermediate', 'advanced']);
export const exerciseRoleEnum = pgEnum('exercise_role', ['main', 'accessory']);
export const userProgramStatusEnum = pgEnum('user_program_status', [
  'active',
  'finished',
  'abandoned',
  /** The athlete's «мои тренировки» run on their own: keeps their slot weights (task 037). */
  'library',
]);
/** initial = set when a programme starts, manual = PUT /me/one-rep-maxes, workout = after a session. */
export const oneRepMaxSourceEnum = pgEnum('one_rep_max_source', [
  'initial',
  'workout',
  'manual',
  'review',
]);
export const reviewDecidedByEnum = pgEnum('review_decided_by', ['user', 'auto']);
/** A session of a programme, or a free workout outside any programme (task 016). */
export const workoutKindEnum = pgEnum('workout_kind', ['program', 'free']);
/** A working set, or a warm-up one that no calculation counts (task 048, SPEC app-v2 W6). */
export const setKindEnum = pgEnum('set_kind', ['working', 'warmup']);
// Exercise catalogue (task 023); the same keys as in core catalog.ts.
export const exerciseCategoryEnum = pgEnum('exercise_category', [
  'strength',
  'powerlifting',
  'olympic',
  'strongman',
  'plyometrics',
  'stretching',
  'cardio',
]);
export const exerciseLevelEnum = pgEnum('exercise_level', ['beginner', 'intermediate', 'expert']);
export const exerciseMechanicEnum = pgEnum('exercise_mechanic', ['compound', 'isolation']);
export const exerciseForceEnum = pgEnum('exercise_force', ['push', 'pull', 'static']);
export const exerciseSourceEnum = pgEnum('exercise_source', [
  'athletic',
  'free-exercise-db',
  'user',
]);
export const translationStatusEnum = pgEnum('translation_status', ['machine', 'reviewed']);
/**
 * What a weight rule's session did to the slot's weight (task 032, core weight-progression);
 * start: the first session with the exercise set its weight (task 036).
 */
export const loadSuggestionEnum = pgEnum('load_suggestion', [
  'increase',
  'hold',
  'rollback',
  'start',
]);
export const exerciseOutcomeEnum = pgEnum('exercise_outcome', [
  'complete',
  'nearMiss',
  'miss',
  'firstSession',
]);

const id = () => uuid().primaryKey().defaultRandom();
const createdAt = () => timestamp({ withTimezone: true }).notNull().defaultNow();

// ---------------------------------------------------------------------------
// Users & auth
// ---------------------------------------------------------------------------

export const users = pgTable(
  'users',
  {
    id: id(),
    email: text().notNull(),
    passwordHash: text().notNull(),
    displayName: text().notNull(),
    locale: localeEnum().notNull().default('ru'),
    role: roleEnum().notNull().default('user'),
    plan: planEnum().notNull().default('free'),
    sex: sexEnum(),
    birthYear: integer(),
    heightCm: real(),
    activity: activityEnum(),
    /** "Что есть в моём зале" (task 023): equipment keys; null = not set, search shows all. */
    gymEquipment: text().array(),
    /** The weight step of dumbbells and kettlebells, kg per hand: 1 / 2 / 2,5 (task 032). */
    dumbbellStep: real().notNull().default(2),
    /** One's own water goal a day, ml (task 052); null — by body weight. */
    waterGoalMl: integer(),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex('users_email_unique').on(sql`lower(${t.email})`)],
);

export const refreshTokens = pgTable(
  'refresh_tokens',
  {
    id: id(),
    userId: uuid()
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    tokenHash: text().notNull(),
    expiresAt: timestamp({ withTimezone: true }).notNull(),
    revokedAt: timestamp({ withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [index('refresh_tokens_user_idx').on(t.userId)],
);

/**
 * «Ссылка для нового пароля» (task 064): only the hash of the token is kept; one use, 24 hours;
 * a new link of the user takes the earlier ones away.
 */
export const passwordResetTokens = pgTable(
  'password_reset_tokens',
  {
    id: id(),
    userId: uuid()
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    tokenHash: text().notNull().unique(),
    expiresAt: timestamp({ withTimezone: true }).notNull(),
    usedAt: timestamp({ withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [index('password_reset_tokens_user_idx').on(t.userId)],
);

/** What the daily targets are worked out from (task 039, SPEC nutrition 4). */
export const nutritionProfiles = pgTable('nutrition_profiles', {
  userId: uuid()
    .primaryKey()
    .references(() => users.id, { onDelete: 'cascade' }),
  sex: sexEnum().notNull(),
  birthDate: date().notNull(),
  heightCm: real().notNull(),
  activity: nutritionActivityEnum().notNull(),
  goal: nutritionGoalEnum().notNull(),
  /** «Своя норма»: kcal and grams; null — worked out from the profile and the weight. */
  customTargets: jsonb().$type<{ kcal: number; protein: number; fat: number; carbs: number }>(),
  /** The body weight when the own targets were set: a new one asks to update them. */
  customWeightKg: real(),
  updatedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
});

export const bodyMetrics = pgTable(
  'body_metrics',
  {
    id: id(),
    userId: uuid()
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    measuredOn: date().notNull(),
    weightKg: real().notNull(),
    measurements: jsonb().$type<Record<string, number>>(),
    createdAt: createdAt(),
  },
  (t) => [index('body_metrics_user_date_idx').on(t.userId, t.measuredOn)],
);

// ---------------------------------------------------------------------------
// Foods (task 040, SPEC nutrition 6–7)
// ---------------------------------------------------------------------------

export const foodTypeEnum = pgEnum('food_type', ['product', 'dish']);
/** athletic = our own base, off = Open Food Facts (041), user = an athlete's own. */
export const foodSourceEnum = pgEnum('food_source', ['athletic', 'off', 'user', 'estimate']);

export const foods = pgTable(
  'foods',
  {
    id: id(),
    /** Our own base: the seed finds a food by it; null for Open Food Facts and own foods. */
    slug: text().unique(),
    type: foodTypeEnum().notNull(),
    source: foodSourceEnum().notNull(),
    /** For source = user: seen by its author only. */
    ownerId: uuid().references(() => users.id, { onDelete: 'cascade' }),
    barcode: text().unique(),
    brand: text(),
    /** Per 100 g. */
    kcal: real().notNull(),
    protein: real().notNull(),
    fat: real().notNull(),
    carbs: real().notNull(),
    /** Household measures: «1 порция = 300 г». */
    measures: jsonb()
      .$type<Measure[]>()
      .notNull()
      .default(sql`'[]'::jsonb`),
    /**
     * Dry or cooked, for the grains, pasta and pulses that come in both (task 065): the pair is
     * data, not a guess from the name. Null for any other food.
     */
    form: text().$type<'dry' | 'cooked'>(),
    /** The same food the other way (dry ↔ cooked); each of the pair points at the other. */
    counterpartId: uuid().references((): AnyPgColumn => foods.id, { onDelete: 'set null' }),
    /** «Моё блюдо» (task 056): the foods and grams it is made of; null for the rest. */
    ingredients: jsonb().$type<{ foodId: string; grams: number }[]>(),
    /** Out of the search instead of deleted: the diary still points at it. */
    hidden: boolean().notNull().default(false),
    /** Last written by the Open Food Facts import (041); an admin edit after it is kept. */
    importedAt: timestamp({ withTimezone: true }),
    updatedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
    createdAt: createdAt(),
  },
  (t) => [index('foods_owner_idx').on(t.ownerId)],
);

export const foodTranslations = pgTable(
  'food_translations',
  {
    foodId: uuid()
      .notNull()
      .references(() => foods.id, { onDelete: 'cascade' }),
    locale: localeEnum().notNull(),
    name: text().notNull(),
    /** What else it is called: «палов», «ош». */
    aliases: text()
      .array()
      .notNull()
      .default(sql`'{}'::text[]`),
    status: translationStatusEnum().notNull().default('reviewed'),
  },
  (t) => [
    primaryKey({ columns: [t.foodId, t.locale] }),
    // The same trigram search as the exercises' (migration 0009).
    index('food_translations_name_trgm').using(
      'gin',
      sql`exercise_search_text(${t.name}) gin_trgm_ops`,
    ),
    index('food_translations_aliases_trgm').using(
      'gin',
      sql`exercise_search_text(${t.aliases}) gin_trgm_ops`,
    ),
  ],
);

/** The athlete's meals (task 042, SPEC nutrition decision 2): up to 8 shown, in this order. */
export const meals = pgTable(
  'meals',
  {
    id: id(),
    userId: uuid()
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    /** A default meal (core DEFAULT_MEALS) the clients translate while it has no name. */
    key: text(),
    /** The athlete's own name, or a default one renamed. */
    name: text(),
    position: integer().notNull(),
    /** Removed from the list but kept: entries of past days point at it. */
    hidden: boolean().notNull().default(false),
    createdAt: createdAt(),
  },
  (t) => [
    index('meals_user_idx').on(t.userId),
    // The defaults are made once, even by two first requests at the same time.
    uniqueIndex('meals_user_key')
      .on(t.userId, t.key)
      .where(sql`key is not null`),
  ],
);

/**
 * What was eaten (task 042, SPEC nutrition 5 and 7): the grams, the measure as entered (to show
 * «2 штуки»), and the nutrients as they were at the time — a later edit of the food leaves
 * them alone (SPEC 8).
 */
/** «Частое» pinned by hand under a meal (task 054, SPEC app-v2 N1): first, in this order. */
export const foodPins = pgTable(
  'food_pins',
  {
    id: id(),
    userId: uuid()
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    mealId: uuid()
      .notNull()
      .references(() => meals.id, { onDelete: 'cascade' }),
    foodId: uuid()
      .notNull()
      .references(() => foods.id, { onDelete: 'cascade' }),
    position: integer().notNull(),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex('food_pins_meal_food').on(t.userId, t.mealId, t.foodId)],
);

/**
 * How many phrases the model read (task 055): a row per user and day, and one per minute for
 * everyone — the limits live in the database, so they hold across server processes.
 */
export const aiCounters = pgTable(
  'ai_counters',
  {
    /** «user:<id>:<date>» or «global:<minute>». */
    key: text().primaryKey(),
    count: integer().notNull(),
    createdAt: createdAt(),
  },
  (t) => [index('ai_counters_created_idx').on(t.createdAt)],
);

/**
 * Failed sign-ins and wrong invite codes of the last minutes (task 060): the limit on attempts
 * lives in the database, so it holds across server processes. A sign-in attempt is written before
 * the password is checked and removed when it succeeds, so parallel guesses cannot slip past.
 */
export const authAttempts = pgTable(
  'auth_attempts',
  {
    id: id(),
    kind: text({ enum: ['login', 'invite', 'reset'] }).notNull(),
    /** The normalised address of a sign-in; empty for a wrong invite code. */
    email: text().notNull(),
    ip: text().notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    index('auth_attempts_ip_idx').on(t.kind, t.ip, t.createdAt),
    index('auth_attempts_pair_idx').on(t.kind, t.email, t.ip, t.createdAt),
  ],
);

/** «Идея под остаток» closed for the day (task 057, SPEC app-v2 N7): not shown again that date. */
export const ideaDismissals = pgTable(
  'idea_dismissals',
  {
    userId: uuid()
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    /** The athlete's local date. */
    date: date().notNull(),
    createdAt: createdAt(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.date] })],
);

/** Glasses of water a day (task 052, SPEC app-v2 N8): one row per local date, 0–20. */
export const waterLogs = pgTable(
  'water_logs',
  {
    userId: uuid()
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    /** The athlete's local date. */
    date: date().notNull(),
    glasses: integer().notNull(),
    updatedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.date] })],
);

export const foodEntries = pgTable(
  'food_entries',
  {
    id: id(),
    userId: uuid()
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    /** The athlete's local date. */
    date: date().notNull(),
    mealId: uuid()
      .notNull()
      .references(() => meals.id),
    foodId: uuid()
      .notNull()
      .references(() => foods.id),
    grams: real().notNull(),
    measureKey: text(),
    measureAmount: real(),
    kcal: real().notNull(),
    protein: real().notNull(),
    fat: real().notNull(),
    carbs: real().notNull(),
    /** Made by the client once per entry: a repeat of the request writes nothing. */
    clientId: uuid().notNull(),
    /** «Повторить вчерашний завтрак»: the entry this one is a copy of (once per date). */
    copiedFrom: uuid(),
    createdAt: createdAt(),
  },
  (t) => [
    index('food_entries_user_date_idx').on(t.userId, t.date),
    index('food_entries_food_idx').on(t.foodId),
    uniqueIndex('food_entries_client_id').on(t.userId, t.clientId),
    uniqueIndex('food_entries_copy').on(t.userId, t.date, t.copiedFrom),
  ],
);

// ---------------------------------------------------------------------------
// Exercises
// ---------------------------------------------------------------------------

export const exercises = pgTable('exercises', {
  id: id(),
  slug: text().notNull().unique(),
  equipment: text()
    .array()
    .notNull()
    .default(sql`'{}'::text[]`),
  primaryMuscles: text()
    .array()
    .notNull()
    .default(sql`'{}'::text[]`),
  secondaryMuscles: text()
    .array()
    .notNull()
    .default(sql`'{}'::text[]`),
  /** Movement tags — needed for armwrestling (pronation, supination, side pressure, …). */
  movements: text()
    .array()
    .notNull()
    .default(sql`'{}'::text[]`),
  bodyweightLoaded: boolean().notNull().default(false),
  /** Multiplier on % of 1RM for multi-rep work (pull-ups < dips < presses). */
  repTolerance: real().notNull().default(1),
  category: exerciseCategoryEnum().notNull().default('strength'),
  level: exerciseLevelEnum(),
  mechanic: exerciseMechanicEnum(),
  force: exerciseForceEnum(),
  /** Relative paths under /media (usually two: start and end of the movement). */
  images: text()
    .array()
    .notNull()
    .default(sql`'{}'::text[]`),
  source: exerciseSourceEnum().notNull().default('athletic'),
  /** Id in the imported set (free-exercise-db); the import finds the exercise by it. */
  sourceRef: text().unique(),
  /** Out of the search instead of deleted: someone's history still points at it (SPEC 10). */
  hidden: boolean().notNull().default(false),
  /** One of the 100 most used (task 029): their translations are read through first. */
  reviewPriority: boolean().notNull().default(false),
  /** A user's own exercise (task 028); null = the shared catalogue. */
  ownerId: uuid().references(() => users.id, { onDelete: 'cascade' }),
  /** Last written by the import (task 024); null = never imported. */
  importedAt: timestamp({ withTimezone: true }),
  /** Last written by anyone: an admin edit after importedAt is not overwritten by the import. */
  updatedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  createdAt: createdAt(),
});

export const exerciseTranslations = pgTable(
  'exercise_translations',
  {
    exerciseId: uuid()
      .notNull()
      .references(() => exercises.id, { onDelete: 'cascade' }),
    locale: localeEnum().notNull(),
    name: text().notNull(),
    technique: text(),
    /** What the gym calls it: "молотки", "французский жим", "бабочка". */
    aliases: text()
      .array()
      .notNull()
      .default(sql`'{}'::text[]`),
    /** A machine draft until read through (SPEC exercise-catalog I4). */
    status: translationStatusEnum().notNull().default('reviewed'),
  },
  (t) => [
    primaryKey({ columns: [t.exerciseId, t.locale] }),
    // Search with typos (pg_trgm, migration 0009): case and ё / е do not matter.
    index('exercise_translations_name_trgm').using(
      'gin',
      sql`exercise_search_text(${t.name}) gin_trgm_ops`,
    ),
    index('exercise_translations_aliases_trgm').using(
      'gin',
      sql`exercise_search_text(${t.aliases}) gin_trgm_ops`,
    ),
  ],
);

// ---------------------------------------------------------------------------
// Programme templates
// ---------------------------------------------------------------------------

export const programs = pgTable('programs', {
  id: id(),
  slug: text().notNull().unique(),
  tier: programTierEnum().notNull(),
  /** streetlifting | bodybuilding | powerlifting | armwrestling | fitness | … */
  sport: text().notNull(),
  /** Macro variants of the same template, e.g. ['strength', 'volume']. */
  variants: text().array().notNull(),
  weeksPerBlock: integer().notNull().default(4),
  /** null: endless — one's own programme repeats its week until changed (task 037). */
  blocks: integer().default(3),
  /** How the 1RM changes, per variant (core ProgramProgression, task 009). */
  progression: jsonb().$type<ProgramProgression>().notNull(),
  ownerId: uuid().references(() => users.id, { onDelete: 'cascade' }),
  /** For custom programmes copied from another one. */
  sourceProgramId: uuid(),
  /** The catalogue card and the pick (task 033); null while the admin has not set them. */
  goal: programGoalEnum(),
  level: programLevelEnum(),
  /** The ways of the programme by days a week, e.g. {3,6}. */
  daysPerWeek: integer()
    .array()
    .notNull()
    .default(sql`'{}'`),
  sessionMinutes: integer(),
  /** What the gym needs (catalog.ts equipment keys). */
  equipment: text()
    .array()
    .notNull()
    .default(sql`'{}'`),
  /** Unpublished: only the admin sees it in the catalogue. */
  published: boolean().notNull().default(false),
  kind: programKindEnum().notNull().default('template'),
  /** The admin's form is checked against it: a save over a newer one is refused (task 063). */
  updatedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  createdAt: createdAt(),
});

export const programTranslations = pgTable(
  'program_translations',
  {
    programId: uuid()
      .notNull()
      .references(() => programs.id, { onDelete: 'cascade' }),
    locale: localeEnum().notNull(),
    name: text().notNull(),
    description: text(),
    /** «Подходит, если…» on the catalogue card (task 033). */
    fitsIf: text(),
  },
  (t) => [primaryKey({ columns: [t.programId, t.locale] })],
);

export const programSessions = pgTable(
  'program_sessions',
  {
    id: id(),
    programId: uuid()
      .notNull()
      .references(() => programs.id, { onDelete: 'cascade' }),
    position: integer().notNull(),
    key: text().notNull(),
    /**
     * «Моя программа» (task 037): the session is one of «мои тренировки» — its name and slots are
     * read from there, so the programme always runs the current version.
     */
    sourceSessionId: uuid().references((): AnyPgColumn => programSessions.id),
  },
  (t) => [uniqueIndex('program_sessions_program_key').on(t.programId, t.key)],
);

export const sessionTranslations = pgTable(
  'session_translations',
  {
    sessionId: uuid()
      .notNull()
      .references(() => programSessions.id, { onDelete: 'cascade' }),
    locale: localeEnum().notNull(),
    name: text().notNull(),
  },
  (t) => [primaryKey({ columns: [t.sessionId, t.locale] })],
);

export interface SetModifiers {
  /** Pause in seconds and where (e.g. 'bottom'). */
  pause?: { seconds: number; at?: string };
  /** Tempo like '3-1-1-0'. */
  tempo?: string;
}

export const sessionExercises = pgTable('session_exercises', {
  id: id(),
  sessionId: uuid()
    .notNull()
    .references(() => programSessions.id, { onDelete: 'cascade' }),
  position: integer().notNull(),
  role: exerciseRoleEnum().notNull().default('main'),
  /** Default exercise. */
  exerciseId: uuid()
    .notNull()
    .references(() => exercises.id),
  /** "Exercise of choice" slot: the user may swap to any of these (leg day). */
  alternativeIds: uuid()
    .array()
    .notNull()
    .default(sql`'{}'::uuid[]`),
  /** Same groupId = superset / circuit. */
  groupId: text(),
  /** Progression rule per programme variant, e.g. { strength: RepWave, volume: BlockStep }. */
  rules: jsonb().$type<Record<string, ProgressionRule>>().notNull(),
  modifiers: jsonb().$type<SetModifiers>(),
});

// ---------------------------------------------------------------------------
// The user's side
// ---------------------------------------------------------------------------

export const userPrograms = pgTable(
  'user_programs',
  {
    id: id(),
    userId: uuid()
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    programId: uuid()
      .notNull()
      .references(() => programs.id),
    variant: text().notNull(),
    startedOn: date().notNull(),
    currentBlock: integer().notNull().default(0),
    currentWeek: integer().notNull().default(0),
    /**
     * Index of the next session inside the week. Since task 015 the week is any order (done and
     * skipped sessions decide), so this is no longer read; kept until a later cleanup.
     */
    nextSessionPosition: integer().notNull().default(0),
    /** Local date of the first workout of the current week (a stalled week, task 015). */
    weekStartedOn: date(),
    /**
     * The athlete's own version of the programme (task 017, core overrides.ts): edits by slot id
     * plus slots of their own. The choice of an "of choice" slot at the start is one such edit.
     */
    overrides: jsonb()
      .$type<ProgramOverrides>()
      .notNull()
      .default(sql`'{"slots":{},"added":[]}'::jsonb`),
    status: userProgramStatusEnum().notNull().default('active'),
    createdAt: createdAt(),
  },
  (t) => [index('user_programs_user_idx').on(t.userId)],
);

export const oneRepMaxes = pgTable(
  'one_rep_maxes',
  {
    userId: uuid()
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    exerciseId: uuid()
      .notNull()
      .references(() => exercises.id, { onDelete: 'cascade' }),
    /** Estimated 1RM, total load (body weight included for weighted body-weight lifts). */
    value: real().notNull(),
    updatedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.exerciseId] })],
);

export const workouts = pgTable(
  'workouts',
  {
    id: id(),
    userId: uuid()
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    userProgramId: uuid().references(() => userPrograms.id, { onDelete: 'set null' }),
    sessionId: uuid().references(() => programSessions.id, { onDelete: 'set null' }),
    /** Free workouts have no programme, session, block or week (task 016). */
    kind: workoutKindEnum().notNull().default('program'),
    /** Idempotency key made by the client when the workout is opened (task 007). */
    clientId: uuid().notNull(),
    /** The athlete's local date, sent by the client. */
    performedOn: date().notNull(),
    readiness: readinessEnum().notNull(),
    block: integer(),
    week: integer(),
    bodyweightKg: real(),
    notes: text(),
    /**
     * The plan the workout was logged against: its slots as core's diffWorkout reads them, so
     * "remember in the programme" (task 017) compares with what was planned then.
     */
    plannedSlots: jsonb().$type<PlannedSlotRef[]>(),
    /** From the opening of the notebook to the log (task 048); null when not known. */
    durationMinutes: integer(),
    createdAt: createdAt(),
  },
  (t) => [
    index('workouts_user_date_idx').on(t.userId, t.performedOn),
    uniqueIndex('workouts_user_client_unique').on(t.userId, t.clientId),
  ],
);

export const setLogs = pgTable(
  'set_logs',
  {
    id: id(),
    workoutId: uuid()
      .notNull()
      .references(() => workouts.id, { onDelete: 'cascade' }),
    exerciseId: uuid()
      .notNull()
      .references(() => exercises.id),
    /** The slot it was done in; null for an exercise added during the workout or a free one. */
    sessionExerciseId: uuid().references(() => sessionExercises.id, { onDelete: 'set null' }),
    /** Place of the exercise in the workout, as it was done (task 016). */
    position: integer().notNull().default(0),
    setIndex: integer().notNull(),
    /** The athlete's own slot it was done in (overrides.added[].id, task 017). */
    addedSlotId: text(),
    /** Rest before this set, seconds (15–900, else not kept). */
    restSeconds: integer(),
    /** What was on the bar / belt. */
    load: real().notNull(),
    /** load + body weight for weighted body-weight lifts. */
    totalLoad: real().notNull(),
    reps: integer().notNull(),
    plannedLoad: real(),
    plannedRepsMin: integer(),
    kind: setKindEnum().notNull().default('working'),
  },
  (t) => [index('set_logs_workout_idx').on(t.workoutId)],
);

/**
 * A session of a week the athlete did not do and moved on from ("Следующая неделя", task 015).
 * Together with the week's workouts it says what is left of the week.
 */
export const sessionSkips = pgTable(
  'session_skips',
  {
    id: id(),
    userProgramId: uuid()
      .notNull()
      .references(() => userPrograms.id, { onDelete: 'cascade' }),
    block: integer().notNull(),
    week: integer().notNull(),
    sessionId: uuid()
      .notNull()
      .references(() => programSessions.id, { onDelete: 'cascade' }),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex('session_skips_unique').on(t.userProgramId, t.block, t.week, t.sessionId)],
);

/** What a session did to each lift: the outcome and the 1RM before / after (task 003). */
export const workoutExerciseResults = pgTable(
  'workout_exercise_results',
  {
    id: id(),
    workoutId: uuid()
      .notNull()
      .references(() => workouts.id, { onDelete: 'cascade' }),
    exerciseId: uuid()
      .notNull()
      .references(() => exercises.id),
    /** Order inside the workout. */
    position: integer().notNull(),
    outcome: exerciseOutcomeEnum().notNull(),
    missedReps: integer().notNull(),
    oneRepMaxBefore: real(),
    oneRepMaxAfter: real(),
    /** A double / linear slot (task 032): the weight of the next session and why. */
    nextLoad: real(),
    suggestion: loadSuggestionEnum(),
  },
  (t) => [index('workout_exercise_results_workout_idx').on(t.workoutId)],
);

/**
 * A set of the workout beat the best 1RM estimate of the exercise before it (task 048, W8) — of
 * any workout and any exercise in it, added and free ones too (task 058).
 */
export const workoutRecords = pgTable(
  'workout_records',
  {
    workoutId: uuid()
      .notNull()
      .references(() => workouts.id, { onDelete: 'cascade' }),
    exerciseId: uuid()
      .notNull()
      .references(() => exercises.id),
    /** The estimate of the record set, kg. */
    oneRepMax: real().notNull(),
  },
  (t) => [primaryKey({ columns: [t.workoutId, t.exerciseId] })],
);

/** A slot's weight as a weight rule left it; the state before the last workout that moved it. */
export interface SlotLoadState {
  exerciseId: string;
  load: number;
  failuresInRow: number;
  pendingRollback: number | null;
}

/**
 * The athlete's working weight per slot of a double / linear programme (task 032, SPEC programs
 * 3): not per exercise — one exercise in two sessions may go with different weights. `slotId` is a
 * template slot or an own one of their version (no foreign key: own slots live in overrides).
 */
export const userSlotLoads = pgTable(
  'user_slot_loads',
  {
    userProgramId: uuid()
      .notNull()
      .references(() => userPrograms.id, { onDelete: 'cascade' }),
    slotId: uuid().notNull(),
    /** The exercise the weight is for: another one in the slot picks its weight again. */
    exerciseId: uuid()
      .notNull()
      .references(() => exercises.id, { onDelete: 'cascade' }),
    load: real().notNull(),
    failuresInRow: integer().notNull().default(0),
    /** "Снизить до … кг?" waits for the athlete; the weight stays until they agree. */
    pendingRollback: real(),
    /** The workout that set this state; null once the athlete decided on a rollback. */
    workoutId: uuid().references(() => workouts.id, { onDelete: 'set null' }),
    /** The state before that workout (null: it was the slot's first) — editing or deleting it. */
    previous: jsonb().$type<SlotLoadState>(),
    /** The rule that workout was judged by (its sets may be the athlete's version). */
    rule: jsonb().$type<WeightRule>().notNull(),
    updatedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.userProgramId, t.slotId] })],
);

/**
 * Every change of a 1RM (one_rep_maxes keeps only the current value). Never rebuilt from
 * set_logs after the fact.
 */
export const oneRepMaxHistory = pgTable(
  'one_rep_max_history',
  {
    id: id(),
    userId: uuid()
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    exerciseId: uuid()
      .notNull()
      .references(() => exercises.id, { onDelete: 'cascade' }),
    value: real().notNull(),
    source: oneRepMaxSourceEnum().notNull(),
    workoutId: uuid().references(() => workouts.id, { onDelete: 'set null' }),
    /** The wave review that set it (source = review, task 010). */
    reviewId: uuid().references(() => cycleReviews.id, { onDelete: 'set null' }),
    createdAt: createdAt(),
  },
  (t) => [index('one_rep_max_history_user_exercise_idx').on(t.userId, t.exerciseId, t.createdAt)],
);

/**
 * The wave review ("Итог волны", task 010): after the last session of a block, one row per main
 * lift of the variant — the facts, the recommendation, the options and, once decided, the choice.
 */
export const cycleReviews = pgTable(
  'cycle_reviews',
  {
    id: id(),
    userProgramId: uuid()
      .notNull()
      .references(() => userPrograms.id, { onDelete: 'cascade' }),
    /** The block that ended, 0-based. */
    block: integer().notNull(),
    exerciseId: uuid()
      .notNull()
      .references(() => exercises.id),
    /** The main slot whose rule the increment is applied with. */
    sessionExerciseId: uuid().references(() => sessionExercises.id, { onDelete: 'set null' }),
    /** core ReviewFacts. */
    facts: jsonb().$type<ReviewFacts>().notNull(),
    /** kg; 0 = keep the weight. */
    recommended: real().notNull(),
    reason: text().notNull(),
    /** kg the athlete may choose from, ascending (a negative one = back to the last weight). */
    options: jsonb().$type<number[]>().notNull(),
    chosen: real(),
    decidedBy: reviewDecidedByEnum(),
    oneRepMaxBefore: real(),
    oneRepMaxAfter: real(),
    createdAt: createdAt(),
    decidedAt: timestamp({ withTimezone: true }),
  },
  (t) => [uniqueIndex('cycle_reviews_unique').on(t.userProgramId, t.block, t.exerciseId)],
);

// ---------------------------------------------------------------------------
// Relations (for db.query.*)
// ---------------------------------------------------------------------------

export const exercisesRelations = relations(exercises, ({ many }) => ({
  translations: many(exerciseTranslations),
}));
export const exerciseTranslationsRelations = relations(exerciseTranslations, ({ one }) => ({
  exercise: one(exercises, {
    fields: [exerciseTranslations.exerciseId],
    references: [exercises.id],
  }),
}));
export const programsRelations = relations(programs, ({ many }) => ({
  translations: many(programTranslations),
  sessions: many(programSessions),
}));
export const programTranslationsRelations = relations(programTranslations, ({ one }) => ({
  program: one(programs, { fields: [programTranslations.programId], references: [programs.id] }),
}));
export const programSessionsRelations = relations(programSessions, ({ one, many }) => ({
  program: one(programs, { fields: [programSessions.programId], references: [programs.id] }),
  translations: many(sessionTranslations),
  exercises: many(sessionExercises),
}));
export const sessionTranslationsRelations = relations(sessionTranslations, ({ one }) => ({
  session: one(programSessions, {
    fields: [sessionTranslations.sessionId],
    references: [programSessions.id],
  }),
}));
export const sessionExercisesRelations = relations(sessionExercises, ({ one }) => ({
  session: one(programSessions, {
    fields: [sessionExercises.sessionId],
    references: [programSessions.id],
  }),
  exercise: one(exercises, { fields: [sessionExercises.exerciseId], references: [exercises.id] }),
}));
export const foodsRelations = relations(foods, ({ many }) => ({
  translations: many(foodTranslations),
}));
export const foodTranslationsRelations = relations(foodTranslations, ({ one }) => ({
  food: one(foods, { fields: [foodTranslations.foodId], references: [foods.id] }),
}));

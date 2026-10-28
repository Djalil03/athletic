import fsd from '@feature-sliced/steiger-plugin';
import { defineConfig } from 'steiger';

// Feature-Sliced Design boundaries for src/ (pnpm lint).
export default defineConfig([
  ...fsd.configs.recommended,
  // Generated from openapi.json by orval, not written by hand.
  { ignores: ['./src/shared/api/generated/**'] },
  {
    // Task 002: the programme editor is built for reuse (a user programme builder comes next).
    files: ['./src/widgets/program-editor/**'],
    rules: { 'fsd/insignificant-slice': 'off' },
  },
  {
    // The slice layout is fixed by task 005 and 002/003 build on it (cycle phases on the
    // progress chart, the programme editor; the 1RM gauge on progress) and 006 places the
    // domain components; today each of these has a single consumer.
    // Steiger counts references transitively, so the entities under them look single-use too.
    // Re-check when they get a second consumer, or merge them if they stay single-use after 003.
    files: [
      './src/entities/cycle/**',
      './src/entities/program/**',
      './src/entities/one-rep-max/**',
      './src/entities/workout/**',
      './src/features/log-set/**',
      './src/features/log-workout/**',
      './src/features/rate-readiness/**',
      './src/features/start-program/**',
      './src/widgets/workout-result/**',
    ],
    rules: { 'fsd/insignificant-slice': 'off' },
  },
  {
    // Task 019 names these slices: the week strip and "next week" are Today's for now; the
    // notebook (020) and the feed (022) are the next places they may show up.
    files: [
      './src/widgets/week-strip/**',
      './src/features/advance-week/**',
      // Task 020 names these: the notebook's parts, used by the workout page (022 reuses them).
      './src/widgets/workout-notebook/**',
      './src/features/pick-exercise/**',
      './src/features/rest-timer/**',
      './src/features/workout-draft/**',
      // Task 021: the sheet after a workout and the athlete's version on the programmes page.
      './src/features/remember-changes/**',
      './src/features/program-version/**',
      // Task 022: correcting and deleting a saved workout, from the feed and its notebook.
      './src/features/correct-workout/**',
      // Task 038: «Сохранить как мою тренировку» after a free workout and in its notebook's menu
      // (both inside the workout page, so steiger sees one consumer).
      './src/features/save-my-workout/**',
      // Task 043 names the day's totals and the meal card; the questionnaire is a feature of its
      // own (first entry and «Изменить параметры» are both on the nutrition page).
      './src/widgets/day-totals/**',
      './src/widgets/meal-card/**',
      './src/features/nutrition-profile/**',
      // Under them (counted transitively); the add-food sheet (044) uses it too.
      './src/entities/nutrition/**',
      // Task 044 names it: the sheet of a meal's «Добавить» (the nutrition page only, for now).
      './src/features/add-food/**',
      // Task 049 names it: the set's edit sheet, shared by «Обзор» and «Фокус» (050) of the
      // notebook, which steiger sees as one consumer.
      './src/features/edit-set/**',
    ],
    rules: { 'fsd/insignificant-slice': 'off' },
  },
]);

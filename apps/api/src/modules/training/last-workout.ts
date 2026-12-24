/**
 * Public, and apart from the module: the owner's list of users (identity, task 064) reads the day
 * of the last workout through it. The training module imports identity, so identity's admin area
 * cannot import the module itself.
 */
export { LastWorkoutDays } from './infrastructure/drizzle-last-workout.reader.js';

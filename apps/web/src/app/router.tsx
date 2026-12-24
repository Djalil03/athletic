import {
  createRootRoute,
  createRoute,
  createRouter,
  Outlet,
  redirect,
} from '@tanstack/react-router';
import { isAdmin, sessionStore } from '@/entities/session';
import { AdminExercisesPage, ExerciseEditPage, ExercisePlaceholder } from '@/pages/admin-exercises';
import { AdminFoodsPage, FoodEditPage, FoodPlaceholder } from '@/pages/admin-foods';
import { AdminUsersPage } from '@/pages/admin-users';
import { AdminProgramsPage, ProgramEditPage, ProgramPlaceholder } from '@/pages/admin-programs';
import { AboutPage } from '@/pages/about';
import { AccountPage } from '@/pages/account';
import { AuthPage } from '@/pages/auth';
import { CycleReviewPage } from '@/pages/cycle-review';
import { ExercisePage } from '@/pages/exercise';
import { ProgramPage } from '@/pages/program';
import { ProgramsPage } from '@/pages/programs';
import { ProgressPage } from '@/pages/progress';
import { ResetPasswordPage } from '@/pages/reset-password';
import { StartProgramPage } from '@/pages/start-program';
import { TodayPage } from '@/pages/today';
import { CorrectWorkoutPage, FreeWorkoutPage, OwnWorkoutPage, WorkoutPage } from '@/pages/workout';
import { NotFoundPage } from '@/pages/not-found';
import { MyProgramBuilderPage } from '@/pages/my-program-builder';
import { NutritionPage, NutritionProfilePage } from '@/pages/nutrition';
import { MyWorkoutEditPage, MyWorkoutsPage } from '@/pages/my-workouts';
import { AdminShell } from '@/widgets/admin-shell';
import { AppShell } from '@/widgets/app-shell';

const root = createRootRoute({ component: Outlet, notFoundComponent: NotFoundPage });

const requireAuth = () => {
  if (!sessionStore.get()) throw redirect({ to: '/login' });
};
const requireAdmin = () => {
  requireAuth();
  if (!isAdmin(sessionStore.get())) throw redirect({ to: '/' });
};
const guestOnly = () => {
  if (sessionStore.get()) throw redirect({ to: '/' });
};

const login = createRoute({
  getParentRoute: () => root,
  path: '/login',
  beforeLoad: guestOnly,
  component: () => <AuthPage mode="login" />,
});
const register = createRoute({
  getParentRoute: () => root,
  path: '/register',
  beforeLoad: guestOnly,
  component: () => <AuthPage mode="register" />,
});

// Whoever has the link has no session: outside the app frame, signed in or not (task 064).
const resetPassword = createRoute({
  getParentRoute: () => root,
  path: '/reset/$token',
  component: function Reset() {
    const { token } = resetPassword.useParams();
    return <ResetPasswordPage token={token} />;
  },
});

const app = createRoute({
  getParentRoute: () => root,
  id: 'app',
  beforeLoad: requireAuth,
  component: AppShell,
});
const today = createRoute({
  getParentRoute: () => app,
  path: '/',
  // After «Готово» of a workout: «Запомнить в программе?» for it here (task 051).
  validateSearch: (search: Record<string, unknown>): { remember?: string } =>
    typeof search.remember === 'string' ? { remember: search.remember } : {},
  component: function Today() {
    const { remember } = today.useSearch();
    return <TodayPage remember={remember} />;
  },
});
// Matched before /workout/$sessionId: a static path wins over a parameter.
const freeWorkout = createRoute({
  getParentRoute: () => app,
  path: '/workout/free',
  component: FreeWorkoutPage,
});
const ownWorkout = createRoute({
  getParentRoute: () => app,
  path: '/workout/own/$sessionId',
  component: function OwnWorkout() {
    const { sessionId } = ownWorkout.useParams();
    return <OwnWorkoutPage key={sessionId} sessionId={sessionId} />;
  },
});
const myWorkouts = createRoute({
  getParentRoute: () => app,
  path: '/my-workouts',
  component: MyWorkoutsPage,
});
const myWorkout = createRoute({
  getParentRoute: () => app,
  path: '/my-workouts/$id',
  component: function MyWorkout() {
    const { id } = myWorkout.useParams();
    return <MyWorkoutEditPage key={id} id={id} />;
  },
});
const myProgramBuilder = createRoute({
  getParentRoute: () => app,
  path: '/my-program/new',
  component: MyProgramBuilderPage,
});
const workout = createRoute({
  getParentRoute: () => app,
  path: '/workout/$sessionId',
  // «Продолжить тренировку» on Today: the draft at once, without asking again (task 049).
  validateSearch: (search: Record<string, unknown>): { resume?: true } =>
    search.resume === true || search.resume === 'true' ? { resume: true } : {},
  component: function Workout() {
    const { sessionId } = workout.useParams();
    const { resume } = workout.useSearch();
    return <WorkoutPage sessionId={sessionId} resume={resume === true} />;
  },
});
const review = createRoute({
  getParentRoute: () => app,
  path: '/review',
  component: CycleReviewPage,
});
const progress = createRoute({
  getParentRoute: () => app,
  path: '/progress',
  // A past day of Today's week strip (task 053): the feed opens at that day.
  validateSearch: (search: Record<string, unknown>): { day?: string } =>
    typeof search.day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(search.day)
      ? { day: search.day }
      : {},
  component: function Progress() {
    const { day } = progress.useSearch();
    return <ProgressPage day={day} />;
  },
});
// "Исправить" in the feed (task 022): the notebook correcting a saved workout.
const correctWorkout = createRoute({
  getParentRoute: () => app,
  path: '/progress/workouts/$workoutId',
  component: function Correct() {
    const { workoutId } = correctWorkout.useParams();
    return <CorrectWorkoutPage key={workoutId} workoutId={workoutId} />;
  },
});
// The exercise card as a page (task 027): by slug, or by id from «Прогресс».
const exercise = createRoute({
  getParentRoute: () => app,
  path: '/exercises/$slug',
  component: function Exercise() {
    const { slug } = exercise.useParams();
    return <ExercisePage key={slug} idOrSlug={slug} />;
  },
});
const nutrition = createRoute({
  getParentRoute: () => app,
  path: '/nutrition',
  component: NutritionPage,
});
const nutritionProfile = createRoute({
  getParentRoute: () => app,
  path: '/nutrition/profile',
  component: NutritionProfilePage,
});
const about = createRoute({ getParentRoute: () => app, path: '/about', component: AboutPage });
const account = createRoute({
  getParentRoute: () => app,
  path: '/account',
  component: AccountPage,
});

const programs = createRoute({
  getParentRoute: () => app,
  path: '/programs',
  component: ProgramsPage,
});
const program = createRoute({
  getParentRoute: () => app,
  path: '/programs/$slug',
  component: function Program() {
    const { slug } = program.useParams();
    return <ProgramPage key={slug} slug={slug} />;
  },
});
const startProgram = createRoute({
  getParentRoute: () => app,
  path: '/programs/$slug/start',
  component: function Start() {
    const { slug } = startProgram.useParams();
    return <StartProgramPage slug={slug} />;
  },
});

// The admin area has its own, wider frame; the API checks the role again on every request.
const admin = createRoute({
  getParentRoute: () => root,
  path: '/admin',
  beforeLoad: requireAdmin,
  component: AdminShell,
});
const adminIndex = createRoute({
  getParentRoute: () => admin,
  path: '/',
  beforeLoad: () => {
    throw redirect({ to: '/admin/exercises' });
  },
});
const adminExercises = createRoute({
  getParentRoute: () => admin,
  path: 'exercises',
  component: AdminExercisesPage,
});
const adminExercisesIndex = createRoute({
  getParentRoute: () => adminExercises,
  path: '/',
  component: ExercisePlaceholder,
});
const adminExercise = createRoute({
  getParentRoute: () => adminExercises,
  path: '$exerciseId',
  component: function Exercise() {
    const { exerciseId } = adminExercise.useParams();
    return <ExerciseEditPage exerciseId={exerciseId} />;
  },
});
const adminPrograms = createRoute({
  getParentRoute: () => admin,
  path: 'programs',
  component: AdminProgramsPage,
});
const adminProgramsIndex = createRoute({
  getParentRoute: () => adminPrograms,
  path: '/',
  component: ProgramPlaceholder,
});
const adminProgram = createRoute({
  getParentRoute: () => adminPrograms,
  path: '$programId',
  component: function Program() {
    const { programId } = adminProgram.useParams();
    return <ProgramEditPage programId={programId} />;
  },
});

const adminFoods = createRoute({
  getParentRoute: () => admin,
  path: 'foods',
  component: AdminFoodsPage,
});
const adminFoodsIndex = createRoute({
  getParentRoute: () => adminFoods,
  path: '/',
  component: FoodPlaceholder,
});
const adminFood = createRoute({
  getParentRoute: () => adminFoods,
  path: '$foodId',
  component: function Food() {
    const { foodId } = adminFood.useParams();
    return <FoodEditPage foodId={foodId} />;
  },
});

const adminUsers = createRoute({
  getParentRoute: () => admin,
  path: 'users',
  component: AdminUsersPage,
});

const routeTree = root.addChildren([
  login,
  register,
  resetPassword,
  app.addChildren([
    today,
    freeWorkout,
    ownWorkout,
    myWorkouts,
    myWorkout,
    myProgramBuilder,
    workout,
    review,
    progress,
    correctWorkout,
    exercise,
    programs,
    program,
    startProgram,
    nutrition,
    nutritionProfile,
    account,
    about,
  ]),
  admin.addChildren([
    adminIndex,
    adminExercises.addChildren([adminExercisesIndex, adminExercise]),
    adminPrograms.addChildren([adminProgramsIndex, adminProgram]),
    adminFoods.addChildren([adminFoodsIndex, adminFood]),
    adminUsers,
  ]),
]);

export const router = createRouter({ routeTree, defaultPreload: 'intent' });

// Signed out (or refresh token expired) → back to the login screen.
sessionStore.subscribe((s) => {
  const open = ['/login', '/register', '/reset/'];
  if (!s && !open.some((p) => location.pathname.startsWith(p))) {
    void router.navigate({ to: '/login' });
  }
});

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router;
  }
}

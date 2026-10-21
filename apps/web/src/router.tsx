import {
  createRootRoute,
  createRoute,
  createRouter,
  Outlet,
  redirect,
} from '@tanstack/react-router';
import { auth } from './api/http';
import { Shell } from './components/Shell';
import { isAdmin } from './lib/session';
import { AdminPage } from './pages/AdminPage';
import { AuthPage } from './pages/AuthPage';
import { ProgramsPage } from './pages/ProgramsPage';
import { StartProgramPage } from './pages/StartProgramPage';
import { TodayPage } from './pages/TodayPage';

const root = createRootRoute({ component: Outlet });

const requireAuth = () => {
  if (!auth.get()) throw redirect({ to: '/login' });
};
const requireAdmin = () => {
  if (!isAdmin(auth.get())) throw redirect({ to: '/' });
};
const guestOnly = () => {
  if (auth.get()) throw redirect({ to: '/' });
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

const app = createRoute({
  getParentRoute: () => root,
  id: 'app',
  beforeLoad: requireAuth,
  component: Shell,
});
const today = createRoute({ getParentRoute: () => app, path: '/', component: TodayPage });
const programs = createRoute({
  getParentRoute: () => app,
  path: '/programs',
  component: ProgramsPage,
});
const startProgram = createRoute({
  getParentRoute: () => app,
  path: '/programs/$slug/start',
  component: function Start() {
    const { slug } = startProgram.useParams();
    return <StartProgramPage slug={slug} />;
  },
});

const admin = createRoute({
  getParentRoute: () => app,
  path: '/admin',
  beforeLoad: requireAdmin,
  component: AdminPage,
});

const routeTree = root.addChildren([
  login,
  register,
  app.addChildren([today, programs, startProgram, admin]),
]);

export const router = createRouter({ routeTree, defaultPreload: 'intent' });

// Signed out (or refresh token expired) → back to the login screen.
auth.subscribe((s) => {
  if (!s && !location.pathname.startsWith('/login') && !location.pathname.startsWith('/register')) {
    void router.navigate({ to: '/login' });
  }
});

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router;
  }
}

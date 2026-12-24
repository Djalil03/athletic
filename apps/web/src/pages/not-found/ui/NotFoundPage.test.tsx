import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  Outlet,
  RouterProvider,
} from '@tanstack/react-router';
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { NotFoundPage } from './NotFoundPage';

describe('NotFoundPage (task 062)', () => {
  it('an unknown address shows the page and the way home', async () => {
    const root = createRootRoute({ component: Outlet, notFoundComponent: NotFoundPage });
    const home = createRoute({ getParentRoute: () => root, path: '/', component: () => null });
    const router = createRouter({
      routeTree: root.addChildren([home]),
      history: createMemoryHistory({ initialEntries: ['/nowhere/at/all'] }),
    });
    render(<RouterProvider router={router} />);
    expect(await screen.findByRole('heading', { name: 'Такой страницы нет' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'На главную' }).getAttribute('href')).toBe('/');
  });
});

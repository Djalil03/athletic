import type { Meta, StoryObj } from '@storybook/react-vite';
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
} from '@tanstack/react-router';
import { BottomNav } from './BottomNav';

/** BottomNav links need a router; this one only knows the two sections. */
function withRouter(path: string) {
  const root = createRootRoute({
    component: () => (
      <div className="relative h-40">
        <BottomNav className="absolute inset-x-0 bottom-0 rounded-t-xl bg-glass px-2 pt-2 pb-2 shadow-lg [-webkit-backdrop-filter:var(--glass-blur)] [backdrop-filter:var(--glass-blur)]" />
      </div>
    ),
  });
  const routes = ['/', '/programs'].map((p) =>
    createRoute({ getParentRoute: () => root, path: p, component: () => null }),
  );
  const router = createRouter({
    routeTree: root.addChildren(routes),
    history: createMemoryHistory({ initialEntries: [path] }),
  });
  return <RouterProvider router={router} />;
}

const meta = {
  title: 'widgets/BottomNav',
  component: BottomNav,
  parameters: { layout: 'fullscreen' },
} satisfies Meta<typeof BottomNav>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Today: Story = { render: () => withRouter('/') };
export const Programmes: Story = { render: () => withRouter('/programs') };

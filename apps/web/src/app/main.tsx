import '@fontsource-variable/onest';
import '@fontsource-variable/unbounded';
import './styles.css';
import '@/shared/i18n';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { RouterProvider } from '@tanstack/react-router';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { sessionAuthBinding } from '@/entities/session';
import { ApiError, bindAuth } from '@/shared/api';
import { router } from './router';

// The API client takes its tokens from the session entity (shared/ cannot import entities/).
bindAuth(sessionAuthBinding);

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: (count, error) => !(error instanceof ApiError && error.status < 500) && count < 2,
    },
  },
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  </StrictMode>,
);

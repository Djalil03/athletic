import { defineConfig } from 'orval';

// Regenerate after API changes: pnpm --filter @athletic/api openapi && pnpm --filter @athletic/web api:generate
export default defineConfig({
  athletic: {
    input: '../api/openapi.json',
    output: {
      mode: 'tags-split',
      target: 'src/shared/api/generated',
      schemas: 'src/shared/api/generated/model',
      client: 'react-query',
      httpClient: 'fetch',
      clean: true,
      override: {
        mutator: { path: 'src/shared/api/http.ts', name: 'http' },
        fetch: { includeHttpResponseReturnType: false },
      },
    },
  },
});

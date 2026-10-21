import js from '@eslint/js';
import prettier from 'eslint-config-prettier';
import { defineConfig, globalIgnores } from 'eslint/config';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';
import tseslint from 'typescript-eslint';

// Type-aware rules need the nearest tsconfig.json of each file (project service).
const typed = { parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname } };

export default defineConfig(
  globalIgnores([
    '**/dist/',
    '**/.turbo/',
    '**/coverage/',
    '**/storybook-static/',
    'apps/web/src/shared/api/generated/',
    'apps/api/drizzle/',
  ]),

  { files: ['**/*.{js,mjs,cjs,ts,tsx}'], extends: [js.configs.recommended] },
  // Config files and scripts outside any tsconfig: syntax-level TS rules only.
  {
    files: ['**/*.{ts,tsx}'],
    extends: [tseslint.configs.recommended],
    rules: {
      // `const { id: _id, ...rest } = x` is how a field is dropped.
      '@typescript-eslint/no-unused-vars': ['error', { ignoreRestSiblings: true }],
    },
  },
  {
    files: ['packages/core/src/**/*.ts'],
    extends: [tseslint.configs.strictTypeChecked],
    languageOptions: typed,
  },
  {
    files: ['apps/*/src/**/*.{ts,tsx}'],
    extends: [tseslint.configs.recommendedTypeChecked],
    languageOptions: typed,
  },
  {
    files: ['apps/web/src/**/*.{ts,tsx}'],
    extends: [reactHooks.configs.flat.recommended],
    languageOptions: { globals: globals.browser },
    rules: {
      // onClick={async () => …} is fine: React ignores the returned promise.
      '@typescript-eslint/no-misused-promises': [
        'error',
        { checksVoidReturn: { attributes: false } },
      ],
      // TanStack Router navigates by `throw redirect(…)`.
      '@typescript-eslint/only-throw-error': [
        'error',
        { allow: [{ from: 'package', package: '@tanstack/router-core', name: 'Redirect' }] },
      ],
    },
  },
  {
    // DDD layers of the API: the domain is plain TypeScript on top of @athletic/core.
    files: ['apps/api/src/modules/*/domain/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            { group: ['@nestjs/*'], message: 'domain/ is framework-free.' },
            { group: ['drizzle-orm', 'drizzle-orm/*'], message: 'domain/ knows no database.' },
            { group: ['express'], message: 'domain/ knows no HTTP.' },
            {
              group: ['**/application/**', '**/infrastructure/**', '**/interface/**', '*.dto.js'],
              message: 'domain/ depends only on @athletic/core and shared/kernel.',
            },
            {
              group: ['**/shared/*', '!**/shared/kernel', '**/shared/*/**', '!**/shared/kernel/**'],
              message: 'From shared/ the domain may use kernel only.',
            },
          ],
        },
      ],
    },
  },
  {
    // Use cases work through domain ports; Drizzle and HTTP stay in infrastructure / interface.
    files: ['apps/api/src/modules/*/application/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            { group: ['drizzle-orm', 'drizzle-orm/*', 'express'], message: 'Use a domain port.' },
            {
              group: ['**/infrastructure/**', '**/interface/**', '**/shared/db/**', '*.dto.js'],
              message: 'application/ depends on domain ports, not on adapters or DTOs.',
            },
          ],
        },
      ],
    },
  },
  {
    // Response bodies from supertest are `any`; indexed access needs `!` under noUncheckedIndexedAccess.
    files: ['**/*.test.ts'],
    rules: {
      '@typescript-eslint/no-unsafe-argument': 'off',
      '@typescript-eslint/no-unsafe-assignment': 'off',
      '@typescript-eslint/no-unsafe-call': 'off',
      '@typescript-eslint/no-unsafe-member-access': 'off',
      '@typescript-eslint/no-non-null-assertion': 'off',
    },
  },
  {
    files: ['apps/api/**', 'packages/**', '**/*.config.{ts,mjs,js}', '**/*.mjs'],
    languageOptions: { globals: globals.node },
  },

  prettier,
);

import { defineConfig } from 'vite-plus';

export default defineConfig({
  // Astro owns dev/build; this config is for the Vite+ toolchain.
  fmt: {
    singleQuote: true,
    astro: true,
    ignorePatterns: ['pnpm-lock.yaml'],
  },
  test: {
    // scripts/*.test.ts run on node:test (pnpm test:previews).
    projects: [
      { test: { name: 'unit', include: ['src/**/*.test.ts'] } },
      // Opens the built site in Chrome (pnpm test:browser).
      {
        test: {
          name: 'browser',
          include: ['tests/**/*.test.ts'],
          testTimeout: 15_000,
          hookTimeout: 45_000,
        },
      },
    ],
  },
  lint: {
    plugins: ['typescript', 'unicorn', 'oxc'],
    categories: { correctness: 'error' },
    jsPlugins: [{ name: 'vite-plus', specifier: 'vite-plus/oxlint-plugin' }],
    rules: { 'vite-plus/prefer-vite-plus-imports': 'error' },
    options: { denyWarnings: true, typeAware: true, typeCheck: true },
  },
});

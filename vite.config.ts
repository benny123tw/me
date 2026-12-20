import { defineConfig } from 'vite-plus';

export default defineConfig({
  // Astro owns dev/build; this config is for the Vite+ toolchain.
  fmt: {
    singleQuote: true,
    astro: true,
    ignorePatterns: ['pnpm-lock.yaml'],
  },
  test: {
    // Unit tests for the pure modules; scripts/*.test.mjs run on node:test (pnpm test:previews).
    include: ['src/**/*.test.ts'],
  },
  lint: {
    plugins: ['typescript', 'unicorn', 'oxc', 'vue'],
    categories: { correctness: 'error' },
    jsPlugins: [{ name: 'vite-plus', specifier: 'vite-plus/oxlint-plugin' }],
    rules: { 'vite-plus/prefer-vite-plus-imports': 'error' },
    options: { denyWarnings: true, typeAware: true, typeCheck: true },
  },
});

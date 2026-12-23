import { defineConfig } from 'vite-plus';

// What lint keeps out, and why.
const nodeTest = { name: 'node:test', message: 'Vitest runs every test. Use vite-plus/test.' };
const COLLECTIONS =
  'Collections exist only inside Astro, so unit tests fail. Take the content as an argument.';
const collections = { name: 'astro:content', message: COLLECTIONS, allowTypeImports: true };
const loaders = {
  regex: '^\\.\\.?/(.*/)?(content|content\\.config|resume)(\\.[jt]s)?$',
  message: COLLECTIONS,
  allowTypeImports: true,
};
const page = {
  group: ['**/components/**', '**/pages/**', '**/scripts/**'],
  message: 'Pages and scripts import src/lib, not the other way round.',
};
/** What Node has too, so that `no-undef` allows it. */
const pageGlobals = [
  'fetch',
  'global',
  'globalThis',
  'localStorage',
  'navigator',
  'sessionStorage',
  'setInterval',
  'setTimeout',
].map((name) => ({ name, message: 'src/lib has no page. Use it in src/scripts, or pass it in.' }));

export default defineConfig({
  // Astro owns dev/build; this config is for the Vite+ toolchain.
  fmt: {
    singleQuote: true,
    astro: true,
    ignorePatterns: ['pnpm-lock.yaml'],
  },
  test: {
    projects: [
      { test: { name: 'unit', include: ['{src,scripts}/**/*.test.ts'] } },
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
    plugins: ['typescript', 'unicorn', 'oxc', 'import'],
    categories: { correctness: 'error' },
    jsPlugins: [
      { name: 'vite-plus', specifier: 'vite-plus/oxlint-plugin' },
      { name: 'site', specifier: './scripts/lint-rules.ts' },
    ],
    rules: {
      'vite-plus/prefer-vite-plus-imports': 'error',
      'import/no-cycle': 'error',
      // `import { type A }` still loads the module when the code runs. `import type` doesn't.
      'typescript/no-import-type-side-effects': 'error',
      'no-restricted-imports': ['error', { paths: [nodeTest] }],
      // Just above what the code has now, so that no part grows into the next 1,600-line script.
      complexity: ['error', 40],
      'max-lines': ['error', { max: 500, skipBlankLines: true, skipComments: true }],
      'max-lines-per-function': ['error', { max: 250, skipBlankLines: true, skipComments: true }],
    },
    // An override replaces a rule's options, so each one repeats what it keeps.
    overrides: [
      {
        files: ['src/**/*.{ts,astro}'],
        rules: {
          'site/no-colour': 'error',
          'site/no-media-query': 'error',
          'site/no-width-check': 'error',
        },
      },
      {
        files: ['src/lib/{palette,breakpoints}.ts', '**/*.test.ts'],
        rules: { 'site/no-colour': 'off', 'site/no-media-query': 'off' },
      },
      {
        files: ['src/lib/**/*.ts'],
        // Without the browser's globals, `no-undef` reports `document`, `innerWidth` and the rest.
        env: { node: true, browser: false },
        rules: {
          'no-undef': 'error',
          'no-restricted-globals': ['error', ...pageGlobals],
          'no-restricted-imports': [
            'error',
            { paths: [nodeTest, collections], patterns: [page, loaders] },
          ],
        },
      },
      {
        files: ['src/lib/{content,resume}.ts'],
        rules: { 'no-restricted-imports': ['error', { paths: [nodeTest], patterns: [page] }] },
      },
    ],
    options: { denyWarnings: true, typeAware: true, typeCheck: true },
  },
});

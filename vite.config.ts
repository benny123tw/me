import { defineConfig } from 'vite-plus';

export default defineConfig({
  // Astro owns dev/build; this config is for the Vite+ toolchain.
  fmt: {
    singleQuote: true,
    astro: true,
    ignorePatterns: ['pnpm-lock.yaml'],
  },
  lint: {
    plugins: ['typescript', 'unicorn', 'oxc', 'vue'],
    categories: { correctness: 'error' },
    jsPlugins: [{ name: 'vite-plus', specifier: 'vite-plus/oxlint-plugin' }],
    rules: { 'vite-plus/prefer-vite-plus-imports': 'error' },
    options: { denyWarnings: true, typeAware: true, typeCheck: true },
  },
});

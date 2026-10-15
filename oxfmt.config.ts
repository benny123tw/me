import { defineConfig } from 'oxfmt';

export default defineConfig({
  singleQuote: true,
  astro: true,
  ignorePatterns: ['pnpm-lock.yaml'],
});

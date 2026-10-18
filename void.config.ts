import { defineConfig } from 'void/config';

export default defineConfig({
  target: 'cloudflare',
  inference: {
    appType: 'static',
    build: 'astro build',
    outputDir: 'dist',
    bindings: { db: false, kv: false, storage: false, ai: false, email: false },
  },
  routing: { isr: false, notFound: '404-page' },
  worker: {
    compatibility_date: '2026-10-18',
    compatibility_flags: ['nodejs_compat'],
  },
  cloudflare: {
    account_id: '2a719a7d66c90eb43044dd9cde62b948',
    name: 'benny-personal-website',
    workers_dev: true,
    preview_urls: true,
  },
});

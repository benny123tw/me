import { defineConfig } from 'astro/config';
import vue from '@astrojs/vue';

export default defineConfig({
  site: process.env.SITE_URL || 'https://benny-personal-website.benny123tw.workers.dev',
  output: 'static',
  integrations: [vue()],
});

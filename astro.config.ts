import { defineConfig } from 'astro/config';
import vue from '@astrojs/vue';

export default defineConfig({
  site: process.env.SITE_URL || 'https://bennyyen.com',
  output: 'static',
  integrations: [vue()],
});

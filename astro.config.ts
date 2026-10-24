import { defineConfig } from 'astro/config';
import vue from '@astrojs/vue';
import icon from 'astro-icon';

export default defineConfig({
  site: process.env.SITE_URL || 'https://benny-personal-website.benny123tw.workers.dev',
  output: 'static',
  integrations: [vue(), icon()],
});

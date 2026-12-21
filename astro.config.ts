import { defineConfig } from 'astro/config';
import vue from '@astrojs/vue';
import { codeTheme } from './src/lib/code-theme';

export default defineConfig({
  site: process.env.SITE_URL || 'https://bennyyen.com',
  output: 'static',
  // profile.html, not profile/index.html: Cloudflare then serves /profile as is instead of
  // redirecting it to /profile/.
  build: { format: 'file' },
  markdown: { shikiConfig: { theme: codeTheme } },
  integrations: [vue()],
});

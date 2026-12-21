import { defineConfig } from 'astro/config';
import vue from '@astrojs/vue';
import { resumePdf } from './scripts/resume-pdf';
import { website } from './src/data/profile';
import { codeTheme } from './src/lib/code-theme';

export default defineConfig({
  site: process.env.SITE_URL || website,
  output: 'static',
  // profile.html, not profile/index.html: Cloudflare then serves /profile as is instead of
  // redirecting it to /profile/.
  // Styles go in the page. Right after a deployment, Cloudflare can serve a page from one version
  // and miss the files of the other, and a page without its stylesheet is bare text.
  build: { format: 'file', inlineStylesheets: 'always' },
  // These answer curl with text (docs/deployment.md). A browser gets the same thing on a page.
  redirects: {
    '/fish': '/#.config/fish/config.fish',
    '/work': '/profile',
    '/rain': '/#rain',
  },
  markdown: { shikiConfig: { theme: codeTheme } },
  integrations: [vue(), resumePdf()],
});

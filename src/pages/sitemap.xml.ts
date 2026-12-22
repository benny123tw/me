// /sitemap.xml: the pages search engines should know about. Drafts are left out, also in previews.

import type { APIContext } from 'astro';
import { getNotes } from '../lib/content';
import { isoDate } from '../lib/dates';
import { getResume } from '../lib/resume';

export async function GET({ site }: APIContext) {
  if (!site) throw new Error('The sitemap needs `site` in astro.config.ts');
  const resume = await getResume();
  const notes = (await getNotes()).filter(({ data }) => !data.draft);
  const pages: { path: string; date?: string }[] = [
    { path: '/' },
    { path: '/profile' },
    ...(resume && !resume.draft ? [{ path: '/resume' }] : []),
    ...(notes.length ? [{ path: '/notes' }] : []),
    ...notes.map(({ id, data }) => ({ path: `/notes/${id}`, date: isoDate(data.date) })),
  ];
  const urls = pages.map(
    ({ path, date }) =>
      `  <url><loc>${new URL(path, site)}</loc>${date ? `<lastmod>${date}</lastmod>` : ''}</url>\n`,
  );
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('')}</urlset>\n`,
    { headers: { 'content-type': 'application/xml' } },
  );
}

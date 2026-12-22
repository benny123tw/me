// /notes/rss.xml. The file name is a parameter so that the feed exists only once a note does.

import rss from '@astrojs/rss';
import type { APIContext } from 'astro';
import { name } from '../../data/profile';
import { getNotes } from '../../lib/content';

export async function getStaticPaths() {
  return (await getNotes()).length ? [{ params: { feed: 'rss' } }] : [];
}

export async function GET({ site }: APIContext) {
  if (!site) throw new Error('RSS needs `site` in astro.config.ts');
  return rss({
    title: `${name} · Notes`,
    description: 'Notes on life and tech.',
    site,
    trailingSlash: false,
    items: (await getNotes()).map(({ id, data }) => ({
      title: data.title,
      link: `/notes/${id}`,
      pubDate: data.date,
      description: data.summary,
      categories: data.tags,
    })),
  });
}

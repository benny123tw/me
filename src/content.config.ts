import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const work = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/work' }),
  schema: z.object({
    order: z.number(),
    title: z.string(),
    role: z.string(),
    stack: z.array(z.string()),
    summary: z.string(),
    featured: z.boolean().default(false),
    stat: z.object({ label: z.string(), value: z.string() }).optional(),
    lesson: z.string().optional(),
  }),
});

const path = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/path' }),
  schema: z.object({
    order: z.number(),
    stage: z.string(),
  }),
});

export const collections = { work, path };

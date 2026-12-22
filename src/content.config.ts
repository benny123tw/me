import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';
import { resumeSchema } from './lib/resume-data';

const work = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/work' }),
  schema: z.object({
    order: z.number(),
    title: z.string(),
    role: z.string(),
    stack: z.array(z.string()),
    summary: z.string(),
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

const notes = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/notes' }),
  schema: z.object({
    title: z.string(),
    date: z.coerce.date(),
    summary: z.string(),
    tags: z.array(z.enum(['life', 'tech'])).default([]),
    lang: z.enum(['en', 'zh-Hant']).default('en'),
    /** Shown only in `pnpm dev` and pull request previews (src/lib/content.ts). */
    draft: z.boolean().default(false),
  }),
});

// One file: resume.yaml. resume.private.yaml is left out on purpose (src/lib/resume.ts).
const resume = defineCollection({
  loader: glob({ pattern: 'resume.yaml', base: './src/content/resume' }),
  schema: resumeSchema,
});

export const collections = { work, path, notes, resume };

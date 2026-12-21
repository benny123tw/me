// What resume.yaml may hold, and the small pieces of logic around it. Free of Astro's content
// module so unit tests can import it (src/lib/resume-data.test.ts).

import { z } from 'astro/zod';

/** Marks a fact that is still missing. A résumé that is not a draft may not have any. */
const TODO = /\bTODO\b/;
export const isTodo = (value: string | number) => TODO.test(String(value));

const text = z.string().trim().min(1);
const date = (pattern: RegExp, error: string) => z.string({ error }).regex(pattern, error);
const month = date(/^(?:\d{4}-(?:0[1-9]|1[0-2])|TODO)$/, 'use a year and month, such as 2025-01');
const monthOrPresent = date(
  /^(?:\d{4}-(?:0[1-9]|1[0-2])|present|TODO)$/,
  'use a year and month, such as 2025-01, or present',
);
const year = z.union([z.number().int().min(1950).max(2100), z.literal('TODO')], {
  error: 'use a year, such as 2018',
});

// Strict objects, so that a misspelled field is an error instead of text that never shows up.
const fields = z.strictObject({
  draft: z.boolean().default(false),
  headline: text,
  summary: text,
  experience: z
    .array(
      z.strictObject({
        title: text,
        company: text,
        location: text.optional(),
        start: month,
        end: monthOrPresent,
        highlights: z
          .array(z.strictObject({ name: text, stack: text.optional(), text }))
          .default([]),
      }),
    )
    .min(1),
  skills: z.array(z.strictObject({ name: text, items: z.array(text).min(1) })).default([]),
  education: z
    .array(z.strictObject({ degree: text, school: text, start: year, end: year }))
    .default([]),
  community: z.array(text).default([]),
});
export type Resume = z.infer<typeof fields>;

/** Where the TODOs are, such as `experience.0.start`. */
export function todos(value: unknown, path: (string | number)[] = []): (string | number)[][] {
  if (typeof value === 'string') return isTodo(value) ? [path] : [];
  if (Array.isArray(value)) return value.flatMap((v, i) => todos(v, [...path, i]));
  if (value && typeof value === 'object')
    return Object.entries(value).flatMap(([k, v]) => todos(v, [...path, k]));
  return [];
}

export const resumeSchema = fields.superRefine((resume, ctx) => {
  for (const list of ['experience', 'education'] as const) {
    resume[list].forEach(({ start, end }, i) => {
      // Both are YYYY-MM or both are years, so they compare as they are.
      if (end !== 'present' && !isTodo(start) && !isTodo(end) && start > end)
        ctx.addIssue({ code: 'custom', path: [list, i, 'end'], message: 'ends before it starts' });
    });
  }
  if (resume.draft) return;
  for (const path of todos(resume))
    ctx.addIssue({ code: 'custom', path, message: 'replace the TODO, or set `draft: true`' });
});

/**
 * Puts the private details over the public résumé. `overrides` holds only what differs: a job is
 * found by its title and its fields replaced one by one, and any other field is replaced whole.
 */
export function withPrivate(resume: Resume, overrides: unknown): Resume {
  const { experience = [], ...rest } = z
    .looseObject({ experience: z.array(z.looseObject({ title: text })).optional() })
    .parse(overrides ?? {});
  for (const { title } of experience)
    if (!resume.experience.some((job) => job.title === title))
      throw new Error(`resume.private.yaml: no job called "${title}" in resume.yaml`);
  return resumeSchema.parse({
    ...resume,
    ...rest,
    // Missing facts are reported by `pnpm resume` instead of stopping it.
    draft: true,
    experience: resume.experience.map((job) => ({
      ...job,
      ...experience.find(({ title }) => title === job.title),
    })),
  });
}

const monthYear = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
});
const shown = (date: string | number) =>
  date === 'present'
    ? 'Present'
    : typeof date === 'string' && !isTodo(date)
      ? monthYear.format(new Date(`${date}-01`))
      : String(date);

/** `Jan 2025 – Present`, or `2018 – 2022`. */
export const period = (start: string | number, end: string | number) =>
  `${shown(start)} – ${shown(end)}`;

// The résumé: src/content/resume/resume.yaml, shown at /resume and printed to /resume.pdf.
// While it is a draft, neither exists on the live site and nothing links to them.

import { existsSync, readFileSync } from 'node:fs';
import { getEntry } from 'astro:content';
import { parse } from 'yaml';
import { showDrafts } from './drafts';
import { withPrivate, type Resume } from './resume-data';

/**
 * Set by `pnpm resume` alone (scripts/resume.mjs), which builds into a folder of its own. The
 * private file is read here and not through a content collection, so that nothing private reaches
 * Astro's cache or a build that is deployed.
 */
const PRIVATE = process.env.RESUME_PRIVATE;

export async function getResume(): Promise<Resume | null> {
  const resume = (await getEntry('resume', 'resume'))?.data;
  if (!resume) return null;
  if (PRIVATE)
    return existsSync(PRIVATE) ? withPrivate(resume, parse(readFileSync(PRIVATE, 'utf8'))) : resume;
  return showDrafts || !resume.draft ? resume : null;
}

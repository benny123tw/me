// The writing section: notes/*.md, shown at /notes, /notes/<id> and in the terminal's notes/.
// While there is no note to show, none of those exist and nothing links to them.

import { getCollection, type CollectionEntry } from 'astro:content';

export type Note = CollectionEntry<'notes'>;

/** Drafts show in `pnpm dev` and in pull request previews (DRAFTS, set in ci.yml), not live. */
const DRAFTS = import.meta.env.DEV || process.env.DRAFTS === 'true';

/** Every note to show, newest first. */
export async function getNotes(): Promise<Note[]> {
  const notes = await getCollection('notes', ({ data }) => DRAFTS || !data.draft);
  return notes.sort(
    (a, b) => b.data.date.getTime() - a.data.date.getTime() || a.id.localeCompare(b.id),
  );
}

/** Front matter dates carry no time, so they are read and written in UTC. */
export const isoDate = (date: Date) => date.toISOString().slice(0, 10);

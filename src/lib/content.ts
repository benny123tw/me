// The content collections in src/content/, and which optional sections the site has. Only this file
// and resume.ts read them. `astro:content` exists only inside Astro, so code that takes the content
// as an argument, such as terminal.ts, can have unit tests.

import { getCollection, type CollectionEntry } from 'astro:content';
import { showDrafts } from './drafts';
import { getResume } from './resume';

export type Work = CollectionEntry<'work'>;
export type Stage = CollectionEntry<'path'>;
export type Note = CollectionEntry<'notes'>;

const byOrder = (a: { data: { order: number } }, b: { data: { order: number } }) =>
  a.data.order - b.data.order;

export const getWork = async () => (await getCollection('work')).sort(byOrder);

/** Every note to show, newest first. */
export async function getNotes(): Promise<Note[]> {
  const notes = await getCollection('notes', ({ data }) => showDrafts || !data.draft);
  return notes.sort(
    (a, b) => b.data.date.getTime() - a.data.date.getTime() || a.id.localeCompare(b.id),
  );
}

export interface Content {
  work: Work[];
  path: Stage[];
  notes: Note[];
  /** Whether /notes, its feed and the terminal's notes/ exist. Nothing links to them otherwise. */
  hasNotes: boolean;
  /** The same for /resume and /resume.pdf. */
  hasResume: boolean;
}

export async function getContent(): Promise<Content> {
  const notes = await getNotes();
  return {
    work: await getWork(),
    path: (await getCollection('path')).sort(byOrder),
    notes,
    hasNotes: notes.length > 0,
    hasResume: (await getResume()) !== null,
  };
}

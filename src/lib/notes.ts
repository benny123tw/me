// The writing section: notes/*.md, shown at /notes, /notes/<id> and in the terminal's notes/.
// While there is no note to show, none of those exist and nothing links to them.

import { getCollection, type CollectionEntry } from 'astro:content';
import { showDrafts } from './drafts';

export type Note = CollectionEntry<'notes'>;

/** Every note to show, newest first. */
export async function getNotes(): Promise<Note[]> {
  const notes = await getCollection('notes', ({ data }) => showDrafts || !data.draft);
  return notes.sort(
    (a, b) => b.data.date.getTime() - a.data.date.getTime() || a.id.localeCompare(b.id),
  );
}

/** Front matter dates carry no time, so they are read and written in UTC. */
export const isoDate = (date: Date) => date.toISOString().slice(0, 10);

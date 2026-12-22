import { getCollection, type CollectionEntry } from 'astro:content';

export type Work = CollectionEntry<'work'>;
export type Stage = CollectionEntry<'path'>;

const byOrder = (a: { data: { order: number } }, b: { data: { order: number } }) =>
  a.data.order - b.data.order;

export const getWork = async () => (await getCollection('work')).sort(byOrder);
export const getPath = async () => (await getCollection('path')).sort(byOrder);

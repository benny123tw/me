import { readFileSync } from 'node:fs';
import { expect, it } from 'vite-plus/test';
import { FOLDED_STORIES, ONE_WINDOW } from './breakpoints';

it.each([
  ['terminal.css', ONE_WINDOW],
  ['open-world.css', FOLDED_STORIES],
])('%s has the breakpoint %s', (file, query) => {
  const css = readFileSync(new URL(`../styles/${file}`, import.meta.url), 'utf8');
  expect(css).toContain(`@media ${query} {`);
});

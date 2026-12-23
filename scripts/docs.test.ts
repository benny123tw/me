// The commands, paths and links in the docs lead somewhere.

import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { expect, it } from 'vite-plus/test';
import { scripts } from '../package.json';

const root = new URL('../', import.meta.url);
const docs = readdirSync(new URL('docs/', root)).filter((name) => name.endsWith('.md'));

/** Commands of pnpm itself that the docs use. */
const PNPM = ['add', 'exec', 'install'];
/** Scripts with the name of a command of pnpm, which runs its own unless `run` is there. */
const NEEDS_RUN = ['deploy'];

it.each(['README.md', ...docs.map((name) => `docs/${name}`)])('%s', (file) => {
  const text = readFileSync(new URL(file, root), 'utf8');
  const wrong: string[] = [];

  for (const [code] of text.matchAll(/```[\s\S]*?```|`[^`\n]+`/g)) {
    for (const [command, run, name] of code.matchAll(/\bpnpm (run )?([a-z][\w:-]*)/g)) {
      if (!(name in scripts) && (run || !PNPM.includes(name))) wrong.push(command);
      // The text may say what `pnpm deploy` does, but a block is there to be copied.
      if (NEEDS_RUN.includes(name) && !run && code.startsWith('```')) wrong.push(command);
    }
    const path = /^`((?:docs|public|scripts|src|tests|worker|\.github)\/[\w./[\]-]+)`$/.exec(code);
    if (path && !existsSync(new URL(path[1], root))) wrong.push(path[1]);
  }

  for (const [, link] of text.matchAll(/\]\((?!\w+:)([^)#\s]+)/g))
    if (!existsSync(new URL(link, new URL(file, root)))) wrong.push(link);

  // The private résumé file exists only on my machine.
  expect(wrong.filter((x) => x !== 'src/content/resume/resume.private.yaml')).toEqual([]);
});

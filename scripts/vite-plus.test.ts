// Vite+ comes as two packages that need matching versions. pnpm-workspace.yaml names both, and
// Dependabot updates only vite-plus. Everything else still passes with the old Vite.

import { readFileSync } from 'node:fs';
import { expect, it } from 'vite-plus/test';
import { parse } from 'yaml';

const read = (file: string) => readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');

it('pairs vite with the version vite-plus needs', () => {
  const { catalog } = parse(read('pnpm-workspace.yaml'));
  const { version, dependencies } = JSON.parse(read('node_modules/vite-plus/package.json'));

  expect(
    catalog.vite,
    `vite-plus ${version} needs another vite: update catalog.vite in pnpm-workspace.yaml, then run pnpm install`,
  ).toBe(dependencies.vite);
});

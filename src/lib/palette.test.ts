import { readFileSync } from 'node:fs';
import { expect, it } from 'vite-plus/test';
import { deskColor, palette, profileColor, type ThemeColor } from './palette';

const read = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8');
/** The variables that a stylesheet sets in its first rule. */
const variables = (path: string) =>
  Object.fromEntries(
    [...read(path).matchAll(/:root \{[^}]*\}/g)][0][0]
      .matchAll(/--([\w-]+): ([^;]+);/g)
      .map(([, name, value]) => [name, value]),
  );
const lightDark = ({ light, dark }: ThemeColor) => `light-dark(${light}, ${dark})`;

const base = variables('src/styles/base.css');
const profile = variables('src/styles/profile.css');

it('has the colours of the terminal', () => {
  expect(base).toMatchObject(palette);
});

it('has the background of each page', () => {
  expect(base.desk).toBe(lightDark(deskColor));
  expect(profile.bg).toBe(lightDark(profileColor));
});

it('matches the social preview image', () => {
  expect(base).toMatchObject(variables('scripts/og/og.html'));
});

it("wipes the terminal in the profile page's yellow", () => {
  const wipe = /\.xwipe::after \{[^}]*\}/.exec(read('src/styles/terminal.css'))?.[0];
  expect(wipe).toContain(`background: ${profile.y};`);
});

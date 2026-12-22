// What every part of the terminal reads: the files built at build time (src/lib/terminal.ts), and a
// few things about the page.

import { shellPaths } from '../../lib/commands';
import { hashToFile as fileForHash, resolveFile, type Cwd } from '../../lib/shell';
import type { TerminalData } from '../../lib/terminal';
import { byId } from '../dom';

export const site = JSON.parse(byId('terminal-data').textContent ?? '{}') as TerminalData;
export const FILES = site.files;
export const FILE_NAMES = Object.keys(FILES);
export const PATHS = shellPaths(site);

const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
/** Whether the visitor asked for less motion. They can change it while the page is open. */
export const reduce = () => reducedMotion.matches;
export const wait = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));

export const resolve = (input: string, from?: Cwd) => resolveFile(FILE_NAMES, input, from);
export const hashToFile = (h: string) => fileForHash(FILE_NAMES, h);
export function setHash(h: string) {
  history.replaceState(null, '', h ? `#${h}` : location.pathname + location.search);
}

export async function copy(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}
export const copyMail = () => copy(site.email);

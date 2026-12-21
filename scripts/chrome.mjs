// Finds the Chrome or Chromium that prints the résumé and renders the social preview image.
import { existsSync } from 'node:fs';

const candidates = [
  process.env.CHROME,
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
].filter((path) => path !== undefined);

/** @returns {string} */
export function findChrome() {
  const chrome = candidates.find((path) => existsSync(path));
  if (!chrome) throw new Error('No Chrome found. Set CHROME to its path.');
  return chrome;
}

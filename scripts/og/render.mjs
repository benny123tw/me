// Renders scripts/og/og.html to public/og.png (1200×630) with a local Chrome or Chromium.
// Set CHROME to its path if it is not in the usual place.
import { execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { findChrome } from '../chrome.mjs';

const page = pathToFileURL(fileURLToPath(new URL('og.html', import.meta.url)));
const out = fileURLToPath(new URL('../../public/og.png', import.meta.url));
execFileSync(
  findChrome(),
  [
    '--headless',
    '--disable-gpu',
    '--hide-scrollbars',
    '--force-device-scale-factor=1',
    '--window-size=1200,630',
    '--virtual-time-budget=2000',
    `--screenshot=${out}`,
    page.href,
  ],
  { stdio: 'inherit' },
);
console.log(`Wrote ${out}`);

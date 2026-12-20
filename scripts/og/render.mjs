// Renders scripts/og/og.html to public/og.png (1200×630) with a local Chrome or Chromium.
// Set CHROME to its path if it is not in the usual place.
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';

const candidates = [
  process.env.CHROME,
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
].filter(Boolean);
const chrome = candidates.find((p) => existsSync(p));
if (!chrome) throw new Error('No Chrome found. Set CHROME to its path.');

const page = pathToFileURL(fileURLToPath(new URL('og.html', import.meta.url)));
const out = fileURLToPath(new URL('../../public/og.png', import.meta.url));
execFileSync(
  chrome,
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

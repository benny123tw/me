// `pnpm icons`: draws the icons that can't be SVG from public/favicon.svg, with a local Chrome.
// - apple-touch-icon.png: an iPhone's home screen. The phone rounds the corners and paints
//   transparent parts black, so the B sits on a plain square without the key around it.
// - favicon.ico: browsers and tools that don't read the SVG.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { findChrome } from './chrome.ts';

const file = (name: string) => fileURLToPath(new URL(`../public/${name}`, import.meta.url));
const key = readFileSync(file('favicon.svg'), 'utf8');
const letter = key.replace(/<!--.*?-->|<rect[^>]*>|<\/?svg[^>]*>/gs, '');
const touch = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" fill="#171717" /><g transform="translate(-4.5 5)">${letter}</g></svg>`;

const dir = mkdtempSync(join(tmpdir(), 'icons-'));

function png(svg: string, size: number): Buffer {
  const page = join(dir, 'icon.html');
  const out = join(dir, 'icon.png');
  writeFileSync(
    page,
    `<!doctype html><style>body{margin:0}svg{display:block;width:${size}px;height:${size}px}</style>${svg}`,
  );
  execFileSync(
    findChrome(),
    [
      '--headless',
      '--disable-gpu',
      '--hide-scrollbars',
      '--force-device-scale-factor=1',
      '--default-background-color=00000000',
      `--user-data-dir=${join(dir, 'chrome')}`,
      `--window-size=${size},${size}`,
      `--screenshot=${out}`,
      pathToFileURL(page).href,
    ],
    { stdio: 'ignore' },
  );
  const image = readFileSync(out);
  const [width, height] = [image.readUInt32BE(16), image.readUInt32BE(20)];
  if (width !== size || height !== size)
    throw new Error(`Chrome drew ${width}×${height} instead of ${size}×${size}.`);
  return image;
}

/** An .ico file: a header, an entry for each size, then the PNGs. */
function ico(images: { size: number; data: Buffer }[]): Buffer {
  const head = Buffer.alloc(6 + 16 * images.length);
  head.writeUInt16LE(1, 2); // an icon
  head.writeUInt16LE(images.length, 4);
  let offset = head.length;
  images.forEach(({ size, data }, i) => {
    const at = 6 + 16 * i;
    head.writeUInt8(size, at);
    head.writeUInt8(size, at + 1);
    head.writeUInt16LE(1, at + 4); // colour planes
    head.writeUInt16LE(32, at + 6); // bits per pixel
    head.writeUInt32LE(data.length, at + 8);
    head.writeUInt32LE(offset, at + 12);
    offset += data.length;
  });
  return Buffer.concat([head, ...images.map(({ data }) => data)]);
}

try {
  writeFileSync(file('apple-touch-icon.png'), png(touch, 180));
  writeFileSync(file('favicon.ico'), ico([32, 48].map((size) => ({ size, data: png(key, size) }))));
  console.log('Wrote apple-touch-icon.png and favicon.ico in public/.');
} finally {
  rmSync(dir, { recursive: true, force: true });
}

// Prints /resume to resume.pdf at the end of every build, and fails the build when the PDF is not
// exactly one page. An Astro integration, so that every way of building the site includes it.
import { execFile } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { findChrome } from './chrome.mjs';

const TYPES = {
  '.css': 'text/css',
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.svg': 'image/svg+xml',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
};
/** The fonts the page uses. Without them the text would be set in another font and size. */
const FONTS = ['HankenGrotesk', 'SpaceGrotesk'];

/** What is wrong with a printed résumé, or null. */
export function problem(/** @type {Buffer} */ pdf) {
  const text = pdf.toString('latin1');
  const pages = text.match(/\/Type\s*\/Page\b/g)?.length ?? 0;
  if (pages === 0) return 'Chrome printed no page.';
  if (pages > 1)
    return `The résumé takes ${pages} pages and must fit on one. Shorten src/content/resume/resume.yaml.`;
  const missing = FONTS.filter((font) => !text.includes(font));
  return missing.length ? `The résumé was printed without ${missing.join(' and ')}.` : null;
}

/** Prints dir/resume.html to dir/resume.pdf. */
async function print(/** @type {string} */ dir) {
  // The page's styles and fonts have absolute addresses, so serve the folder instead of opening
  // the file.
  const server = createServer((request, response) => {
    const path = normalize(new URL(request.url ?? '/', 'http://localhost').pathname);
    readFile(join(dir, path)).then(
      (body) => {
        const type = TYPES[/** @type {keyof typeof TYPES} */ (extname(path))];
        response.writeHead(200, { 'content-type': type ?? 'application/octet-stream' }).end(body);
      },
      () => response.writeHead(404).end(),
    );
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve(undefined)));
  const address = server.address();
  const port = typeof address === 'object' ? address?.port : undefined;
  const profile = await mkdtemp(join(tmpdir(), 'resume-chrome-'));
  const out = join(dir, 'resume.pdf');
  try {
    await promisify(execFile)(
      findChrome(),
      [
        '--headless',
        '--disable-gpu',
        '--no-first-run',
        `--user-data-dir=${profile}`,
        '--no-pdf-header-footer',
        '--virtual-time-budget=5000',
        `--print-to-pdf=${out}`,
        `http://127.0.0.1:${port}/resume.html`,
      ],
      { timeout: 60_000 },
    );
  } finally {
    server.closeAllConnections();
    server.close();
    await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  }
  const wrong = problem(await readFile(out));
  if (wrong) throw new Error(wrong);
}

/** @returns {import('astro').AstroIntegration} */
export function resumePdf() {
  return {
    name: 'resume-pdf',
    hooks: {
      'astro:build:done': async ({ dir, logger }) => {
        const folder = fileURLToPath(dir);
        // A résumé that is still a draft has no page on the live site.
        if (!existsSync(join(folder, 'resume.html'))) return;
        await print(folder);
        logger.info('resume.pdf: one page');
      },
    },
  };
}

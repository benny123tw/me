import assert from 'node:assert/strict';
import { existsSync, lstatSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

export function prepareAssets(directory: string): void {
  let files = 0;
  function visit(path: string): void {
    const stat = lstatSync(path);
    assert.ok(!stat.isSymbolicLink(), 'Symlinks are forbidden in preview artifacts.');
    if (stat.isDirectory()) {
      for (const name of readdirSync(path)) visit(join(path, name));
      return;
    }
    assert.ok(
      stat.isFile() && stat.size <= 25 * 1024 * 1024,
      'Invalid or oversized preview asset.',
    );
    assert.ok(++files <= 20_000, 'Preview exceeds Workers Free asset count.');
    if (path.endsWith('.html')) {
      const html = readFileSync(path, 'utf8').replace(
        /<meta\b[^>]*\bname\s*=\s*["']robots["'][^>]*>/gi,
        '',
      );
      writeFileSync(
        path,
        html.replace(
          /<head\b[^>]*>/i,
          '$&<meta name="robots" content="noindex,nofollow,noarchive">',
        ),
      );
    }
  }
  visit(directory);
  assert.ok(existsSync(join(directory, 'index.html')), 'Preview artifact has no homepage.');
  // PR routing files must not override the trusted preview indexing policy.
  for (const name of ['_headers', '_redirects', '_routes.json', '_worker.js', '.assetsignore'])
    rmSync(join(directory, name), { force: true, recursive: true });
}

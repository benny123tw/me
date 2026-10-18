import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { createStaticEdgeHandler } from 'void/edge';
import { prepareAssets } from './preview-assets.mjs';

await test('artifact preparation adds noindex without executing PR files and strips routing overrides', (t) => {
  const directory = mkdtempSync(join(tmpdir(), 'preview-assets-'));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  writeFileSync(
    join(directory, 'index.html'),
    '<html><head><meta name="robots" content="index"></head><body>Preview</body></html>',
  );
  writeFileSync(join(directory, '_headers'), '/*\n X-Robots-Tag: index');
  writeFileSync(
    join(directory, 'client.js'),
    'throw new Error("Must never execute this artifact")',
  );
  prepareAssets(directory);
  const html = readFileSync(join(directory, 'index.html'), 'utf8');
  assert.ok(html.includes('noindex,nofollow,noarchive'));
  assert.ok(!html.includes('content="index"'));
  assert.equal(existsSync(join(directory, '_headers')), false);
  assert.ok(readFileSync(join(directory, 'client.js'), 'utf8').includes('Must never execute'));
});

await test('artifact preparation rejects links outside the downloaded tree and missing homepages', (t) => {
  const directory = mkdtempSync(join(tmpdir(), 'preview-assets-'));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  assert.throws(() => prepareAssets(directory), /no homepage/);
  symlinkSync(join(directory, '..'), join(directory, 'escape'), 'dir');
  assert.throws(() => prepareAssets(directory), /Symlinks/);
});

await test('Void applies the preview noindex header to successful assets and missing pages', async () => {
  const handler = createStaticEdgeHandler({
    headerRules: [{ pattern: '/*', headers: [['X-Robots-Tag', 'noindex, nofollow, noarchive']] }],
  });
  for (const status of [200, 404]) {
    const response = await handler.fetch(new Request('https://preview.example/test'), {
      ASSETS: {
        fetch: async () => new Response('asset', { status, headers: { 'X-Robots-Tag': 'index' } }),
      },
    });
    assert.equal(response.status, status);
    assert.equal(response.headers.get('x-robots-tag'), 'noindex, nofollow, noarchive');
  }
});

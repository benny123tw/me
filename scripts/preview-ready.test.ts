import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import test, { type TestContext } from 'node:test';
import { fetchWhenReady } from './preview-ready.ts';

/** A site that answers with each status in turn, then keeps giving the last one. */
async function site(t: TestContext, ...statuses: number[]) {
  let requests = 0;
  const server = createServer((_, response) => {
    const status = statuses[Math.min(requests++, statuses.length - 1)];
    response.writeHead(status, { 'x-robots-tag': 'noindex' }).end();
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(() => server.close());
  const { port } = server.address() as AddressInfo;
  return { url: `http://127.0.0.1:${port}/`, requests: () => requests };
}

await test('a preview that answers at once is fetched once', async (t) => {
  const { url, requests } = await site(t, 200);
  assert.equal((await fetchWhenReady(url, 3, 0)).status, 200);
  assert.equal(requests(), 1);
});

await test('a new address that is not found yet is tried again, and its headers are kept', async (t) => {
  const { url, requests } = await site(t, 404, 404, 200);
  const response = await fetchWhenReady(url, 5, 0);
  assert.equal(response.headers.get('x-robots-tag'), 'noindex');
  assert.equal(requests(), 3);
});

await test('a preview that never works still fails, with the reason', async (t) => {
  const { url, requests } = await site(t, 404);
  await assert.rejects(fetchWhenReady(url, 3, 0), /after 3 tries: HTTP 404/);
  assert.equal(requests(), 3);
  await assert.rejects(fetchWhenReady('http://127.0.0.1:1/', 2, 0), /after 2 tries/);
});

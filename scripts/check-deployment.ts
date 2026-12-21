import assert from 'node:assert/strict';

const base = new URL(process.argv[2]);
assert.ok(['http:', 'https:'].includes(base.protocol), 'Provide an HTTP(S) site URL.');

for (const [path, status, contentType, marker] of [
  ['/', 200, 'text/html', '<html'],
  ['/favicon.svg', 200, 'image/svg+xml', '<svg'],
  ['/curl/index.txt', 200, 'text/plain', 'Benny Yen'],
  ['/__deployment_check_missing_page__', 404, 'text/html', 'Page not found'],
] as const) {
  const url = new URL(path, base);
  const response = await fetch(url, {
    headers: { accept: contentType },
    signal: AbortSignal.timeout(15_000),
  });
  assert.equal(response.status, status, `${url.pathname}: unexpected status`);
  assert.ok(
    response.headers.get('content-type')?.includes(contentType),
    `${url.pathname}: unexpected content type`,
  );
  assert.ok((await response.text()).includes(marker), `${url.pathname}: unexpected body`);
  console.log(`${response.status} ${url.pathname}`);
}

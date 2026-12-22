// Checks that deployed sites answer: node scripts/check-deployment.ts <address> [<address> …]

import assert from 'node:assert/strict';

interface Check {
  path: string;
  type: string;
  /** Something that only the right answer has. */
  text: RegExp;
  status?: number;
  agent?: string;
}

const checks: Check[] = [
  { path: '/', type: 'text/html', text: /id="prompt"/ },
  { path: '/profile', type: 'text/html', text: /id="loadout"/ },
  { path: '/favicon.svg', type: 'image/svg+xml', text: /<svg/ },
  { path: '/curl/index.txt', type: 'text/plain', text: /Benny Yen/ },
  { path: '/no-such-page', type: 'text/html', text: /Page not found/, status: 404 },
];
const curl = { type: 'text/plain', agent: 'curl/8.0' };
/** What curl gets depends on two rewrite rules and a route in the Cloudflare dashboard, which only
 *  bennyyen.com has (docs/deployment.md). There is one check for each. */
const curlChecks: Check[] = [
  { path: '/', text: /Benny Yen/, ...curl },
  { path: '/work', text: /What I have built/, ...curl },
  // The cursor moves up before each frame but the first.
  // oxlint-disable-next-line no-control-regex
  { path: '/rain', text: /\x1b\[\d+A/, ...curl },
];

async function run(site: URL, { path, type, text, status = 200, agent = 'check' }: Check) {
  const name = `${new URL(path, site).href} for ${agent}`;
  const response = await fetch(new URL(path, site), {
    headers: { 'user-agent': agent },
    redirect: 'manual',
    // The rain takes ten seconds.
    signal: AbortSignal.timeout(30_000),
  });
  assert.equal(response.status, status, `${name}: unexpected status`);
  assert.ok(response.headers.get('content-type')?.startsWith(type), `${name}: unexpected type`);
  assert.match(await response.text(), text, `${name}: unexpected text`);
  console.log(`${response.status} ${name}`);
}

const sites = process.argv.slice(2).map((address) => new URL(address));
assert.ok(sites.length, 'Provide the address of a site.');
await Promise.all(
  sites.flatMap((site) => {
    const hasCurl = /^(www\.)?bennyyen\.com$/.test(site.hostname);
    return [...checks, ...(hasCurl ? curlChecks : [])].map((check) => run(site, check));
  }),
);

// Uploads worker/rain.ts. Its route, bennyyen.com/rain, is set in the Cloudflare dashboard and stays
// as it is (docs/deployment.md), so this token needs no access to the domain's settings.

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import config from '../void.config.ts';

const NAME = 'benny-personal-website-rain';
const token = process.env.CLOUDFLARE_API_TOKEN;
assert.ok(token, 'Cloudflare token is missing.');

const code = stripTypeScriptTypes(
  readFileSync(new URL('../worker/rain.ts', import.meta.url), 'utf8'),
);
const form = new FormData();
form.append(
  'metadata',
  JSON.stringify({ main_module: 'rain.js', compatibility_date: '2026-10-18' }),
);
form.append('rain.js', new Blob([code], { type: 'application/javascript+module' }), 'rain.js');

const response = await fetch(
  `https://api.cloudflare.com/client/v4/accounts/${config.cloudflare?.account_id}/workers/scripts/${NAME}`,
  {
    method: 'PUT',
    headers: { authorization: `Bearer ${token}` },
    body: form,
    signal: AbortSignal.timeout(30_000),
  },
);
const body = (await response.json()) as { success: boolean; errors?: { code: number }[] };
if (!(response.ok && body.success))
  throw new Error(
    `Uploading ${NAME} failed: HTTP ${response.status}; Cloudflare codes ${body.errors?.map((error) => error.code).join(',') ?? 'unknown'}.`,
  );
console.log(`Uploaded ${NAME}.`);

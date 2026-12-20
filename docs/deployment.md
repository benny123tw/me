# Deployment

After CI passes for a push to `main`, the **Deploy production** workflow deploys that exact commit with Void. It skips superseded commits and never cancels a deployment in progress. It can also be run by hand from the Actions tab on `main`, which repeats the checks first.

Astro builds `dist/`, and Void uploads it to Cloudflare Workers as static assets. `void.config.ts` selects static mode with no backend bindings or ISR; a Cloudflare adapter is only needed if the site gains server features. Unknown URLs get Astro's `404.html` with status 404.

## Domains

- <https://bennyyen.com>: production. Canonical URLs point here.
- <https://www.bennyyen.com>: the same pages.
- <https://benny-personal-website.benny123tw.workers.dev>: fallback.

The workflow checks all three after each deployment.

Both custom domains are managed in the Cloudflare dashboard under **Workers & Pages → benny-personal-website → Domains**, as Production entries for `bennyyen.com` (root and `www`). Cloudflare handles DNS and certificates. Keep `routes` out of `void.config.ts` so deployments leave the dashboard settings alone and need no zone write access.

## Cloudflare token

The workflows use one repository Actions secret, `CLOUDFLARE_API_TOKEN`. The account ID and Workers subdomain are pinned in the workflows, and the Worker name and account ID in `void.config.ts`. No `VOID_TOKEN` is needed.

Scope the token to this account. It must be able to deploy the production Worker and to list, create and delete Workers for the PR previews. Creating a Worker needs the Workers Admin role under Cloudflare's [granular Workers roles](https://developers.cloudflare.com/workers/authorization/workers/).

Only the production deploy and the preview jobs that run from `main` receive the token; PR builds never do. Never put token values in source, command arguments, issues or pull requests.

## Deploy from your machine

```sh
pnpm install --frozen-lockfile
pnpm check
pnpm exec void cloudflare login
pnpm deploy
pnpm check:deployment https://bennyyen.com
```

`pnpm deploy` builds before uploading. `check:deployment` verifies the homepage, the favicon, a missing page and TLS; it also works against `pnpm preview` at `http://localhost:4321`. Void's local state (`.void/`, `.void-wrangler.jsonc`) is ignored by git.

## Rollback

For a lasting fix, revert the change through a PR; the new `main` commit deploys itself. For an immediate rollback, pick an earlier version in the Cloudflare dashboard's deployment history, or locally:

```sh
pnpm exec void project status --platform cloudflare
pnpm exec void project rollback --platform cloudflare
```

Run the smoke check afterwards. The next deployment from `main` replaces a manual rollback, so fix the source too.

## Costs and limits

Everything runs on Workers Free. Static assets are free, but Void routes requests through a small Worker, so those invocations count toward the daily request quota. Check [Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/) and [limits](https://developers.cloudflare.com/workers/platform/limits/) before adding runtime features or large assets.

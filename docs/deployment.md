# Deployment

After CI passes for a push to `main`, the **Deploy production** workflow deploys that exact commit with Void. It skips superseded commits and never cancels a deployment in progress. It can also be run by hand from the Actions tab on `main`. Either way it checks formatting, lint and types again before it builds, but leaves the tests to CI.

Astro builds `dist/`, and Void uploads it to Cloudflare Workers as static assets. `void.config.ts` selects static mode with no backend bindings or ISR; a Cloudflare adapter is only needed if the site gains server features. Unknown URLs get Astro's `404.html` with status 404.

## Domains

- <https://bennyyen.com>: production. Canonical URLs point here.
- <https://www.bennyyen.com>: the same pages.
- <https://benny-personal-website.benny123tw.workers.dev>: fallback.

The workflow checks all three after each deployment.

Both custom domains are managed in the Cloudflare dashboard under **Workers & Pages → benny-personal-website → Domains**, as Production entries for `bennyyen.com` (root and `www`). Cloudflare handles DNS and certificates. Keep `routes` out of `void.config.ts` so deployments leave the dashboard settings alone and need no zone write access.

## HTTP to HTTPS

A redirect rule of the `bennyyen.com` zone in the Cloudflare dashboard (**Rules → Redirect Rules**, named `http to https`) sends browsers from `http://` to the same address on `https://` with a 301. Like the curl settings below, it is not in the repository.

- When: `not ssl and http.host in {"bennyyen.com" "www.bennyyen.com"} and not starts_with(http.user_agent, "curl/")`
- Redirect to: `concat("https://", http.host, http.request.uri.path)`, keeping the query string

Leave **Always Use HTTPS** off. `curl bennyyen.com` asks over HTTP and does not follow redirects, so it would get a redirect instead of the text below.

## curl

`curl bennyyen.com` gets text instead of a page, and so do `/fish`, `/work` and `/rain`. The build writes the texts to `/curl/*.txt` (`src/lib/curl.ts`), which any preview serves too: `curl <preview>/curl/index.txt`. Two settings of the `bennyyen.com` zone in the Cloudflare dashboard send curl there. They are not in the repository because changing them needs more access than the deploy token has. Browsers never match the first, and every page and asset is still served without running a Worker.

1. **Rules → URL rewrite rules.** Two rules, each rewriting the path to a static value or expression:

   | Name             | When                                                                                   | Rewrite the path to                              |
   | ---------------- | -------------------------------------------------------------------------------------- | ------------------------------------------------ |
   | `curl home`      | `starts_with(http.user_agent, "curl/") and http.request.uri.path eq "/"`               | `/curl/index.txt`                                |
   | `curl fish work` | `starts_with(http.user_agent, "curl/") and http.request.uri.path in {"/fish" "/work"}` | `concat("/curl", http.request.uri.path, ".txt")` |

2. **Workers routes.** `bennyyen.com/rain` and `www.bennyyen.com/rain` run `benny-personal-website-rain` (`worker/rain.ts`), which sends `/curl/rain.txt` a frame at a time. It passes browsers on to the site's own `/rain`. Set both routes to fail open. The production workflow uploads the Worker with `pnpm deploy:rain`, which leaves the routes as they are.

In a browser, `/fish`, `/work` and `/rain` redirect to the same thing on a page (`redirects` in `astro.config.ts`). To fetch the homepage's HTML with curl, pass another user agent: `curl -A x https://bennyyen.com`.

## Cloudflare token

The workflows use one repository Actions secret, `CLOUDFLARE_API_TOKEN`. The Worker's name and the account ID are in `void.config.ts`. `deploy.yml` also has the account ID and the `workers.dev` subdomain. No `VOID_TOKEN` is needed.

Scope the token to this account and give it **Workers Scripts: Edit**. That covers production, its previews and the `/rain` Worker.

Only the production deploy and the preview jobs that run from `main` receive the token; PR builds never do. Never put token values in source, command arguments, issues or pull requests.

## Deploy from your machine

```sh
pnpm install --frozen-lockfile
pnpm check
pnpm exec void cloudflare login
pnpm run deploy
pnpm check:deployment https://bennyyen.com
```

`pnpm run deploy` builds before uploading. It needs the `run`, because `pnpm deploy` is a command of pnpm itself. `check:deployment` opens the homepage, `/profile`, the favicon, curl's text and a missing page. On `bennyyen.com` it also asks for `/`, `/work` and `/rain` the way curl does, which tests the dashboard settings above. It works against `pnpm preview` at `http://localhost:4321` too. Void's local state (`.void/`, `.void-wrangler.jsonc`) is ignored by git.

## Rollback

For a lasting fix, revert the change through a PR; the new `main` commit deploys itself. For an immediate rollback, pick an earlier version in the Cloudflare dashboard's deployment history, or locally:

```sh
pnpm exec void project status --platform cloudflare
pnpm exec void project rollback --platform cloudflare
```

Run the smoke check afterwards. The next deployment from `main` replaces a manual rollback, so fix the source too.

## Costs and limits

Everything runs on Workers Free. Pages and files are static assets, which are free. `/rain` runs a Worker, so those requests count toward the daily request quota. Check [Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/) and [limits](https://developers.cloudflare.com/workers/platform/limits/) before adding runtime features or large assets.

# Personal website

Astro with Vue 3, strict TypeScript, and the Vite+ toolchain. Pages are generated as static HTML by default.

The homepage (`/`) is a terminal. Visitors type or click shell commands (`whoami`, `ls`, `cat`, `git log`, `help`), and `vim .` opens a read-only, keyboard-driven vim view of the content; `:q` returns to the shell. Each file has a shareable link, such as `/#oauth-sdks`. The 404 page uses the same terminal style.

## Development

Use Node.js 24.21.0 or newer in the 24.x release line (`.node-version`) and pnpm 10.8.1 (`packageManager` in `package.json`). Void requires this Node.js minimum. Install pnpm with `npm install --global pnpm@10.8.1` if it is not already available. Vite+ is installed locally with the project dependencies; a global installation is optional.

```sh
pnpm install
pnpm dev
```

```sh
pnpm check
pnpm build
pnpm preview
```

`pnpm check` first runs `astro sync` to generate the content collection types (the type-aware lint in `src/lib/terminal.ts` needs them on a fresh checkout), then runs Vite+ formatting, linting, and TypeScript checks, followed by `astro check` and `vue-tsc --noEmit` for framework-specific checking. These framework checks remain necessary for Astro and Vue files.

If you have the [global Vite+ CLI](https://viteplus.dev/guide/) installed, the equivalent workflow is:

```sh
vp install
vp run dev
vp run check
vp run build
vp run preview
```

Use `vp run dev`, `vp run build`, and `vp run preview` to invoke the Astro scripts. The built-in `vp dev`, `vp build`, and `vp preview` commands invoke Vite directly. Likewise, `vp run check` includes the framework checks; `vp check` alone only runs the Vite+ checks.

Pages live in `src/pages/`. Use `.astro` components for layouts and static content. Add `.vue` components for interactive features and render them from an Astro page with a directive such as `client:visible` or `client:load`. Vue components without a client directive render HTML without shipping Vue to the browser.

Work and career entries are Markdown files, one per entry:

- `src/content/work/*.md`: one `work/<entry id>.md` file each in the terminal, listed under Work in its `README.md`. Frontmatter holds `order`, `title`, `role`, `stack`, `summary`, and optional `featured`, `stat`, and `lesson`; the body holds the details (a bullet list for regular entries, prose and a numbered list of steps for the featured one).
- `src/content/path/*.md`: the Path section of the terminal's `about.md` and the `git log` output, with `order` and `stage` in frontmatter and the paragraph as the body.

The schema lives in `src/content.config.ts`, so a missing or misspelled field fails `pnpm check` and `pnpm build`.

Profile details (email, GitHub, the introduction, outside-work items, the talk link) live in `src/data/profile.ts`. `src/lib/terminal.ts` turns the collections and that file into the terminal's files at build time (`README.md`, `about.md`, `contact.md`, and `work/<entry id>.md`), and `src/scripts/terminal.ts` runs the shell and vim in the browser. Without JavaScript, the homepage shows a static summary of the work, the path, and contact details. The site uses JetBrains Mono and Space Grotesk, self-hosted through Fontsource.

The production `site` URL in `astro.config.ts` is <https://bennyyen.com>, so canonical and Open Graph URLs use the custom domain. PR builds override it with their preview address through `SITE_URL`.

## Toolchain configuration

Vite+ provides Vite, Oxlint, Oxfmt, and Vitest through one versioned toolchain. Configure linting and formatting in `vite.config.ts`; Astro integrations and site settings remain in `astro.config.ts`. The pnpm catalog and Vite override in `pnpm-workspace.yaml` keep Astro and Vite+ on the same Vite implementation. Update the catalog's Vite+ version and matching Vite core alias together when upgrading.

```sh
pnpm lint:fix
pnpm format
```

Run `pnpm lint` or `pnpm format:check` for individual checks, or `pnpm exec vp toolchain` to inspect bundled tool versions. `pnpm test:previews` runs the preview safety and artifact tests with Node’s built-in test runner. Vitest is also available through `pnpm exec vp test` when application tests are added.

Oxlint checks JavaScript and TypeScript, including script sections in Astro and Vue files, and fails on warnings. It does not currently lint Astro or Vue templates; `pnpm check` continues to check Astro and Vue types. Oxfmt formats supported source and configuration files, including `.astro` and `.vue`. Astro formatting is enabled with `astro: true` and the `@astrojs/compiler-rs` development dependency. Generated files are excluded through `.gitignore`, and the generated pnpm lockfile is excluded from formatting.

## GitHub workflow

Create a branch from `main`, make your changes, and open a pull request. CI uses the SHA-pinned official Vite+ setup action to configure the toolchain, Node.js, and pnpm. It installs the committed lockfile with `vp install --frozen-lockfile`, runs `vp run check`, and builds the Astro site with `vp run build` on every pull request and push to `main`. It can also be run manually from the Actions tab.

Use Conventional Commits with an explicit scope for commits and pull request titles:

```text
feat(site): add project page
fix(site): correct navigation links
ci(github): update build workflow
build(deps): update Astro
```

Squash merge finished pull requests into `main`. GitHub deletes merged branches automatically. Dependabot opens weekly updates for npm packages and GitHub Actions; action releases are pinned to full commit hashes.

Pull requests validate the project and upload a static preview build. After CI passes for a push to this repository’s `main`, the separate production workflow deploys that exact commit with Void. It skips superseded commits and serializes deployments without cancelling an active deployment. Manual deployment is available from the Actions tab on `main` and repeats the checks before publishing.

## Deployment

The production address is <https://bennyyen.com>. <https://www.bennyyen.com> serves the same pages with canonical URLs pointing to the root domain. <https://benny-personal-website.benny123tw.workers.dev> stays available as a fallback. The production workflow checks all three addresses after each deployment.

Manage the two [Custom Domains](https://developers.cloudflare.com/workers/configuration/routing/custom-domains/) in the Cloudflare dashboard under **Workers & Pages → benny-personal-website → Domains → Add Domain**. Select `bennyyen.com` and **Production** for both entries. Leave the subdomain blank for the root and enter `www` for the second entry. Cloudflare manages DNS and certificates. Omit `routes` from `void.config.ts` so deployments preserve the dashboard settings and need no zone write access.

Astro generates `dist/`; Void deploys these files to Cloudflare Workers with Workers Assets. `void.config.ts` explicitly selects static mode and disables backend bindings and ISR. Astro and Vue continue to own application development. A Cloudflare adapter or Void Vite plugin is only needed if we later introduce server features. Unknown URLs serve Astro’s generated `404.html` with HTTP 404 instead of falling back to the homepage. The favicon provides a static asset for deployment verification.

### GitHub authentication

Add `CLOUDFLARE_API_TOKEN` as a repository Actions secret. The account ID and Workers subdomain are nonsecret, pinned in the deployment workflow; the Worker name and account ID are pinned in `void.config.ts`. No `VOID_TOKEN` is required for this direct Cloudflare target. The Cloudflare MCP login is separate from GitHub Actions authentication.

Scope the token to the selected Cloudflare account with Workers deployment permissions. [Void documents Workers Scripts: Edit](https://void.cloud/integrations/cloudflare#deploying-from-ci). Under Cloudflare’s [granular Workers roles](https://developers.cloudflare.com/workers/authorization/workers/), creating a Worker requires Workers product Admin. Subsequent deployments can use Editor scoped to the existing Worker. The preview workflow also creates and deletes separate Workers. Never put token values in source, command arguments, issues, or pull requests.

The deploy step is the only step receiving the Cloudflare token. PR builds do not receive it. Token presence can be checked without reading its value; its validity and permissions are confirmed by the first production workflow run.

### Local deployment and verification

For an intentional local production deployment, authenticate through Void and run the same project checks first:

```sh
pnpm install --frozen-lockfile
pnpm check
pnpm exec void cloudflare login
pnpm deploy
pnpm check:deployment https://bennyyen.com
```

With global Vite+, use `vp run deploy` and `vp run check:deployment <url>`. The local `deploy` script builds with Astro before uploading. CI builds and checks first, then uses `void deploy --platform cloudflare --dir dist` to upload that output. The smoke check verifies homepage HTML, the favicon, and a missing page. An HTTPS URL also verifies TLS through the normal certificate validation performed by Node.js. It can run against `pnpm preview` at `http://localhost:4321` before deployment.

Void generates local state under `.void/` and `.void-wrangler.jsonc`; both are ignored. Keep `void.lock.json` tracked when generated. The production workflow saves this file as a `void-lock-<run-id>` artifact for 14 days, including after a failed deployment if it exists. After the first successful deployment, download and review that artifact, commit its lockfile, and synchronize it before deploying from other machines. No resource IDs or migration history should be invented in advance.

### Rollback

For a persistent fix, revert the problematic change through a PR; the resulting `main` commit automatically deploys. For an immediate rollback, use the Cloudflare dashboard’s Worker deployment history, or authenticate locally and inspect/select a retained version:

```sh
pnpm exec void project status --platform cloudflare
pnpm exec void project rollback --platform cloudflare
```

Run the deployment smoke check afterwards. A later successful `main` deployment will replace a manual rollback, so also revert or correct the source change. There are no database migrations in this project.

### Costs and limits

This setup does not upgrade the account or enable paid resources. It can use Workers Free within its quotas. Cloudflare currently documents 100,000 Worker requests per day, 10 ms CPU per invocation, up to 20,000 static files per version, and 25 MiB per file on Free. Static assets served without a Worker invocation are free and unlimited; Void’s static deployment uses a small routing Worker, so account for its invocations rather than assuming every request is exempt. See [Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/) and [limits](https://developers.cloudflare.com/workers/platform/limits/) before adding runtime features or large assets.

## Pull request previews

Opening a PR from a branch in this repository builds a preview without changing production. After CI succeeds, **PR previews** creates a separate Worker named `benny-personal-website-pr-<number>`. For example, PR 12 uses `https://benny-personal-website-pr-12.benny123tw.workers.dev`. A bot comment links to the preview and its commit. Push another commit to the PR and the same URL updates after its next successful CI build. A failed build leaves the last successful preview available; its comment still identifies the older commit.

Closing or merging the PR removes its Worker and updates that same bot comment, within a day at the latest: a sweep after each successful CI run on `main`, and once a day, deletes the preview Worker of every closed PR. Merging a PR starts that CI run, so merged PRs are usually cleaned up within minutes. Reopening the PR triggers CI and recreates its preview. Production deploys only from `main`; a PR preview never targets the production Worker. Same-repository Dependabot PRs use this artifact flow too. Fork PRs are validated but do not deploy previews.

Preview deployment is skipped when every changed path is a root `README*.md` or a Markdown/text file under `docs/`. Any application content, `public/` asset, dependency, configuration, workflow, or mixed change counts as a preview change. Renames consider both paths. If a previously previewed PR becomes documentation-only, its old preview is removed. CI itself still validates documentation-only PRs.

### How the two stages work

1. **Build without credentials.** The ordinary PR CI checks the code, runs the preview guard tests, and builds Astro with that PR’s preview URL as `SITE_URL`. It uploads only `dist/`, retained for seven days. No Cloudflare token is available while PR code, plugins, or install scripts run.
2. **Deploy from trusted main.** After successful CI, a separate [`workflow_run`](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#workflow_run) workflow checks out automation and locked dependencies from `main`. It validates the PR and build through GitHub’s API and downloads only that run’s static artifact into a separate directory. Void receives a generated preview configuration and `--dir` output; it never executes PR source or configuration with the Cloudflare token.

The deployment controller rechecks that the PR is open and that the successful build matches its current head before publishing, then checks again afterwards. Jobs serialize by PR number and do not cancel an active deployment. If a PR closes mid-deployment, the controller removes its preview. Cleanup runs only trusted default-branch automation: the sweep lists this account's Workers, keeps only the exact generated preview names, and deletes those whose PR is closed. It does not use `pull_request_target`, which GitHub restricts for public repositories by default. Deletion accepts only the exact generated preview name for a positive numeric PR number, and an already-missing Worker counts as a successful cleanup.

Previews send `X-Robots-Tag: noindex, nofollow, noarchive` and generated HTML gets a matching robots meta tag. Preview artifact routing/control files (`_headers`, `_redirects`, `_routes.json`, `_worker.js`, `.assetsignore`) are stripped so they cannot replace this policy; keep that difference in mind when testing redirects. Symlinks and assets exceeding the Workers Free file limits are rejected.

**Preview URLs are public.** Excluding a page from indexing does not restrict access. Publish only content suitable for anyone with the URL. Each open preview consumes a Worker and shares the account’s Workers quotas. The existing `CLOUDFLARE_API_TOKEN` must allow listing, creating, and deleting the account's Workers, not only editing the production Worker; no extra secret is introduced.

### Retry a preview or cleanup

From **Actions → PR previews → Run workflow**, select `main`, enter the PR number, and choose:

- **refresh:** deploy the latest successful CI artifact matching an open PR’s current head. If no matching build exists or its seven-day artifact expired, rerun that PR’s CI first. For a closed PR, refresh performs cleanup.
- **cleanup:** retry deletion for a closed or merged PR. An open PR is refused, so it cannot delete a preview after the PR was reopened.
- **sweep:** no PR number needed. Delete the previews of all closed PRs now instead of waiting for the next sweep.

Refresh and cleanup update one existing bot comment instead of adding a new comment on every push. A permissions failure appears in the workflow run; correct the account token permissions and rerun the failed operation. Neither retry action accepts a Worker name or production target.

The preview workflow must first be merged into `main`, because GitHub only activates this `workflow_run` handler from the default branch. The PR introducing preview infrastructure cannot deploy its own preview before that bootstrap merge. Test the full open → update → close/reopen lifecycle with a temporary PR after merging.

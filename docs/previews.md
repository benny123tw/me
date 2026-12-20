# PR previews

Every pull request from a branch in this repository gets its own preview after CI succeeds: a separate Worker named `benny-personal-website-pr-<number>`, so PR 12 lives at `https://benny-personal-website-pr-12.benny123tw.workers.dev`. A bot comment links to it and names the commit. New pushes update the same URL after their CI passes; a failed build leaves the last good preview in place.

Pull requests from forks are checked but get no preview. Dependabot pull requests get one like any other. Production never deploys from a pull request.

**Preview URLs are public.** They are excluded from search engines, not protected, so publish only what anyone with the link may see.

## Documentation-only changes

A pull request that only changes root `README*.md` files or Markdown and text files under `docs/` gets no preview. Any other change, including renames out of those paths, counts. If a previewed pull request becomes documentation-only, its preview is removed. CI still runs.

## Cleanup

Closing or merging a pull request removes its Worker and updates the bot comment. A sweep runs after each successful CI run on `main` and once a day, and deletes the preview of every closed pull request, so merged ones usually disappear within minutes and the rest within a day. Reopening a pull request runs CI and brings its preview back.

## How it stays safe

1. **Build without credentials.** PR CI checks and builds the site with the preview URL as `SITE_URL` and uploads only `dist/`, kept for seven days. No Cloudflare token exists while pull request code or install scripts run.
2. **Deploy from `main`.** A separate [`workflow_run`](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#workflow_run) workflow runs automation and dependencies from `main`, checks the pull request and build through GitHub's API, and downloads only that run's artifact. Void gets a generated config and the static files; it never runs pull request code with the token.

The controller confirms the pull request is open and the build matches its current head before and after publishing. Jobs queue per pull request without cancelling one in progress, and a pull request that closes mid-deploy has its preview removed. Deletion only accepts the exact generated name for a positive pull request number, and a Worker that is already gone counts as cleaned up. Cleanup does not use `pull_request_target`, which GitHub blocks by default on public repositories.

Previews send `X-Robots-Tag: noindex, nofollow, noarchive`, and their HTML gets the matching robots meta tag. Routing and control files (`_headers`, `_redirects`, `_routes.json`, `_worker.js`, `.assetsignore`) are stripped from preview builds so they cannot override this, which also means redirects behave differently in previews. Symlinks and files over the Workers Free limits are rejected.

Each open preview is one more Worker on the account's quotas.

## Retry by hand

From **Actions → PR previews → Run workflow**, pick `main` and choose:

- **refresh** (with a PR number): redeploy the latest successful build of an open pull request's current head. If its artifact has expired, rerun that pull request's CI first. On a closed pull request this cleans up instead.
- **cleanup** (with a PR number): retry deleting a closed pull request's preview. Open pull requests are refused.
- **sweep**: delete the previews of all closed pull requests now.

Both refresh and cleanup update the existing bot comment. A permissions failure shows in the run; fix the token's permissions and rerun.

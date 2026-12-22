# PR previews

Every pull request from a branch in this repository gets a preview after CI succeeds. PR 12 is at `https://pr-12-benny-personal-website.benny123tw.workers.dev`, and a comment from the bot links to it and names the commit. A push updates the same address once its CI passes. When CI fails, the last good preview stays.

Pull requests from forks are checked but get no preview. Dependabot's get one like any other.

**Previews are public.** Search engines are told to stay away, but anyone with the address can open one, so publish only what they may see. A preview shows drafts.

## How it works

A preview is a [Cloudflare Preview](https://developers.cloudflare.com/workers/previews/) of the production Worker, made by `void deploy --preview`. It has its own address and files, and leaves production as it is.

1. **CI builds without the token.** It builds the site with the preview's address as `SITE_URL` and keeps `dist/` for seven days. Code from the pull request and its dependencies runs only here.
2. **`previews.yml` uploads from `main`.** It starts after CI and has the Cloudflare token. It runs only code from `main` and takes only the files from the build. It skips a build when the pull request has closed or has newer commits.

Cloudflare sends `X-Robots-Tag: noindex` with every preview. The workflow fails when the header is missing.

## Cleanup

After each merge and once a day, the workflow deletes the previews of all pull requests that closed in the last two days. So a merged one is gone within minutes and any other within a day, also one that was still being uploaded when its pull request closed. Workers Free keeps 100 previews, and Cloudflare then drops the one that was updated the longest ago.

Reopening a pull request runs CI again and brings its preview back.

## Try again by hand

- **A preview failed:** open its run under **Actions → PR previews** and re-run it. If the build is older than seven days, re-run the pull request's CI instead.
- **An old preview is still there:** run **Actions → PR previews → Run workflow** on `main`. For one that closed more than two days ago, delete it yourself: `pnpm exec void project preview delete pr-12 --platform cloudflare`.

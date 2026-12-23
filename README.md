# bennyyen.com

My personal website: <https://bennyyen.com>

The homepage is a terminal. Type or click commands such as `whoami`, `fetch`, `git log` or `man benny`, or run `vim .` to read everything in a read-only, keyboard-driven vim. `:q` takes you back to the shell. Every file has its own link, such as `/#oauth-sdks`, and the page still shows a plain summary without JavaScript.

Readers who would rather skip the terminal can open [`/profile`](https://bennyyen.com/profile) from the header, or run `startx`: the same content as a game-menu style page.

`curl bennyyen.com` works too, and `curl bennyyen.com/rain` plays a short animation.

## Stack

Astro and strict TypeScript, checked and formatted by [Vite+](https://viteplus.dev/). The site is static HTML, deployed with [Void](https://void.cloud/) to Cloudflare Workers.

## Run it

Use Node.js 24.22 or newer in the 24.x line and pnpm 10 (`packageManager` in `package.json`).

```sh
pnpm install
pnpm dev
pnpm check
```

## Content

- `src/content/work/*.md`: one file per project, shown as `work/<id>.md` in the terminal.
- `src/content/notes/*.md`: posts, shown at `/notes/<file name>`, in the RSS feed and as `notes/` in the terminal. To write one, copy `sample-note.md` and remove `draft: true`. Nothing on the live site mentions notes until one is not a draft.
- `src/content/resume/resume.yaml`: the résumé, shown at `/resume` and printed to `/resume.pdf`. See [Résumé](#résumé).
- `src/content/path/*.md`: career stages, shown in `about.md` and `git log`.
- `src/data/profile.ts`: name, role, email, introduction and the outside-work items.
- `src/data/open-source.ts`: the open-source stories on `/profile` and in the terminal's `open-source.md`.

The schema in `src/content.config.ts` makes `pnpm check` and `pnpm build` fail on a missing or misspelled field.

## Résumé

Edit `src/content/resume/resume.yaml`, on GitHub or locally, and open a pull request. Its order is the order on the page. The preview shows both the page and the PDF, and CI fails with the reason when a field is missing or misspelled, a date is wrong, or the PDF does not fit on one page.

While the file says `draft: true`, the résumé shows only in `pnpm dev` and pull request previews, with every `TODO` in yellow. To put it online, replace each `TODO` and delete the `draft` line.

This repository is public, and so is its history. For details that should not be, such as an employer's name, create `src/content/resume/resume.private.yaml` on your machine with only what differs. A job is found by its title:

```yaml
experience:
  - title: Backend Engineer
    company: Example Company
```

`pnpm resume` then writes `Benny-Yen-Resume.pdf` with those details. Git ignores both files, and nothing else reads the private one.

## More

- [Development](docs/development.md): project layout, toolchain, checks and commit style.
- [Deployment](docs/deployment.md): domains, the Cloudflare token, local deploys and rollback.
- [PR previews](docs/previews.md): how each pull request gets its own preview, and how it is cleaned up.

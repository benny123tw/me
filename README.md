# bennyyen.com

My personal website: <https://bennyyen.com>

The homepage is a terminal. Type or click commands such as `whoami`, `fetch`, `git log` or `man benny`, or run `vim .` to read everything in a read-only, keyboard-driven vim. `:q` takes you back to the shell. Every file has its own link, such as `/#oauth-sdks`, and the page still shows a plain summary without JavaScript.

Readers who would rather skip the terminal can open [`/profile`](https://bennyyen.com/profile) from the header, or run `startx`: the same content as a game-menu style page.

## Stack

Astro with Vue 3 and strict TypeScript, checked and formatted by [Vite+](https://viteplus.dev/). The site is static HTML, deployed with [Void](https://void.cloud/) to Cloudflare Workers.

## Run it

Use Node.js 24 (`.node-version`) and pnpm 10 (`packageManager` in `package.json`).

```sh
pnpm install
pnpm dev
pnpm check
```

## Content

- `src/content/work/*.md`: one file per project, shown as `work/<id>.md` in the terminal.
- `src/content/notes/*.md`: posts, shown at `/notes/<file name>`, in the RSS feed and as `notes/` in the terminal. To write one, copy `sample-note.md` and remove `draft: true`. Nothing on the live site mentions notes until one is not a draft.
- `src/content/path/*.md`: career stages, shown in `about.md` and `git log`.
- `src/data/profile.ts`: name, role, email, introduction and the outside-work items.

The schema in `src/content.config.ts` makes `pnpm check` and `pnpm build` fail on a missing or misspelled field.

## More

- [Development](docs/development.md): project layout, toolchain, checks and commit style.
- [Deployment](docs/deployment.md): domains, the Cloudflare token, local deploys and rollback.
- [PR previews](docs/previews.md): how each pull request gets its own preview, and how it is cleaned up.

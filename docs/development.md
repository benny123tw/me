# Development

## Setup

Use Node.js 24.21.0 or newer in the 24.x line (`.node-version`; Void needs this minimum) and pnpm 10.8.1 (`packageManager` in `package.json`). Vite+ is installed with the project dependencies, so a global install is optional.

```sh
pnpm install
pnpm dev
pnpm check
pnpm build
pnpm preview
```

`pnpm check` runs `astro sync` first to generate the content collection types, then Vite+ formatting, linting and TypeScript checks, then `astro check` and `vue-tsc --noEmit`.

With the [global Vite+ CLI](https://viteplus.dev/guide/), use `vp run dev`, `vp run check` and so on. Plain `vp dev`, `vp build` and `vp check` call Vite and the Vite+ checks directly and skip the Astro and Vue steps.

## Layout

- `src/pages/`: pages. `index.astro` is the terminal, `404.astro` uses the same style, and `profile.astro` is the game-menu page that `startx` and the header link open. It renders the same collections, works without JavaScript, and `src/scripts/profile.ts` adds the ability tabs, keys and achievements.
- `src/content/work/*.md` and `src/content/path/*.md`: work entries and career stages. Work frontmatter holds `order`, `title`, `role`, `stack`, `summary`, and optional `stat` and `lesson`. Path frontmatter holds `order` and `stage`, with the paragraph as the body. The schema is in `src/content.config.ts`.
- `src/data/profile.ts`: email, GitHub, the introduction, outside-work items and the talk link.
- `src/lib/terminal.ts`: turns the collections and the profile into the terminal's files (`README.md`, `about.md`, `contact.md`, `work/<id>.md`) and views (`fetch`, `neofetch`, `git log`, `man`) at build time.
- `src/scripts/terminal.ts`: the shell and vim in the browser. `src/scripts/desk.ts`: the living dot grid behind the window.
- `src/styles/terminal.css`: styles for the homepage and 404.

Use `.astro` components for static content. A `.vue` component ships JavaScript only when rendered with a client directive such as `client:visible`.

The social preview image `public/og.png` is rendered from `scripts/og/og.html` by `pnpm og`, which needs a local Chrome (set `CHROME` if it is elsewhere). Run it again after changing the name or role.

Fonts (JetBrains Mono, Space Grotesk) are self-hosted through Fontsource. The production `site` in `astro.config.ts` is <https://bennyyen.com>; PR builds override it with their preview address through `SITE_URL`.

## Toolchain

Vite+ bundles Vite, Oxlint, Oxfmt and Vitest. Lint, format and test settings live in `vite.config.ts`; Astro settings stay in `astro.config.ts`. The pnpm catalog and Vite override in `pnpm-workspace.yaml` keep Astro and Vite+ on the same Vite, so update the Vite+ version and its matching Vite alias together.

```sh
pnpm lint:fix
pnpm format
pnpm test
pnpm test:previews
```

Oxlint fails on warnings and checks script sections in `.astro` and `.vue` files, but not their templates; `pnpm check` still type-checks those. Oxfmt formats `.astro` and `.vue` too (through `@astrojs/compiler-rs`). `pnpm test` runs the Vitest unit tests (`src/**/*.test.ts`), which cover the terminal's pure logic in `src/lib/shell.ts` and the desk's drag wake in `src/lib/wake.ts`. `pnpm test:previews` runs the PR preview tests with Node's test runner. `pnpm exec vp toolchain` shows the bundled tool versions.

## GitHub workflow

Branch from `main` and open a pull request. CI installs from the lockfile, runs `vp run check` and builds the site on every pull request and push to `main`.

Use Conventional Commits with a scope for commits and pull request titles:

```text
feat(site): add project page
fix(site): correct navigation links
ci(github): update build workflow
build(deps): update Astro
```

Squash merge into `main`; GitHub deletes merged branches. Dependabot opens weekly updates for npm packages and GitHub Actions, and actions are pinned to full commit hashes.

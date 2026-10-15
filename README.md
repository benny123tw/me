# Personal website

Astro with Vue 3 and strict TypeScript. Pages are generated as static HTML by default.

This repository currently contains project infrastructure and a placeholder homepage. Website content and design will be added later.

## Development

Use Node.js 24 (`.nvmrc`) and pnpm 10.8.1 (`packageManager` in `package.json`). Install pnpm with `npm install --global pnpm@10.8.1` if it is not already available.

```sh
pnpm install
pnpm dev
```

```sh
pnpm check
pnpm lint
pnpm format:check
pnpm build
pnpm preview
```

Pages live in `src/pages/`. Use `.astro` components for layouts and static content. Add `.vue` components for interactive features and render them from an Astro page with a directive such as `client:visible` or `client:load`. Vue components without a client directive render HTML without shipping Vue to the browser.

The starter intentionally contains only a placeholder homepage. Add your content and design next. Configure the production `site` URL in `astro.config.ts` once the domain is chosen.

## Linting and formatting

The project uses the Oxc toolchain: Oxlint for linting and Oxfmt for formatting. Configure them in `oxlint.config.ts` and `oxfmt.config.ts`.

```sh
pnpm lint:fix
pnpm format
```

Oxlint checks JavaScript and TypeScript, including script sections in Astro and Vue files. It does not currently lint Astro or Vue templates; `pnpm check` continues to check Astro and Vue types. Oxfmt formats supported source and configuration files, including `.astro` and `.vue`. Astro formatting is enabled with `astro: true` and the `@astrojs/compiler-rs` development dependency. Generated files are excluded through `.gitignore`, and the generated pnpm lockfile is excluded from formatting.

## GitHub workflow

Create a branch from `main`, make your changes, and open a pull request. CI installs the committed lockfile, checks Astro and Vue types, runs Oxlint and Oxfmt checks, and builds the site on every pull request and push to `main`. It can also be run manually from the Actions tab.

Use Conventional Commits with an explicit scope for commits and pull request titles:

```text
feat(site): add project page
fix(site): correct navigation links
ci(github): update build workflow
build(deps): update Astro
```

Squash merge finished pull requests into `main`. GitHub deletes merged branches automatically. Dependabot opens weekly updates for npm packages and GitHub Actions; action releases are pinned to full commit hashes.

The workflow only validates the project. Hosting and deployment will be configured when the site is ready.

# Personal website

Astro with Vue 3, strict TypeScript, and the Vite+ toolchain. Pages are generated as static HTML by default.

This repository currently contains project infrastructure and a placeholder homepage. Website content and design will be added later.

## Development

Use Node.js 24.11.0 or newer in the 24.x release line (`.node-version`) and pnpm 10.8.1 (`packageManager` in `package.json`). Install pnpm with `npm install --global pnpm@10.8.1` if it is not already available. Vite+ is installed locally with the project dependencies; a global installation is optional.

```sh
pnpm install
pnpm dev
```

```sh
pnpm check
pnpm build
pnpm preview
```

`pnpm check` runs Vite+ formatting, linting, and TypeScript checks, followed by `astro check` and `vue-tsc --noEmit` for framework-specific checking. These framework checks remain necessary for Astro and Vue files.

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

The starter intentionally contains only a placeholder homepage. Add your content and design next. Configure the production `site` URL in `astro.config.ts` once the domain is chosen.

## Toolchain configuration

Vite+ provides Vite, Oxlint, Oxfmt, and Vitest through one versioned toolchain. Configure linting and formatting in `vite.config.ts`; Astro integrations and site settings remain in `astro.config.ts`. The pnpm catalog and Vite override in `pnpm-workspace.yaml` keep Astro and Vite+ on the same Vite implementation. Update the catalog's Vite+ version and matching Vite core alias together when upgrading.

```sh
pnpm lint:fix
pnpm format
```

Run `pnpm lint` or `pnpm format:check` for individual checks, or `pnpm exec vp toolchain` to inspect bundled tool versions. No test suite is configured yet; Vitest is available through `pnpm exec vp test` when tests are added.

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

The workflow only validates the project. Void deployment on Cloudflare is tracked separately in [issue #4](https://github.com/benny123tw/me/issues/4).

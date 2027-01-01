# Development

## Setup

Use Node.js 26.12.0 or newer in the 26.x line (`.node-version`; Void needs this minimum) and pnpm 10.8.1 (`packageManager` in `package.json`). On an older Node.js, pnpm stops with an error (`engineStrict` in `pnpm-workspace.yaml`). Vite+ is installed with the project dependencies, so a global install is optional.

```sh
pnpm install
pnpm dev
pnpm check
pnpm build
pnpm preview
```

`pnpm check` runs `astro sync` first to generate the content collection types, then Vite+ formatting, linting and TypeScript checks, then `astro check` and `tsc --noEmit`.

With the [global Vite+ CLI](https://viteplus.dev/guide/), use `vp run dev`, `vp run check` and so on. Plain `vp dev`, `vp build` and `vp check` call Vite and the Vite+ checks directly and skip the Astro and `tsc` steps.

## Layout

- `src/pages/`: pages. `index.astro` is the terminal, `404.astro` uses the same style, and `profile.astro` is the game-menu page that `startx` and the header link open. It renders the same collections, works without JavaScript, and `src/scripts/profile.ts` adds the ability tabs, keys and achievements.
- `src/content/work/*.md` and `src/content/path/*.md`: work entries and career stages. Work frontmatter holds `order`, `title`, `role`, `stack`, `summary`, and optional `stat` and `lesson`. Path frontmatter holds `order` and `stage`, with the paragraph as the body. The schema is in `src/content.config.ts`.
- `src/content/notes/*.md`: posts. The file name is the address, so keep it short and in ASCII. Frontmatter holds `title`, `date`, `summary`, and optional `tags` (`life`, `tech`), `lang` (`en` by default, or `zh-Hant`) and `draft`. Drafts show in `pnpm dev` and in pull request previews, which build with `DRAFTS=true`, and never on the live site. The repository is public, so a pushed draft can still be read there. Write each Chinese paragraph on one line: browsers turn a line break inside it into a space.
- `src/pages/notes/`: the list, a page per note and `rss.xml`. They are built only when there is a note to show (`src/lib/content.ts`). The pages use `src/components/PaperLayout.astro` and `src/styles/notes.css`.
- `src/content/resume/resume.yaml` and `src/pages/[resume].astro`: the résumé. Its schema is in `src/lib/resume-data.ts`; dates are `YYYY-MM` for jobs (or `present`) and a year for education. Text is plain, not Markdown, and needs quotes if it contains a colon followed by a space, unless it is a `>-` block. While `draft` is true, the page and every link to it are left out of the live site (`src/lib/resume.ts`).
- `scripts/resume-pdf.ts`: an Astro integration that prints `/resume` to `dist/resume.pdf` after each build that has the page, with the print styles in `src/styles/resume.css`. It fails the build unless the PDF is one page with the site's fonts. It needs a local Chrome (set `CHROME` if it is elsewhere). `pnpm dev` has no PDF; use `pnpm build` and `pnpm preview`.
- `src/dotfiles/`: the parts of my fish setup that the terminal shows in `~/.config`. `pnpm dotfiles` writes this folder from the list in `scripts/dotfiles.ts`, so edit the originals, run it and read the diff before committing. It stops when a file has a home folder's path or something that looks like a token or password, but it can't find everything private. The build reads only these copies.
- `src/data/profile.ts`: email, GitHub, the introduction, outside-work items, my talks at work and the links to my manager’s talks.
- `src/data/open-source.ts`: the "Open world" section of `/profile` and the terminal's `open-source.md`. A new story needs a preview: a component in `src/components/previews/`, listed in `src/components/WorldPreview.astro`. `pnpm check` and the build fail without one.
- `src/lib/palette.ts` and `src/lib/breakpoints.ts`: the colours and media queries that code shares with the stylesheets. The stylesheets and `scripts/og/og.html` have their own copies, and tests fail when the two differ.
- `src/lib/content.ts`: loads the collections, and says whether the site has notes and a résumé.
- `src/lib/terminal.ts`: turns that content and the profile into the terminal's files (`README.md`, `about.md`, `contact.md`, `notes/<id>.md`, `work/<id>.md`, `.config/fish/…`) at build time, with unit tests. The directories are worked out from the file paths. `src/lib/terminal-views.ts` makes what `fetch`, `neofetch`, `git log` and `man` print.
- `src/scripts/terminal/`: the shell and vim in the browser. `shell.ts` is the prompt and its log, `intro.ts` is what it types when the page opens, and `links.ts` follows the links that `src/lib` writes. A link has `data-run`, `data-file`, `data-href` or `data-copy`, and Enter in vim follows the first one on the line. In `vim/`, `windows.ts` and `buffer.ts` draw, `commands.ts` and `cmdline.ts` are the `:` line, `finder.ts` and `leader.ts` are the two menus, `keys.ts` is the keyboard and the mouse, and `extension.ts` notices when Vimium takes the keys. `src/scripts/desk.ts`: the living dot grid behind the window.
- `src/lib/window.ts` and `src/scripts/terminal/window.ts`: the terminal's window. Its title bar drags it, red is `:q` or `exit`, yellow rolls it up to its title bar, and green or a double click makes it fill the desk. This needs a mouse and room for it (`LOOSE_WINDOW` in `src/lib/breakpoints.ts`); elsewhere the window stays in its slot and the three buttons are only for show. The dots of the desk give way to it (`createHull` in `src/lib/wake.ts`).
- `src/lib/snow.ts`, `src/lib/snowbank.ts` and `src/scripts/snow.ts`: the snow on the desk, which banks up on the window and is shaken off when the window is jerked. `FRICTION`, `GRAVITY` and `TEAR` in `snowbank.ts` set how hard that takes. It falls by itself from 20 December to 3 January, by the visitor's clock (`isSnowSeason`), and for 25 seconds after the hidden `snow` command at any time. With reduced motion there is none.
- `src/components/Prompt.astro`: the shell's prompt, modelled on Tide for fish. `print` in `src/scripts/terminal/shell.ts` takes an exit code, which turns the next prompt red, and vim and `sleep` show how long they ran, from three seconds up. The Node.js version is the one that built the site, and the time is Taipei's when the prompt was drawn.
- `src/lib/curl.ts`: what `curl bennyyen.com` prints, with unit tests. `src/pages/curl/` writes it to files, the terminal's own `curl` shows the same text, and `worker/rain.ts` plays the rain. See [curl](deployment.md#curl).
- `src/lib/commands.ts`: the shell's commands in one table, with unit tests. To add one, add a row with its names; `completes` says what Tab offers after it. A command that needs the browser goes in `src/scripts/terminal/shell.ts`, which passes it to the table.
- `src/lib/vim.ts`: how vim reads keys, finds lines and moves between windows, with unit tests.
- `src/lib/vim-commands.ts`: the commands on vim's `:` line in one table, with unit tests. `:help` and Tab list the ones with a `help` row. Vim's keys are in the `KEYS` and `LEADER` tables of `src/scripts/terminal/vim/keys.ts`, which `:help` reads too.
- `src/lib/fish.ts`: quotes, variables, `set`, `sleep` times and the line-editing keys for the shell, with unit tests.
- `src/styles/base.css`: the colours, the desk, the header and the footer that every page but `/profile` shares. `terminal.css` is the window, `notes.css` the paper and the notes, and `resume.css` the résumé. Cascade layers decide which one wins, so the order in which they load doesn't matter. `/profile` has `profile.css` and `open-world.css`.

Use `.astro` components for the markup and plain TypeScript for anything interactive. The longer scripts are in `src/scripts/`.

The social preview image `public/og.png` is rendered from `scripts/og/og.html` by `pnpm og`, which needs a local Chrome too. Run it again after changing the name or role.

`pnpm icons` draws `apple-touch-icon.png` and `favicon.ico` from `public/favicon.svg`, also with a local Chrome. Run it again after changing the mark.

`src/pages/sitemap.xml.ts` lists the pages for search engines, and `public/robots.txt` points to it. Notes and the résumé join on their own once they are not drafts; add any other new page there.

Code blocks are coloured by Shiki with the theme in `src/lib/code-theme.ts`, on the note pages and in the terminal.

Fonts are self-hosted through Fontsource: JetBrains Mono and Space Grotesk, Hanken Grotesk for notes and the résumé, and Barlow and Barlow Condensed for `/profile`. The production `site` in `astro.config.ts` is <https://bennyyen.com>; PR builds override it with their preview address through `SITE_URL`.

## Toolchain

Vite+ bundles Vite, Oxlint, Oxfmt and Vitest. Lint, format and test settings live in `vite.config.ts`; Astro settings stay in `astro.config.ts`. The pnpm catalog and Vite override in `pnpm-workspace.yaml` keep Astro and Vite+ on the same Vite, so update the Vite+ version and its matching Vite alias together. Dependabot updates only the first; `pnpm test` then fails and names the Vite alias to use.

```sh
pnpm lint:fix
pnpm format
pnpm test
pnpm build && pnpm test:browser
```

Oxlint fails on warnings and checks script sections in `.astro` files, but not their templates; `pnpm check` still type-checks those. Oxfmt formats `.astro` too (through `@astrojs/compiler-rs`). `pnpm test` runs the Vitest unit tests (`*.test.ts` next to the code), which cover the logic in `src/lib/`, the check of the résumé's PDF and our own lint rules. They also check that the commands, paths and links in these docs lead somewhere, and that Vite matches Vite+. `pnpm test:browser` opens the last build in a local Chrome (`tests/site.test.ts`): it uses the shell, vim and `/profile`, follows every internal link, and fails on any script error or when `/notes` or `/resume` load too many styles. The scripts in `scripts/` are TypeScript that Node runs directly by removing the types, so they can use only syntax it can remove (`erasableSyntaxOnly` checks this), and their imports of each other end in `.ts`. `pnpm exec vp toolchain` shows the bundled tool versions.

`vite.config.ts` also has lint rules that keep the code in its present shape. `scripts/lint-rules.ts` has the ones that Oxlint doesn't come with.

- Code takes its colours from `src/lib/palette.ts` and its width queries from `src/lib/breakpoints.ts`.
- `src/lib/` runs without a page. It uses no browser globals and imports nothing from the components, pages or scripts. Only `content.ts` and `resume.ts` load collections, and the rest takes the content as an argument.
- Imports have no cycles, and tests use Vitest.
- A file has at most 500 lines, a function 250, and a function's complexity is at most 40. The limits are just above what the code has now. Split the code before you raise one.

## GitHub workflow

Branch from `main` and open a pull request. CI installs from the lockfile, runs `vp run check` and the tests, and builds the site on every pull request and push to `main`.

Use Conventional Commits with a scope for commits and pull request titles:

```text
feat(site): add project page
fix(site): correct navigation links
ci(github): update build workflow
build(deps): update Astro
```

Squash merge into `main`; GitHub deletes merged branches. Dependabot opens weekly updates for npm packages and GitHub Actions, and actions are pinned to full commit hashes.

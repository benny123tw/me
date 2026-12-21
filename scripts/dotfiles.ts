// `pnpm dotfiles`: copies the config files listed here from this machine into src/dotfiles/, which
// the terminal shows under ~/.config. The site is built from those copies and never reads the
// originals, so nothing is public until the copy is committed.
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

/** The only files to copy, by their path in ~/.config. A value goes on top as a comment. */
const FILES: Record<string, string> = {
  'fish/config.fish': 'Parts of this are based on https://github.com/craftzdog/dotfiles-public',
  'fish/fish_plugins': '',
  'fish/conf.d/common.fish': '',
  'fish/conf.d/git.fish': '',
  'fish/conf.d/go.fish': '',
  'fish/conf.d/worktrunk.fish': '',
  'fish/conf.d/zellij.fish': '',
};

const from = process.env.XDG_CONFIG_HOME || join(homedir(), '.config');
const to = fileURLToPath(new URL('../src/dotfiles', import.meta.url));

/** What must not reach a public repository. The diff still needs reading: this finds little. */
const PRIVATE: [name: string, pattern: RegExp][] = [
  ['a home folder; write $HOME instead', /\/(?:Users|home)\/\w/],
  ['a token', /\b(?:gh[pousr]_|github_pat_|glpat-|sk-|xox[abpr]-|AKIA|AIza|npm_)[\w-]{16,}/],
  ['a private key', /-----BEGIN [A-Z ]*PRIVATE KEY/],
  [
    'a password or key',
    /\w*(?:secret|token|passw(?:or)?d|api_?key)\w*["']?[\s=:]+["']?[\w+/=-]{12,}/i,
  ],
];

const copies = Object.entries(FILES).map(([file, note]) => {
  const source = join(from, file);
  if (!existsSync(source)) throw new Error(`${source} does not exist`);
  return { file, text: (note && `# ${note}\n\n`) + readFileSync(source, 'utf8') };
});
const problems = copies.flatMap(({ file, text }) =>
  text
    .split('\n')
    .flatMap((line, i) =>
      PRIVATE.filter(([, pattern]) => pattern.test(line)).map(
        ([name]) => `${file}:${i + 1 - (FILES[file] ? 2 : 0)} looks like it has ${name}`,
      ),
    ),
);

if (problems.length) {
  console.error(`Nothing was copied.\n${problems.join('\n')}`);
  process.exitCode = 1;
} else {
  // Start again, so a file taken off the list also leaves the site.
  rmSync(to, { recursive: true, force: true });
  for (const { file, text } of copies) {
    mkdirSync(dirname(join(to, file)), { recursive: true });
    writeFileSync(join(to, file), text);
  }
  console.log(`Copied ${copies.length} files into src/dotfiles. Read the diff before committing.`);
}

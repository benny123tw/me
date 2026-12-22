// Follows the links and buttons that src/lib writes into the terminal. Each has one of these:
// - data-run: a command
// - data-file: a file, which vim opens
// - data-href: a page
// - data-copy: text for the clipboard

import { err } from '../../lib/commands';
import { esc } from '../../lib/html';
import { log, typeRun } from './shell';
import { copy } from './site';
import { openFile } from './vim/buffer';
import { exitVim, hasCommand, vimOpen, vimRun, yank } from './vim/commands';
import { echo } from './vim/windows';

document.addEventListener('click', (e) => {
  const link = (e.target as Element).closest<HTMLElement>(
    '[data-run],[data-file],[data-href],[data-copy]',
  );
  if (!link) return;
  e.preventDefault();
  const { run, file, href, copy: text } = link.dataset;
  if (run && vimOpen() && hasCommand(run)) vimRun(run);
  else if (run) {
    if (vimOpen()) exitVim();
    void typeRun(run);
  } else if (file && vimOpen()) openFile(file);
  else if (file) void typeRun(`vim ${file}`);
  else if (href) {
    echo(`opening ${href}`);
    location.assign(href);
  } else if (text && vimOpen()) void yank(text);
  else if (text) void copyInShell(text);
});

async function copyInShell(text: string) {
  const ok = await copy(text);
  log(
    null,
    ok
      ? `<span class="ok">✓ ${esc(text)} copied to clipboard</span>`
      : err(`Copy is unavailable here, but here it is: ${esc(text)}`),
  );
}

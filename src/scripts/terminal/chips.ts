// The buttons under the terminal on touch screens, for what a phone's keyboard can't do well.

import { esc } from '../../lib/html';
import { byId } from '../dom';
import { typeRun } from './shell';
import { openLine } from './vim/cmdline';
import { vimOpen, vimRun } from './vim/commands';
import { openFinder } from './vim/finder';
import { openLeader } from './vim/leader';

const chipsEl = byId('chips');
interface Chip {
  label: string;
  run: () => void;
  main?: boolean;
}
const SHELL_CHIPS: Chip[] = ['vim .', 'whoami', 'ls', 'cat about.md', 'fetch', 'mail', 'help'].map(
  (c) => ({ label: c, run: () => void typeRun(c), main: c === 'vim .' }),
);
const VIM_CHIPS: Chip[] = [
  { label: ':', run: () => openLine(':'), main: true },
  { label: 'find', run: openFinder },
  { label: 'Space menu', run: openLeader },
  { label: 'files', run: () => vimRun('Ex') },
  { label: ':fetch', run: () => vimRun('fetch') },
  { label: ':mail', run: () => vimRun('mail') },
  { label: '/ search', run: () => openLine('/') },
  { label: ':q', run: () => vimRun('q') },
];
const shownChips = () => (vimOpen() ? VIM_CHIPS : SHELL_CHIPS);
export function drawChips() {
  chipsEl.innerHTML = shownChips()
    .map(
      ({ label, main }, i) =>
        `<button type="button" class="${main ? 'k' : ''}" data-ch="${i}">${esc(label)}</button>`,
    )
    .join('');
}
chipsEl.addEventListener('click', (e) => {
  const b = (e.target as Element).closest<HTMLElement>('[data-ch]');
  if (b) shownChips()[Number(b.dataset.ch)].run();
});

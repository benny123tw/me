// Opening and leaving vim, and the commands on its `:` line (src/lib/vim-commands.ts).

import {
  findVimCommand,
  runVimCommand,
  vimCommands,
  type HelpRow,
} from '../../../lib/vim-commands';
import { byId, restartAnimation } from '../../dom';
import { copy, resolve, setHash, site } from '../site';
import { cur, move, openFile } from './buffer';
import { closeFinder, openFinder } from './finder';
import { closeLeader } from './leader';
import { closeSplit, echo, narrow, openSplit, showTree, toggleTree } from './windows';

const vimEl = byId('vim');
const linesEl = byId('lines');
export const vimOpen = () => !vimEl.hidden;

let vimAt = 0;
type OnToggle = (open: boolean, ms: number) => void;
let toggled: OnToggle = () => {};
/** Calls back when vim opens or closes, with how long it was open. */
export function onVimToggle(callback: OnToggle) {
  toggled = callback;
}

export function enterVim(f: string, withTree: boolean) {
  vimAt = performance.now();
  vimEl.hidden = false;
  // The shell has to be gone before openFile measures the window.
  toggled(true, 0);
  restartAnimation(vimEl, 'alt');
  showTree(withTree && !narrow());
  openFile(f);
  echo(
    withTree
      ? `"." opened ${f} · j/k move · Enter open · :q quit · Space menu`
      : `"${f}" [readonly] · :q to return to the shell`,
  );
}
export function exitVim() {
  closeSplit();
  closeFinder();
  closeLeader();
  vimEl.hidden = true;
  setHash('');
  toggled(false, performance.now() - vimAt);
}

export async function yank(text: string) {
  if (await copy(text)) echo(`"${text}" yanked to clipboard`, 'ok');
  else echo('E353: Nothing in register + (copy is unavailable here)', 'err');
}

/** What `:help` says about keys. keys.ts, which imports this file, fills it in. */
export const keyHelp: HelpRow[] = [];

export const VIM_COMMANDS = vimCommands(site, keyHelp, {
  edit(arg) {
    if (!arg) return { echo: 'E32: No file name', kind: 'err' };
    const f = resolve(arg);
    if (!f) return { echo: `E484: Can't open file ${arg}`, kind: 'err' };
    openFile(f);
  },
  find: openFinder,
  tree: toggleTree,
  only() {
    closeSplit();
    showTree(false);
  },
  copy() {
    void yank(site.email);
  },
  marks(arg) {
    if (arg && !['toggle', 'enable', 'disable'].includes(arg))
      return { echo: `RenderMarkdown: unknown command: ${arg}`, kind: 'err' };
    const force = arg === 'toggle' ? undefined : arg === 'disable';
    const raw = linesEl.classList.toggle('raw', force);
    move(cur);
    return { echo: `RenderMarkdown: ${raw ? 'off, showing the source' : 'on'}` };
  },
  quit() {
    if (!closeSplit()) exitVim();
  },
  quitAll: exitVim,
});

/** Whether vim has the command on this line. */
export const hasCommand = (line: string) => findVimCommand(VIM_COMMANDS, line) !== undefined;

export function vimRun(line: string) {
  if (!line.trim()) return;
  if (/^\s*\d+\s*$/.test(line)) {
    move(Number(line) - 1, true);
    return;
  }
  const reply = runVimCommand(VIM_COMMANDS, line);
  if (!reply) return;
  if ('split' in reply) openSplit(reply.split, reply.html);
  else echo(reply.echo, reply.kind);
}

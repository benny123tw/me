// Vim's windows: the file tree, the file and a split, the line at the bottom, and which one has the
// cursor. What is in the file is in buffer.ts.

import { ONE_WINDOW } from '../../../lib/breakpoints';
import { esc } from '../../../lib/html';
import { listDir, type Cwd } from '../../../lib/shell';
import { NOTHING, openWindows, readKey, type Win } from '../../../lib/vim';
import { byId } from '../../dom';
import { FILE_NAMES } from '../site';
import { ownScroll } from './extension';

type Mode = 'NORMAL' | 'COMMAND' | 'SEARCH' | 'WINDOW' | 'TREE' | 'FIND';

const wins = byId('wins');
const modeEl = byId('mode');
const echoEl = byId('echo');
const treeEl = byId('tree');
const trl = byId('trl');
const bufEl = byId('buf');
const splitEl = byId('split');

export let file = '';
export let active: Win = 'buf';
let splitName = '';
/** A command whose keys are not all in yet, such as 5g. */
let typed = NOTHING;
/** The entry under the cursor in the tree. */
export let tcur = 0;

const oneWindow = matchMedia(ONE_WINDOW);
export const narrow = () => oneWindow.matches;

/* last line */
export function echo(t: string, kind: '' | 'ok' | 'err' = '') {
  echoEl.textContent = t;
  echoEl.className = `echo${kind ? ` ${kind}` : ''}`;
}

/** Adds a key to what has been typed, and returns the command once there is a whole one. */
export function typeKey(key: string) {
  const read = readKey(typed, key);
  // Like vim's showcmd, the last line shows an unfinished command.
  if (typed !== NOTHING || read.typed !== NOTHING) echo(read.typed.count + read.typed.first);
  typed = read.typed;
  return read.command;
}

const MODE_CLASS: Partial<Record<Mode, string>> = {
  COMMAND: 'c',
  SEARCH: 's',
  WINDOW: 'w',
  TREE: 't',
  FIND: 'z',
};
export function setMode(m: Mode) {
  modeEl.textContent = m;
  modeEl.className = `mode ${MODE_CLASS[m] ?? ''}`;
}

/* focus */
export function focusWin(w: Win) {
  active = w;
  if (typed !== NOTHING) echo('');
  typed = NOTHING;
  treeEl.classList.toggle('active', w === 'tree');
  bufEl.classList.toggle('active', w === 'buf');
  splitEl.classList.toggle('active', w === 'split');
  setMode(w === 'tree' ? 'TREE' : w === 'split' ? 'WINDOW' : 'NORMAL');
}
const treeOpen = () => !wins.classList.contains('no-tree');
const openWins = () =>
  openWindows({
    tree: treeOpen(),
    split: wins.classList.contains('has-split'),
    narrow: narrow(),
    active,
  });
/** Moves to another window by key. Undefined, past the first or last one, stays put as in vim. */
function switchWin(w: Win | undefined) {
  echo('');
  if (!w) return;
  // A link or button left focused in the old window would still take Enter and Space.
  (document.activeElement as HTMLElement | null)?.blur();
  focusWin(w);
  tabs();
}
export function nextWindow() {
  const open = openWins();
  switchWin(open[(open.indexOf(active) + 1) % open.length]);
}
export function windowBeside(step: 1 | -1) {
  const open = openWins();
  switchWin(open[open.indexOf(active) + step]);
}
function tabs() {
  byId('tabline').innerHTML =
    `<button type="button" id="tgl" aria-controls="tree" aria-expanded="${treeOpen()}"><span aria-hidden="true">☰</span> files</button><span class="${active !== 'split' ? 'on' : ''}">${esc(file)}</span>${splitName ? `<span class="${active === 'split' ? 'on' : ''}">${esc(splitName)}</span>` : ''}<span class="r">bennyyen.com</span>`;
}
document.addEventListener('click', (e) => {
  if (!(e.target as Element).closest('#tgl')) return;
  toggleTree();
});

/* tree */
interface TreeItem {
  t: string;
  d: number;
  dir?: boolean;
  path: string;
}
const treeOf = (dir: Cwd, d = 0): TreeItem[] =>
  listDir(dir, FILE_NAMES, true).flatMap((t) => {
    const path = `${dir}/${t}`;
    const item = { t, d, path: path.slice(2) };
    return t.endsWith('/') ? [{ ...item, dir: true }, ...treeOf(path.slice(0, -1), d + 1)] : [item];
  });
export const TREE = treeOf('~');
function drawTree() {
  trl.innerHTML = TREE.map(
    (x, i) =>
      `<li><button type="button" class="${x.dir ? 'dir' : ''}${x.path === file ? ' open' : ''}${i === tcur ? ' tc' : ''}" style="--d:${x.d}" data-ti="${i}"${x.path === file ? ' aria-current="true"' : ''}>${x.dir ? '▾ ' : '  '}${x.t}${x.path === file ? ' <small aria-hidden="true">●</small>' : ''}</button></li>`,
  ).join('');
  trl.querySelector('.tc')?.scrollIntoView({ block: 'nearest' });
}
export function selectInTree(i: number) {
  tcur = Math.max(0, Math.min(TREE.length - 1, i));
  drawTree();
}
/** The file under the cursor in the tree. Undefined on a directory. */
export function selectedFile(): string | undefined {
  const { dir, path } = TREE[tcur];
  return dir ? undefined : path;
}
export function showTree(show: boolean) {
  ownScroll();
  wins.classList.toggle('no-tree', !show);
  // The button is there once a file has been opened.
  document.getElementById('tgl')?.setAttribute('aria-expanded', String(show));
  if (!show && active === 'tree') focusWin('buf');
}
export function toggleTree() {
  showTree(!treeOpen());
  if (treeOpen()) focusWin('tree');
}

/** Names the file that the buffer shows, and moves the cursor there. */
export function showFile(name: string) {
  file = name;
  selectInTree(TREE.findIndex(({ path }) => path === name));
  focusWin('buf');
  tabs();
}

/* split */
export function openSplit(name: string, html: string) {
  byId('pane').innerHTML = html;
  splitName = name;
  byId('sname').textContent = name;
  wins.classList.add('has-split');
  ownScroll();
  splitEl.scrollTop = 0;
  focusWin('split');
  tabs();
}
export function closeSplit(): boolean {
  if (!wins.classList.contains('has-split')) return false;
  wins.classList.remove('has-split');
  ownScroll();
  splitName = '';
  focusWin('buf');
  tabs();
  return true;
}
byId('sclose').addEventListener('click', () => {
  closeSplit();
  echo('');
});

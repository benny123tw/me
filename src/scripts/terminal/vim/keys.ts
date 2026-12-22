// Vim's keys and mouse. Each key is one row in a table, which `:help` reads too.

import type { Win } from '../../../lib/vim';
import type { HelpRow } from '../../../lib/vim-commands';
import { byId } from '../../dom';
import {
  beacon,
  buffer,
  clearSearch,
  cur,
  lineCount,
  move,
  nextSec,
  openFile,
  step,
} from './buffer';
import { openLine } from './cmdline';
import { keyHelp, vimOpen, vimRun } from './commands';
import { openFinder } from './finder';
import {
  closeLeader,
  fillLeader,
  leaderOn,
  openLeader,
  pressLeader,
  type LeaderItem,
} from './leader';
import {
  active,
  echo,
  focusWin,
  narrow,
  nextWindow,
  selectedFile,
  selectInTree,
  showTree,
  tcur,
  toggleTree,
  TREE,
  typeKey,
  windowBeside,
} from './windows';

const splitEl = byId('split');

function act() {
  const l = buffer[cur];
  if (l.file) openFile(l.file);
  else if (l.cmd) vimRun(l.cmd);
  else if (l.href) {
    echo(`opening ${l.href}`);
    location.assign(l.href);
  } else echo('Nothing to open on this line');
}
function openSelected() {
  const selected = selectedFile();
  if (!selected) return;
  openFile(selected);
  if (narrow()) showTree(false);
}

/** Text in a split has no lines to count, so a line is about this many pixels. */
const SPLIT_LINE = 24;

/** What the movement keys do in each window. Without a line, `to` goes to the end. */
const MOVES: Record<Win, { by(lines: number): void; to(line?: number): void; open?(): void }> = {
  tree: {
    by: (lines) => selectInTree(tcur + lines),
    to: (line = TREE.length) => selectInTree(line - 1),
    open: openSelected,
  },
  buf: {
    by: (lines) => move(cur + lines),
    to: (line = lineCount) => move(line - 1, true),
    open: act,
  },
  split: {
    by: (lines) => splitEl.scrollBy({ top: SPLIT_LINE * lines }),
    to: (line = Infinity) =>
      splitEl.scrollTo({ top: Math.min(SPLIT_LINE * (line - 1), splitEl.scrollHeight) }),
  },
};
const down = (count = 1) => MOVES[active].by(count);
const up = (count = 1) => MOVES[active].by(-count);
const readonly = () => echo('-- INSERT -- is disabled. This buffer is readonly.', 'err');
const locked = () => echo("E21: Cannot make changes, 'modifiable' is off", 'err');

/** The keys of normal mode, and what help says about them. */
const KEYS: { help?: HelpRow; keys: Record<string, (count?: number) => void> }[] = [
  { help: ['j k', 'Down, up (try 5j)'], keys: { j: down, ArrowDown: down, k: up, ArrowUp: up } },
  {
    help: ['gg G', 'Top, bottom'],
    keys: { gg: (line = 1) => MOVES[active].to(line), G: (line) => MOVES[active].to(line) },
  },
  {
    help: [']] [[', 'Next, previous heading'],
    keys: { ']]': () => nextSec(1), '[[': () => nextSec(-1) },
  },
  {
    help: ['Enter', 'Open what is under the cursor'],
    keys: {
      Enter: () => MOVES[active].open?.(),
      l: () => {
        if (active === 'tree') openSelected();
      },
    },
  },
  {
    help: ['/ n N', 'Search'],
    keys: { '/': () => openLine('/'), n: () => step(1), N: () => step(-1) },
  },
  { help: ['Space', 'Leader menu'], keys: { ' ': openLeader } },
  // LazyVim's window keys, as in my nvim. Taken even with nowhere to go, or the browser would
  // open its history or jump to the address bar on Windows and Linux.
  {
    help: ['Ctrl-H Ctrl-L', 'Window to the left, right'],
    keys: { 'Ctrl-h': () => windowBeside(-1), 'Ctrl-l': () => windowBeside(1) },
  },
  {
    keys: {
      ':': () => openLine(':'),
      '?': () => vimRun('help'),
      '-': () => {
        showTree(true);
        focusWin('tree');
      },
      Escape: () => {
        clearSearch();
        if (active !== 'buf') focusWin('buf');
        beacon();
        echo('');
      },
    },
  },
  { keys: { i: readonly, a: readonly, o: readonly, d: locked, x: locked } },
];

/** What the leader menu offers after Space. */
const LEADER: (LeaderItem & { help?: HelpRow })[] = [
  {
    key: 'f',
    label: 'find files and headings',
    help: ['Space Space', 'Find files and headings'],
    run: openFinder,
  },
  { key: 'e', label: 'file tree', help: ['Space e', 'File tree'], run: toggleTree },
  { key: 'i', label: 'info (fetch)', run: () => vimRun('fetch') },
  { key: 'l', label: 'career log', run: () => vimRun('log') },
  { key: 'm', label: 'man page', run: () => vimRun('man benny') },
  { key: 'c', label: 'contact', run: () => vimRun('mail') },
  { key: '/', label: 'search', run: () => openLine('/') },
  { key: 'w', label: 'next window', help: ['Space w', 'Next window'], run: nextWindow },
  { key: 'q', label: 'quit to shell', run: () => vimRun('q') },
  { key: '?', label: 'help', run: () => vimRun('help') },
];
fillLeader(LEADER);
keyHelp.push(...[...KEYS, ...LEADER].flatMap(({ help }) => (help ? [help] : [])));

const KEY_RUNS = new Map(KEYS.flatMap(({ keys }) => Object.entries(keys)));
addEventListener('keydown', (e) => {
  const target = e.target as Element;
  if (!vimOpen() || target.closest('input') || e.altKey || e.metaKey) return;
  const k = e.key;
  // Shift comes before the G of 5G.
  if (k === 'Shift' || k === 'CapsLock') return;
  // Enter and Space belong to a focused link or button, not to vim.
  if ((k === 'Enter' || k === ' ') && target.closest('a[href],button')) return;
  if (leaderOn) {
    // Tab moves between the menu's items, like any dialog.
    if (k === 'Tab') return;
    e.preventDefault();
    if (k === 'Escape') {
      closeLeader();
      echo('');
    } else pressLeader(k === ' ' ? 'f' : k);
    return;
  }
  const name = e.ctrlKey ? `Ctrl-${k}` : k;
  if (e.ctrlKey && !KEY_RUNS.has(name)) return;
  const command = typeKey(name);
  const run = command && KEY_RUNS.get(command.keys);
  if (!run) return;
  e.preventDefault();
  run(command.count);
});

/* mouse */
byId('trl').addEventListener('click', (e) => {
  const b = (e.target as Element).closest<HTMLElement>('[data-ti]');
  if (!b) return;
  selectInTree(Number(b.dataset.ti));
  openSelected();
});
byId('lines').addEventListener('click', (e) => {
  const t = e.target as Element;
  const a = t.closest<HTMLElement>('a');
  const r = t.closest<HTMLElement>('.ln');
  if (!r) return;
  const i = Number(r.dataset.i);
  if (buffer[i].tilde) return;
  focusWin('buf');
  move(i);
  if (a) {
    e.preventDefault();
    if (a.dataset.cmd) vimRun(a.dataset.cmd);
    else if (a.dataset.file) openFile(a.dataset.file);
    else if (a.dataset.href) location.assign(a.dataset.href);
  } else if (buffer[i].file && buffer[i].jump) openFile(buffer[i].file);
});
byId('tree').addEventListener('mousedown', () => focusWin('tree'));
splitEl.addEventListener('click', (e) => {
  // The close button has already closed the split and focused the buffer.
  if ((e.target as Element).closest('#sclose')) return;
  focusWin('split');
  if ((e.target as Element).closest('[data-copy]')) vimRun('cp email');
});

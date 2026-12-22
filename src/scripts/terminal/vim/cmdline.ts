// Vim's last line while it takes text: a `:` command or a `/` search.

import { History } from '../../../lib/history';
import { esc } from '../../../lib/html';
import { completeVim } from '../../../lib/vim-commands';
import { byId } from '../../dom';
import { FILE_NAMES } from '../site';
import { clearHl, cur, move, search } from './buffer';
import { VIM_COMMANDS, vimRun } from './commands';
import { closeLeader } from './leader';
import { active, echo, focusWin, setMode } from './windows';

const cmd = byId<HTMLInputElement>('cmd');
const pre = byId('pre');
const wild = byId('wild');
let linePrefix: ':' | '/' | null = null;
const history = new History();
let wildIndex = -1;
let searchStart = 0;

export function openLine(p: ':' | '/') {
  linePrefix = p;
  pre.textContent = p;
  cmd.hidden = false;
  echo('');
  cmd.value = '';
  cmd.focus();
  setMode(p === ':' ? 'COMMAND' : 'SEARCH');
  history.toEnd();
  searchStart = cur;
  closeLeader();
  suggest();
}
function closeLine() {
  linePrefix = null;
  pre.textContent = '';
  cmd.hidden = true;
  wild.hidden = true;
  cmd.blur();
  focusWin(active);
}
function suggest() {
  if (linePrefix !== ':') {
    wild.hidden = true;
    return;
  }
  const m = completeVim(cmd.value, VIM_COMMANDS, FILE_NAMES);
  wildIndex = -1;
  if (!m.length) {
    wild.hidden = true;
    return;
  }
  wild.hidden = false;
  wild.innerHTML = `${m
    .slice(0, 8)
    .map((x) => `<span>${esc(x)}</span>`)
    .join('')}<em>Tab</em>`;
}
function finish() {
  const v = cmd.value;
  const p = linePrefix;
  closeLine();
  if (p === ':') {
    if (v.trim()) history.add(v.trim());
    vimRun(v);
  } else if (p === '/') search(v, searchStart, true);
}
wild.addEventListener('mousedown', (e) => {
  const s = (e.target as Element).closest('span');
  if (!s) return;
  e.preventDefault();
  const t = s.textContent ?? '';
  cmd.value = t + (t === 'e' ? ' ' : '');
  if (t === 'e') suggest();
  else finish();
});
byId('cmdf').addEventListener('submit', (e) => {
  e.preventDefault();
  finish();
});
cmd.addEventListener('input', () => {
  suggest();
  if (linePrefix === '/') search(cmd.value, searchStart, false);
});
cmd.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    e.preventDefault();
    if (linePrefix === '/') move(searchStart);
    closeLine();
    echo('');
    clearHl();
  } else if (e.key === 'Tab' && linePrefix === ':') {
    e.preventDefault();
    const s = [...wild.querySelectorAll('span')];
    if (!s.length) return;
    wildIndex = (wildIndex + (e.shiftKey ? -1 : 1) + s.length) % s.length;
    s.forEach((x, i) => x.classList.toggle('on', i === wildIndex));
    const t = s[wildIndex].textContent ?? '';
    cmd.value = t + (t === 'e' ? ' ' : '');
    if (cmd.value === 'e ') suggest();
  } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
    const line = e.key === 'ArrowUp' ? history.older() : history.newer();
    if (line === undefined) return;
    e.preventDefault();
    cmd.value = line;
  } else if (e.key === 'Backspace' && !cmd.value) {
    e.preventDefault();
    closeLine();
    echo('');
  }
});

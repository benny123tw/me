// The finder: fuzzy search through the names of files and their headings.

import { esc } from '../../../lib/html';
import { fuzzy } from '../../../lib/shell';
import { byId } from '../../dom';
import { FILES } from '../site';
import { move, openFile } from './buffer';
import { closeLeader } from './leader';
import { active, echo, file, focusWin, setMode } from './windows';

const fz = byId('fz');
const fzi = byId<HTMLInputElement>('fzi');
const fzl = byId('fzl');
const fzp = byId('fzp');
const plain = (h: string) => {
  const t = document.createElement('div');
  t.innerHTML = h;
  return t.textContent ?? '';
};
interface Item {
  k: 'file' | 'sec';
  label: string;
  file: string;
  line: number;
}
const ITEMS: Item[] = Object.entries(FILES).flatMap(([f, lines]) => [
  { k: 'file' as const, label: f, file: f, line: 0 },
  ...lines.flatMap((l, i) =>
    l.jump && i > 0
      ? [
          {
            k: 'sec' as const,
            label: plain(l.h)
              .replace(/^#+\s*/, '')
              .replace(/\s{2,}.*$/, ''),
            file: f,
            line: i,
          },
        ]
      : [],
  ),
]);
let fzRes: (Item & { idx: number[] })[] = [];
let fzSel = 0;
function fzRender() {
  const q = fzi.value.trim();
  fzRes = (
    q
      ? ITEMS.flatMap((it) => {
          const m = fuzzy(q, `${it.label} ${it.file}`);
          return m ? [{ ...it, ...m }] : [];
        }).sort((a, b) => b.score - a.score)
      : ITEMS.map((it) => ({ ...it, idx: [] }))
  ).slice(0, 40);
  fzSel = Math.max(0, Math.min(fzSel, fzRes.length - 1));
  fzl.innerHTML = fzRes.length
    ? fzRes
        .map(
          (r, i) =>
            `<li class="${i === fzSel ? 'on' : ''}" data-fi="${i}"><i aria-hidden="true">${r.k === 'file' ? '▤' : '§'}</i><span>${r.label
              .split('')
              .map((ch, k) => (r.idx.includes(k) ? `<mark>${esc(ch)}</mark>` : esc(ch)))
              .join('')}</span><small>${r.k === 'file' ? '' : esc(r.file)}</small></li>`,
        )
        .join('')
    : '<li><i></i><span class="dim">No matches</span><small></small></li>';
  const r = fzRes[fzSel];
  if (r) {
    const from = Math.max(0, r.line - 2);
    fzp.innerHTML =
      `<p>${esc(r.file)}</p>` +
      FILES[r.file]
        .slice(from, r.line + 14)
        .map(
          (l, k) =>
            `<div class="${from + k === r.line ? 't' : ''}">${esc(plain(l.h)) || ' '}</div>`,
        )
        .join('');
  } else fzp.innerHTML = '';
  fzl.querySelector('.on')?.scrollIntoView({ block: 'nearest' });
}
export function openFinder() {
  closeLeader();
  fz.hidden = false;
  fzi.value = '';
  fzSel = 0;
  fzRender();
  fzi.focus();
  setMode('FIND');
  echo('');
}
export function closeFinder() {
  if (fz.hidden) return;
  fz.hidden = true;
  fzi.blur();
  focusWin(active);
}
function fzGo() {
  const r = fzRes[fzSel];
  closeFinder();
  if (!r) return;
  if (r.file !== file) openFile(r.file, r.line);
  else {
    focusWin('buf');
    move(r.line, true, true);
  }
}
fzi.addEventListener('input', () => {
  fzSel = 0;
  fzRender();
});
fzi.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowDown' || (e.ctrlKey && e.key === 'n')) {
    e.preventDefault();
    fzSel = Math.min(fzRes.length - 1, fzSel + 1);
    fzRender();
  } else if (e.key === 'ArrowUp' || (e.ctrlKey && e.key === 'p')) {
    e.preventDefault();
    fzSel = Math.max(0, fzSel - 1);
    fzRender();
  } else if (e.key === 'Enter') {
    e.preventDefault();
    fzGo();
  } else if (e.key === 'Escape') {
    e.preventDefault();
    closeFinder();
    echo('');
  }
});
fzl.addEventListener('click', (e) => {
  const li = (e.target as Element).closest<HTMLElement>('[data-fi]');
  if (!li) return;
  fzSel = Number(li.dataset.fi);
  fzGo();
});
fzl.addEventListener('mousemove', (e) => {
  const li = (e.target as Element).closest<HTMLElement>('[data-fi]');
  if (li && Number(li.dataset.fi) !== fzSel) {
    fzSel = Number(li.dataset.fi);
    fzRender();
  }
});

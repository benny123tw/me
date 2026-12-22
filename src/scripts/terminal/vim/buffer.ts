// The file open in vim: its lines, the cursor and the search.

import { pageOf } from '../../../lib/commands';
import { fileToHash } from '../../../lib/shell';
import type { Line } from '../../../lib/terminal';
import { findLines, nextLine, nextMatch, ruler } from '../../../lib/vim';
import { byId, restartAnimation } from '../../dom';
import { FILES, reduce, setHash } from '../site';
import { ownScroll } from './extension';
import { echo, file, showFile } from './windows';

interface BufLine extends Line {
  tilde?: boolean;
  txt?: string;
}

const bufEl = byId('buf');
const linesEl = byId('lines');
/** Links a note to its own page. */
const bpage = byId<HTMLAnchorElement>('bpage');

export let buffer: BufLine[] = [];
let rows: HTMLElement[] = [];
export let cur = 0;
export let lineCount = 0;
const pos: Record<string, number> = {};

export function openFile(f: string, line?: number) {
  if (buffer.length) pos[file] = cur;
  // Search hits are line numbers in the old buffer.
  clearSearch();
  buffer = [
    ...FILES[f],
    ...Array.from({ length: 3 }, () => ({
      h: '<span class="tilde" aria-hidden="true">~</span>',
      tilde: true,
    })),
  ];
  lineCount = FILES[f].length;
  linesEl.innerHTML = buffer
    .map(
      (l, i) =>
        `<div class="ln${l.code ? ' cb' : ''}" data-i="${i}"><span class="nr" aria-hidden="true"></span><span class="tx">${l.h || ' '}${l.vt ? '<span class="vt"></span>' : ''}</span></div>`,
    )
    .join('');
  rows = [...linesEl.querySelectorAll<HTMLElement>('.ln')];
  buffer.forEach((l, i) => (l.txt = rows[i].querySelector('.tx')?.textContent ?? ''));
  byId('bname').textContent = f;
  const page = pageOf(f);
  bpage.hidden = !page;
  if (page) bpage.href = page;
  byId('sfile').textContent = f;
  byId('title').textContent = `vim ${f} — benny@bennyyen.com`;
  cur = 0;
  bufEl.scrollTop = 0;
  move(line ?? pos[f] ?? 0, false, true);
  showFile(f);
  echo(`"${f}" [readonly] ${lineCount}L`);
  setHash(fileToHash(f));
}

export const linkUnderCursor = () => rows[cur].querySelector<HTMLElement>('a');

function numbers() {
  rows.forEach((r, i) => {
    const nr = r.firstElementChild;
    if (nr) nr.textContent = buffer[i].tilde ? '' : String(i === cur ? i + 1 : Math.abs(i - cur));
  });
}
export function beacon() {
  const r = rows[cur];
  if (!r || reduce()) return;
  restartAnimation(r, 'beacon');
}
export function move(target: number, smooth = false, flash = false) {
  ownScroll();
  const i = Math.max(0, Math.min(lineCount - 1, target));
  const jump = Math.abs(i - cur) > 1;
  const prev = rows[cur];
  prev?.classList.remove('cur');
  const pvt = prev?.querySelector('.vt');
  if (pvt) pvt.textContent = '';
  cur = i;
  const r = rows[cur];
  r.classList.add('cur');
  const vt = r.querySelector('.vt');
  if (vt) vt.textContent = buffer[cur].vt ?? '';
  numbers();
  const bar = 32;
  const so = 72;
  const top = r.offsetTop - bar;
  const behavior: ScrollBehavior = smooth && !reduce() ? 'smooth' : 'auto';
  if (top - so < bufEl.scrollTop) bufEl.scrollTo({ top: Math.max(0, top - so), behavior });
  else if (top + r.offsetHeight + so > bufEl.scrollTop + bufEl.clientHeight - bar)
    bufEl.scrollTo({ top: top + r.offsetHeight + so - bufEl.clientHeight + bar, behavior });
  if (jump || flash) beacon();
  byId('sec').textContent = buffer[cur].sec ? `§ ${buffer[cur].sec}` : '';
  byId('pos').textContent = ruler(cur, lineCount);
}
export function nextSec(d: 1 | -1) {
  const headings = buffer.flatMap((l, i) => (l.jump ? [i] : []));
  const heading = nextLine(headings, cur, d);
  if (heading !== undefined) move(heading, true);
}

/* search */
let term = '';
let hits: number[] = [];
const canHighlight = 'highlights' in CSS && typeof Highlight === 'function';
export function clearHl() {
  if (!canHighlight) return;
  CSS.highlights.delete('hl');
  CSS.highlights.delete('hlc');
}
export function clearSearch() {
  term = '';
  hits = [];
  clearHl();
}
function paint(ci: number) {
  if (!canHighlight || !term) return;
  const all = new Highlight();
  const one = new Highlight();
  const t = term.toLowerCase();
  for (const i of hits) {
    const tx = rows[i].querySelector('.tx');
    if (!tx) continue;
    const w = document.createTreeWalker(tx, NodeFilter.SHOW_TEXT);
    for (let n = w.nextNode() as Text | null; n; n = w.nextNode() as Text | null) {
      if (n.parentElement?.classList.contains('vt')) continue;
      const s = n.data.toLowerCase();
      for (let k = s.indexOf(t); k > -1; k = s.indexOf(t, k + t.length)) {
        const r = new Range();
        r.setStart(n, k);
        r.setEnd(n, k + t.length);
        (i === ci ? one : all).add(r);
      }
    }
  }
  CSS.highlights.set('hl', all);
  CSS.highlights.set('hlc', one);
}
/** Goes to the first match from a line on. `commit` is Enter: before it, the search is still typed. */
export function search(v: string, from: number, commit: boolean) {
  term = v;
  hits = findLines(
    buffer.slice(0, lineCount).map((l) => l.txt ?? ''),
    v,
  );
  if (!v) {
    clearHl();
    return;
  }
  if (!hits.length) {
    clearHl();
    if (commit) echo(`E486: Pattern not found: ${v}`, 'err');
    return;
  }
  const nx = hits.find((i) => i >= from) ?? hits[0];
  move(nx, true);
  paint(nx);
  if (commit) echo(`/${v}  [${hits.indexOf(nx) + 1}/${hits.length}]  n next · N previous`);
}
export function step(d: 1 | -1) {
  const hit = nextMatch(hits, cur, d);
  if (hit === undefined) {
    echo('E35: No previous regular expression', 'err');
    return;
  }
  move(hit, true);
  paint(hit);
  echo(`/${term}  [${hits.indexOf(hit) + 1}/${hits.length}]`);
}

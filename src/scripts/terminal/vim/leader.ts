// The leader menu, which Space opens. What it offers is in keys.ts.

import { esc } from '../../../lib/html';
import { byId } from '../../dom';
import { echo } from './windows';

export interface LeaderItem {
  key: string;
  label: string;
  run: () => void;
}

const wk = byId('wk');
let items: LeaderItem[] = [];
export let leaderOn = false;
// The menu is a dialog: focus moves to its first item, and goes back where it was on close.
let openedFrom: HTMLElement | null = null;
export function fillLeader(list: LeaderItem[]) {
  items = list;
  byId('wkl').innerHTML = items
    .map(
      ({ key, label }) =>
        `<b aria-hidden="true">${esc(key)}</b><button type="button" data-k="${esc(key)}" aria-keyshortcuts="${esc(key)}">${label}</button>`,
    )
    .join('');
}
export function openLeader() {
  leaderOn = true;
  wk.hidden = false;
  openedFrom = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  wk.querySelector<HTMLElement>('button')?.focus({ preventScroll: true });
  echo('leader…');
}
export function closeLeader() {
  if (!leaderOn) return;
  leaderOn = false;
  const inside = wk.contains(document.activeElement);
  wk.hidden = true;
  if (inside) {
    if (openedFrom && openedFrom !== document.body) openedFrom.focus({ preventScroll: true });
    else (document.activeElement as HTMLElement | null)?.blur();
  }
  openedFrom = null;
}
// Tabbing or clicking out of the menu closes it, without pulling focus back.
wk.addEventListener('focusout', (e) => {
  if (leaderOn && !wk.contains(e.relatedTarget as Node | null)) {
    openedFrom = null;
    closeLeader();
    echo('');
  }
});
/** Runs an item by its key. Any other key only closes the menu. */
export function pressLeader(k: string) {
  closeLeader();
  echo('');
  items.find(({ key }) => key === k)?.run();
}
wk.addEventListener('click', (e) => {
  const b = (e.target as Element).closest<HTMLElement>('[data-k]');
  if (b?.dataset.k) pressLeader(b.dataset.k);
});

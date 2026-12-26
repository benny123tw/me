// The window of the homepage: its three buttons, and its title bar, which drags it across the desk.
// It is loose only where there is a mouse and room (LOOSE_WINDOW). Elsewhere, and without this script,
// it stays in its slot and the buttons are only for show.
//
// src/lib/window.ts works out where it goes, and the transition in src/styles/terminal.css moves it.

import { LOOSE_WINDOW } from '../../lib/breakpoints';
import { boxOf, HOME, insetOf, pickUp, within, type Box, type Place } from '../../lib/window';
import { byId } from '../dom';
import { typeRun } from './shell';
import { vimOpen, vimRun } from './vim/commands';

const win = byId('win');
const slot = byId('slot');
const chrome = byId('chrome');
const lights = byId('lights');
const screen = byId('screen');
const sh = byId('sh');
const rollButton = byId('wroll');
const zoomButton = byId('wzoom');

/** px the pointer has to move before a press on the title bar is a drag. */
const SLACK = 4;

const loose = matchMedia(LOOSE_WINDOW);
let place: Place = HOME;

const slotBox = (): Box => slot.getBoundingClientRect();
const viewBox = (): Box => {
  const { clientWidth: right, clientHeight: bottom } = document.documentElement;
  return { left: 0, top: 0, right, bottom };
};
const deskBox = (): Box => ({
  ...viewBox(),
  bottom: document.body.getBoundingClientRect().bottom,
});

/** How tall the window is when it is rolled up: its title bar and its border. */
const barHeight = () => chrome.offsetHeight + win.offsetHeight - win.clientHeight;

/** Moves the window. `still` puts it there at once, for what follows the pointer or the page. */
function put(next: Place, still = false) {
  place = next;
  win.classList.toggle('still', still);
  win.classList.toggle('rolled', place.rolled);
  const at = slotBox();
  win.style.inset = loose.matches ? insetOf(boxOf(place, at, deskBox(), barHeight()), at) : '';
  // Rolled up, the terminal is out of sight, so Tab and screen readers skip it too.
  screen.inert = place.rolled;
  rollButton.setAttribute('aria-pressed', String(place.rolled));
  zoomButton.setAttribute('aria-pressed', String(place.zoomed));
}

/* Buttons */

/** While the window gets smaller, the prompt stays in view if it was at the bottom. */
let follow = false;
new ResizeObserver(() => {
  if (follow) sh.scrollTop = sh.scrollHeight;
}).observe(sh);

function zoom() {
  follow = sh.scrollHeight - sh.scrollTop - sh.clientHeight < 4;
  put({ ...place, zoomed: !place.zoomed, rolled: false });
}
function roll(rolled: boolean) {
  follow = false;
  put({ ...place, rolled });
  if (!rolled && !vimOpen()) byId('prompt').focus({ preventScroll: true });
}
/** Shows the terminal again, for what happens in it. */
export function unroll() {
  if (place.rolled) roll(false);
}

byId('wclose').addEventListener('click', () => {
  unroll();
  if (vimOpen()) vimRun('q');
  else void typeRun('exit');
});
rollButton.addEventListener('click', () => roll(!place.rolled));
zoomButton.addEventListener('click', zoom);
// Space and Enter press the focused button. The shell would take Space for the prompt.
lights.addEventListener('keydown', (e) => {
  if (e.key === ' ' || e.key === 'Enter') e.stopPropagation();
});
// Typing goes to the terminal, so it opens first.
addEventListener(
  'keydown',
  (e) => {
    if (!place.rolled || e.key.length !== 1 || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === ' ' && (e.target as Element).closest('a[href],button')) return;
    unroll();
  },
  { capture: true },
);

/* Title bar */

interface Drag {
  id: number;
  /** Where the pointer went down. */
  x: number;
  y: number;
  /** Where the window was then. Set once the pointer has moved far enough. */
  from?: Place;
}
let drag: Drag | null = null;

const onButton = (e: Event) => lights.contains(e.target as Node);

// The prompt keeps the focus, and no text is selected.
chrome.addEventListener('mousedown', (e) => {
  if (loose.matches) e.preventDefault();
});
chrome.addEventListener('dblclick', (e) => {
  if (!loose.matches || onButton(e)) return;
  if (place.rolled) unroll();
  else zoom();
});
chrome.addEventListener('pointerdown', (e) => {
  if (!loose.matches || drag || !e.isPrimary || e.button !== 0 || onButton(e)) return;
  drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
  chrome.setPointerCapture(e.pointerId);
});
chrome.addEventListener('pointermove', (e) => {
  if (e.pointerId !== drag?.id) return;
  const dx = e.clientX - drag.x;
  const dy = e.clientY - drag.y;
  if (!drag.from) {
    if (Math.hypot(dx, dy) < SLACK) return;
    follow = place.zoomed && sh.scrollHeight - sh.scrollTop - sh.clientHeight < 4;
    drag.from = pickUp(place, win.getBoundingClientRect(), slotBox(), drag.x);
    win.classList.add('held');
  }
  const { from } = drag;
  const to = { ...from, x: from.x + dx, y: from.y + dy };
  put(within(to, slotBox(), viewBox(), barHeight()), true);
});
function letGo(e: PointerEvent) {
  if (e.pointerId !== drag?.id) return;
  drag = null;
  win.classList.remove('held');
}
chrome.addEventListener('pointerup', letGo);
chrome.addEventListener('pointercancel', letGo);

/* The page */

function refit() {
  follow = false;
  lights.inert = !loose.matches;
  if (!loose.matches) {
    drag = null;
    win.classList.remove('held');
    put(HOME, true);
  } else if (place !== HOME) put(within(place, slotBox(), viewBox(), barHeight()), true);
}
loose.addEventListener('change', refit);
addEventListener('resize', refit);
refit();

// Tells visitors when an extension takes vim's keys.
//
// Vimium and similar extensions take j/k before the page sees them and scroll the buffer
// themselves, so the cursor never moves. The page can't see their keys, only scrolls it
// didn't cause: no input reached the page and vim didn't scroll in the last 1.5 s. Each
// such scroll adds its distance, and a notice shows once that passes about three of
// Vimium's 60px steps. Counting distance, not separate scrolls, still works when the keys
// are pressed without a pause. The window is generous because a busy or throttled page can
// fire its scroll events late.

import { byId } from '../../dom';

const vim = byId('vim');
/** When vim last scrolled a window, or resized it so that it may scroll. */
let lastOwnScroll = 0;
export function ownScroll() {
  lastOwnScroll = performance.now();
}
let lastInput = 0;
// A mouse button held down can scroll the page long after it went down (dragging the
// scrollbar), so nothing counts until it is let go.
let mouseHeld = false;
// Touch scrolling coasts on after the finger lifts, and Vimium doesn't run on phones or
// tablets, so a touch turns the check off.
let touched = false;
let oddPx = 0;
let hinted = false;
const opts = { capture: true, passive: true };
for (const ev of ['keydown', 'wheel', 'resize', 'pointerdown', 'pointerup', 'pointercancel'])
  addEventListener(ev, () => (lastInput = performance.now()), opts);
addEventListener('pointerdown', (e) => e.pointerType === 'mouse' && (mouseHeld = true), opts);
// No pointerup when the button is let go outside the window: the next move tells.
addEventListener('pointermove', (e) => e.buttons || (mouseHeld = false), opts);
addEventListener('pointerup', () => (mouseHeld = false), opts);
addEventListener('touchstart', () => (touched = true), opts);
// Fonts arriving late reflow the buffer, which can move its scroll position.
document.fonts.addEventListener('loadingdone', ownScroll);
const ntf = byId('ntf');
byId('ntfx').addEventListener('click', () => (ntf.hidden = true));
// A key that reaches the page means the extension let it through: the notice has done its job.
addEventListener('keydown', () => (ntf.hidden = true), opts);
function watchScroll(el: HTMLElement) {
  let top = el.scrollTop;
  el.addEventListener(
    'scroll',
    () => {
      const moved = Math.abs(el.scrollTop - top);
      top = el.scrollTop;
      const now = performance.now();
      if (hinted || touched || mouseHeld || vim.hidden) return;
      if (now - lastInput < 1500 || now - lastOwnScroll < 1500) return;
      oddPx += moved;
      if (oddPx < 180) return;
      hinted = true;
      ntf.hidden = false;
    },
    { passive: true },
  );
}
watchScroll(byId('buf'));
watchScroll(byId('split'));

// Client side of the terminal homepage: a small shell, and a read-only vim that `vim .` opens.
//
// shell.ts opens vim, and vim calls back here when it closes. In vim/, windows.ts and buffer.ts draw,
// and keys.ts starts everything from a key or a click.

import { byId } from '../dom';
import { drawChips } from './chips';
import { playIntro } from './intro';
import './links';
import { hideShell, showShell } from './shell';
import { hashToFile } from './site';
import { openFile } from './vim/buffer';
import { enterVim, exitVim, onVimToggle, vimOpen } from './vim/commands';
import './vim/keys';
import { file } from './vim/windows';
import { unroll } from './window';

onVimToggle((open, ms) => {
  unroll();
  if (open) hideShell();
  else showShell(ms);
  drawChips();
});

addEventListener('hashchange', () => {
  const h = location.hash.slice(1);
  const f = hashToFile(h);
  if (f) {
    if (!vimOpen()) enterVim(f, false);
    else if (f !== file) openFile(f);
  } else if (!h && vimOpen()) exitVim();
});

const clockFmt = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Taipei',
  hour: '2-digit',
  minute: '2-digit',
});
const tickClock = () => (byId('clk').textContent = `Taipei ${clockFmt.format(new Date())}`);
tickClock();
setInterval(tickClock, 15000);

document.querySelector('.ssr')?.remove();
drawChips();
void playIntro();
document.documentElement.classList.remove('boot', 'deep');
byId('prompt').focus({ preventScroll: true });

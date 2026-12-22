// What the shell does on its own when the page opens: it types two commands, then says hello. A link
// to a file, or to the rain, opens that instead.

import { runBtn } from '../../lib/commands';
import { byId } from '../dom';
import { busy, log, shell, shellHistory, typeOut } from './shell';
import { hashToFile, reduce, wait } from './site';

const INTRO = ['whoami', 'ls'];
const prompt = byId<HTMLInputElement>('prompt');
const deep = hashToFile(location.hash.slice(1));
/** /rain in a browser ends up here. */
const wet = location.hash === '#rain';
let skip = Boolean(deep) || wet || reduce();

prompt.addEventListener(
  'keydown',
  () => {
    // The visitor started typing during the intro: drop the half-typed intro command so their
    // first key lands in an empty prompt.
    if (!skip && busy) prompt.value = '';
    skip = true;
  },
  { once: true },
);

export async function playIntro() {
  for (const [i, c] of INTRO.entries()) {
    // Without anything to wait for, all of this runs before the first paint.
    if (!skip) await typeOut(c, { before: i ? 0 : 450, each: 55, after: 180, stopped: () => skip });
    shell(c);
    if (!skip) await wait(350);
  }
  shellHistory.clear();
  log(
    null,
    `<span class="dim">New here? Click a command, or type one.</span>\n${runBtn('vim .', true)}${runBtn('cat about.md')}${runBtn('fetch')}${runBtn('git log')}${runBtn('mail')}${runBtn('help')}`,
  );
  if (deep) shell(`vim ${deep === 'README.md' ? '.' : deep}`);
  if (wet) shell('rain');
}

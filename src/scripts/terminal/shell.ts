// The shell: its prompt, its log and the commands that need the page. The rest of the commands are in
// src/lib/commands.ts.

import {
  err,
  fail,
  FISH,
  fullPath,
  isPdf,
  pageOf,
  PDF,
  refusePdf,
  runBtn,
  runCommand,
  shellCommands,
} from '../../lib/commands';
import { editLine, sleepMs, words, type Vars } from '../../lib/fish';
import { History } from '../../lib/history';
import { esc } from '../../lib/html';
import { chevron } from '../../lib/icons';
import {
  completeLine,
  ghostText,
  HOME_DIR,
  listDir,
  resolveDir,
  took,
  type Cwd,
} from '../../lib/shell';
import { byId, restartAnimation } from '../dom';
import { copy, copyMail, FILE_NAMES, PATHS, reduce, resolve, site, wait } from './site';
import { enterVim, exitVim, vimOpen, vimRun } from './vim/commands';

const sh = byId('sh');
const hist = byId('hist');
const promptIn = byId<HTMLInputElement>('prompt');
const pf = byId<HTMLFormElement>('pf');
const ghost = byId('ghost');
const cwdEl = byId('cwd');
const codeEl = byId('code');
const tookEl = byId('took');
const nowEl = byId('now');
const rp = byId('rp');
const title = byId('title');

export const shellHistory = new History();
/** While a command is being typed for the visitor, or `sleep` runs. */
export let busy = false;
let cwd: Cwd = '~';
/** The last command's exit code: the next prompt's ❯ is red unless it is 0. */
let lastStatus = 0;

const vars: Vars = new Map([
  ['EDITOR', ['nvim']],
  ['HOME', [HOME_DIR]],
  ['SHELL', ['/usr/bin/fish']],
  ['USER', ['benny']],
  ['version', [FISH]],
]);

const SHCMDS = [
  'help',
  'whoami',
  'ls',
  ...(site.notes.length ? ['ls notes'] : []),
  'ls work',
  'cat README.md',
  'cat about.md',
  'cat contact.md',
  'ls -a',
  'cat ~/.config/fish/config.fish',
  'vim .',
  'vim README.md',
  'fetch',
  'curl bennyyen.com',
  'git log',
  'man benny',
  ...(site.resume ? ['resume', `open ${PDF}`] : []),
  'mail',
  'copy',
  'date',
  'clear',
  'history',
  'pwd',
  'set',
  'echo $status',
  'type vim',
  'sleep 3',
];
const absDir = (input: string) => resolveDir(cwd, input, PATHS);

function hiCmd(v: string, sug = ''): string {
  const [, lead = '', w = '', rest = ''] = /^(\s*)(\S*)(.*)$/s.exec(v) ?? [];
  const cls = !w
    ? ''
    : NAMES.includes(w)
      ? 'c-ok'
      : NAMES.some((n) => n.startsWith(w))
        ? ''
        : 'c-bad';
  return (
    esc(lead) +
    (w ? `<span class="${cls}">${esc(w)}</span>` : '') +
    (rest ? `<span class="c-arg">${esc(rest)}</span>` : '') +
    (sug ? `<span class="c-sg">${esc(sug)}</span>` : '')
  );
}

const complete = (v: string) => completeLine(v, { commands: COMMANDS, cwd, files: PATHS });

function suggestion(v: string): string {
  if (busy) return '';
  return ghostText(
    v,
    [...shellHistory.lines].reverse().concat(complete(v), cwd === '~' ? SHCMDS : []),
  );
}

function renderGhost() {
  const v = promptIn.value;
  ghost.innerHTML = hiCmd(v, promptIn.selectionStart === v.length ? suggestion(v) : '');
}

/** Prints a few boot lines, wipes the screen in yellow and opens the graphical session, /profile. */
function startx(c: string) {
  const lines = [
    'xinit: starting graphical session…',
    'loading profile.ts … ok',
    `loading work/ (${listDir('~/work', PATHS).length} entries) … ok`,
    'loading path/ … ok',
  ];
  const go = () => {
    try {
      sessionStorage.setItem('startx', '1');
    } catch {
      // Without session storage the profile page just skips its startx welcome.
    }
    location.href = '/profile';
  };
  if (reduce()) {
    print(c, `<span class="dim">${lines.join('\n')}</span>`);
    go();
    return;
  }
  print(c, '<span class="dim boot"></span>');
  const out = hist.lastElementChild?.querySelector('.boot');
  lines.forEach((l, i) =>
    setTimeout(() => {
      if (out) out.textContent += (i ? '\n' : '') + l;
      sh.scrollTop = sh.scrollHeight;
    }, i * 140),
  );
  setTimeout(() => document.body.classList.add('xwipe'), lines.length * 140 + 120);
  setTimeout(go, lines.length * 140 + 520);
}

/** The time in the prompt is when it was drawn, on my clock. */
const nowFmt = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Taipei', timeStyle: 'medium' });
const stamp = () => (nowEl.textContent = nowFmt.format(new Date()));
stamp();

/** Adds to the log without running anything, so the prompt keeps its status. */
export function log(cmdText: string | null, html = '') {
  const d = document.createElement('div');
  d.className = 'blk';
  d.innerHTML =
    (cmdText === null
      ? ''
      : `<div class="pl"><span class="ch${lastStatus ? ' bad' : ''}">${chevron}</span><span>${hiCmd(cmdText)}</span></div>`) +
    (html ? `<div class="out">${html}</div>` : '');
  hist.append(d);
  stamp();
  sh.scrollTop = sh.scrollHeight;
}

/** Updates the prompt after a command: its exit code, and its time once that is long enough. */
function settle(code = 0, ms = 0) {
  const time = took(ms);
  lastStatus = code;
  pf.dataset.status = code ? 'bad' : 'ok';
  pf.dataset.dir = cwd === '~' ? 'home' : 'folder';
  pf.toggleAttribute('data-slow', time !== '');
  // The log is a live region: setting the same text again would make screen readers repeat it.
  // Narrow screens hide the <i>, which shortens the parents as Tide does: ~/.c/f/conf.d.
  if (cwdEl.textContent !== cwd)
    cwdEl.innerHTML = cwd.replace(/(\/\.?.)([^/]*)(?=\/)/g, '$1<i>$2</i>');
  // Tide names the signal that stopped a command.
  codeEl.textContent = code === 130 ? 'INT' : String(code);
  tookEl.textContent = time;
  stamp();
  if (!vimOpen()) title.textContent = `benny@bennyyen.com: ${cwd}`;
  restartAnimation(rp, 'in');
}

/** Logs a command with its output, and ends it with an exit code. */
function print(cmdText: string, html = '', code = 0) {
  log(cmdText, html);
  settle(code);
}

/** Set while `sleep` runs: ends it early, as Ctrl+C does. */
let interrupt: (() => void) | null = null;

/** Waits with the prompt hidden, as a terminal does while a command runs. */
function sleep(ms: number) {
  const from = performance.now();
  const end = (code: number) => {
    clearTimeout(timer);
    interrupt = null;
    busy = false;
    pf.classList.remove('wait');
    settle(code, performance.now() - from);
    renderGhost();
  };
  const timer = setTimeout(() => end(0), ms);
  interrupt = () => {
    log(null, '^C');
    end(130);
  };
  busy = true;
  pf.classList.add('wait');
}

const COMMANDS = shellCommands(site, {
  vim({ line, name, arg }) {
    // A directory opens its first file, with the tree beside it.
    const dir = absDir(arg);
    if (dir && dir !== '~') {
      const inside = FILE_NAMES.filter((x) => `~/${x}`.startsWith(`${dir}/`));
      const [first] = listDir(dir, PATHS);
      print(line);
      enterVim(inside.find((x) => `~/${x}` === `${dir}/${first}`) ?? inside[0], true);
      return;
    }
    if (isPdf(arg, site)) return refusePdf(name);
    const home = !arg || arg === '.';
    const f = home ? 'README.md' : resolve(arg, cwd);
    if (!f) return fail(`"${esc(arg)}" [New] — this homepage is readonly. Try ${runBtn('vim .')}`);
    print(line);
    enterVim(f, home);
  },
  open({ line, arg }) {
    if (isPdf(arg, site) || (site.resume && arg === 'resume')) {
      print(line);
      location.assign(arg === 'resume' ? '/resume' : `/${PDF}`);
      return;
    }
    const f = arg && resolve(arg, cwd);
    if (!f) return fail(arg ? `open: ${esc(arg)}: No such file` : 'open: which file?');
    print(line);
    const page = pageOf(f);
    if (page) location.assign(page);
    else enterVim(f, false);
  },
  copy({ line }) {
    void copyMail().then((ok) => {
      if (ok) print(line, `<span class="ok">✓ ${site.email} copied to clipboard</span>`);
      else print(line, err(`Copy is unavailable here. The address is ${site.email}`), 1);
    });
  },
  sleep({ line, arg }) {
    const ms = sleepMs(arg);
    if (ms === null) return fail(`sleep: invalid time interval: ${esc(arg)}`);
    if (ms > 10_000) return fail('sleep: this homepage waits 10 seconds at most');
    log(line);
    sleep(ms);
  },
  clear() {
    hist.innerHTML = '';
    settle();
  },
  cd({ arg }) {
    const dir = absDir(arg || '~');
    if (!dir) return fail(`cd: The directory '${esc(arg)}' does not exist`);
    cwd = dir;
    return { html: '' };
  },
  startx({ line }) {
    startx(line);
  },
  rain() {
    dispatchEvent(new Event('desk:rain'));
    return {
      html: `<span class="dim">${reduce() ? 'rain: reduced motion is on, so the desk stays calm.' : 'Rain on the desk. Look outside the window.'}</span>`,
    };
  },
});
const NAMES = COMMANDS.flatMap(({ names }) => names);

export function shell(raw: string) {
  const line = raw.trim().replace(/\s+/g, ' ');
  if (!line) {
    log('');
    return;
  }
  vars.set('PWD', [fullPath(cwd)]).set('status', [String(lastStatus)]);
  const [name = '', ...args] = words(raw, vars);
  if (line !== 'history') shellHistory.add(line);
  else shellHistory.toEnd();
  const output = runCommand({
    line,
    name,
    args,
    site,
    cwd,
    vars,
    history: shellHistory.lines,
    commands: COMMANDS,
  });
  if (output) print(line, output.html, output.code);
}

pf.addEventListener('submit', (e) => {
  e.preventDefault();
  if (interrupt) return;
  const v = promptIn.value;
  promptIn.value = '';
  renderGhost();
  shell(v);
});
for (const ev of ['input', 'keyup', 'click']) promptIn.addEventListener(ev, renderGhost);

/** What Ctrl+U or Ctrl+K last cut, for Ctrl+Y. */
let cut = '';
promptIn.addEventListener('keydown', (e) => {
  if (e.ctrlKey && !e.altKey && !e.shiftKey && !e.metaKey && /^[uky]$/.test(e.key)) {
    // In some browsers these view the source, open a search or redo.
    e.preventDefault();
    const { selectionStart, selectionEnd, value: line } = promptIn;
    const end = line.length;
    const next = editLine(e.key as 'u' | 'k' | 'y', {
      line,
      from: selectionStart ?? end,
      to: selectionEnd ?? end,
      cut,
    });
    cut = next.cut;
    promptIn.value = next.line;
    promptIn.setSelectionRange(next.from, next.to);
    renderGhost();
    return;
  }
  if (interrupt) {
    if (e.key === 'c' && e.ctrlKey) {
      e.preventDefault();
      interrupt();
    }
    return;
  }
  if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
    const line = e.key === 'ArrowUp' ? shellHistory.older() : shellHistory.newer();
    if (line === undefined) return;
    e.preventDefault();
    promptIn.value = line;
  } else if (e.key === 'Escape') {
    // Let keyboard users leave the prompt; Tab then moves on through the page.
    promptIn.blur();
  } else if (e.key === 'Tab' && !e.shiftKey && promptIn.value) {
    e.preventDefault();
    const v = promptIn.value;
    const m = complete(v);
    if (m.length === 1) promptIn.value = m[0] + (m[0].endsWith('/') ? '' : ' ');
    else if (m.length > 1) {
      let p = m[0];
      for (const x of m) while (!x.startsWith(p)) p = p.slice(0, -1);
      if (p.length > v.length) promptIn.value = p;
      else
        log(
          v,
          m
            .map((x) => `<span class="c-arg">${esc(x.slice(x.lastIndexOf(' ') + 1))}</span>`)
            .join('  '),
        );
    } else {
      const sg = suggestion(v);
      if (sg) promptIn.value = v + sg;
    }
    renderGhost();
  } else if (
    (e.key === 'ArrowRight' || e.key === 'End') &&
    promptIn.selectionStart === promptIn.value.length
  ) {
    const sg = suggestion(promptIn.value);
    if (sg) {
      e.preventDefault();
      promptIn.value += sg;
      renderGhost();
    }
  } else if (e.key === 'l' && e.ctrlKey) {
    e.preventDefault();
    hist.innerHTML = '';
  } else if (e.key === 'c' && e.ctrlKey && !getSelection()?.toString()) {
    e.preventDefault();
    log(`${promptIn.value}^C`);
    promptIn.value = '';
    renderGhost();
  }
});

interface Typing {
  /** Milliseconds before the first letter, after each letter and after the last one. */
  before?: number;
  each: number;
  after: number;
  /** Once true, typing ends early and the prompt keeps what is in it. */
  stopped?: () => boolean;
}
/** Types a command into the prompt letter by letter. The caller runs it. */
export async function typeOut(c: string, { before, each, after, stopped }: Typing) {
  busy = true;
  promptIn.value = '';
  if (before) await wait(before);
  for (const letter of c) {
    if (stopped?.()) break;
    promptIn.value += letter;
    renderGhost();
    await wait(each);
  }
  if (!stopped?.()) await wait(after);
  if (!stopped?.()) promptIn.value = '';
  busy = false;
  renderGhost();
}

/** Types a command and runs it, for a click. */
export async function typeRun(c: string) {
  if (busy) return;
  await typeOut(c, reduce() ? { each: 0, after: 0 } : { each: 28, after: 120 });
  shell(c);
  if (!vimOpen()) promptIn.focus({ preventScroll: true });
}

document.addEventListener('click', (e) => {
  const b = (e.target as Element).closest<HTMLElement>('[data-run]');
  if (!b) return;
  e.preventDefault();
  const c = b.dataset.run ?? '';
  if (vimOpen()) {
    if (c === 'mail') {
      vimRun('mail');
      return;
    }
    exitVim();
  }
  void typeRun(c);
});

sh.addEventListener('click', (e) => {
  const t = e.target as Element;
  const a = t.closest<HTMLElement>('a[data-file],a[data-cmd],a[data-href]');
  if (a) {
    e.preventDefault();
    if (a.dataset.file) void typeRun(`vim ${a.dataset.file}`);
    else if (a.dataset.cmd) void typeRun(a.dataset.cmd === 'cp email' ? 'copy' : a.dataset.cmd);
    else if (a.dataset.href) location.assign(a.dataset.href);
    return;
  }
  const copied = t.closest<HTMLElement>('[data-copy]')?.dataset.copy;
  if (copied) {
    void copy(copied).then((ok) =>
      log(
        null,
        ok
          ? '<span class="ok">✓ copied. Paste it in your terminal.</span>'
          : err(`Copy is unavailable here. Type ${esc(copied)}`),
      ),
    );
    return;
  }
  if (copied === '') {
    void copyMail().then((ok) => {
      if (ok) print('copy', '<span class="ok">✓ copied</span>');
      else print('copy', err('Copy is unavailable here.'), 1);
    });
    return;
  }
  if (!t.closest('button,a') && !getSelection()?.toString())
    promptIn.focus({ preventScroll: true });
});

// Typing anywhere on the page goes to the prompt.
addEventListener('keydown', (e) => {
  if (vimOpen() || document.activeElement === promptIn) return;
  if (e.key.length !== 1 || e.ctrlKey || e.metaKey || e.altKey) return;
  if ((e.target as Element).closest('input,textarea')) return;
  promptIn.focus({ preventScroll: true });
});

export function hideShell() {
  sh.hidden = true;
  promptIn.blur();
}
/** Comes back from a program that ran for some time. */
export function showShell(ms: number) {
  sh.hidden = false;
  restartAnimation(sh, 'alt');
  // Like a real shell, the prompt says how long vim was open.
  settle(0, ms);
  sh.scrollTop = sh.scrollHeight;
  promptIn.focus({ preventScroll: true });
}

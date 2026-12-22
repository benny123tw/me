// Client side of the terminal homepage: a small shell, and a read-only vim that `vim .` opens.
// The file contents are built at build time (src/lib/terminal.ts) and read from #terminal-data.

import { editLine, set, sleepMs, words, type Vars } from '../lib/fish';
import { esc } from '../lib/html';
import { chevron, external } from '../lib/icons';
import {
  completeLine,
  curlTarget,
  fileToHash,
  fuzzy,
  ghostText,
  hashToFile as fileForHash,
  HOME_DIR,
  listDir,
  resolveDir,
  resolveFile,
  took,
  vimMatches,
  type Cwd,
} from '../lib/shell';
import type { Line, TerminalData } from '../lib/terminal';

type Win = 'tree' | 'buf' | 'split';
type Mode = 'NORMAL' | 'COMMAND' | 'SEARCH' | 'WINDOW' | 'TREE' | 'FIND';
interface BufLine extends Line {
  tilde?: boolean;
  txt?: string;
}

function byId<T extends HTMLElement = HTMLElement>(id: string): T {
  const node = document.getElementById(id);
  if (!node) throw new Error(`#${id} is missing`);
  return node as T;
}

const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const data = JSON.parse(byId('terminal-data').textContent ?? '{}') as TerminalData;
const { files: FILES, notes: NOTES, email: EMAIL, views } = data;
const FILE_NAMES = Object.keys(FILES);
/** The résumé is a page and a PDF, so the shell lists it but vim has no such file. */
const PDF = 'resume.pdf';
const CURL = 'curl bennyyen.com';
const PATHS = data.resume ? [...FILE_NAMES, PDF] : FILE_NAMES;
const isPdf = (path: string) => data.resume && /^(?:~\/|\.\/|\.\.\/)?resume\.pdf$/.test(path);

/* ================= files ================= */

const resolve = (input: string, from?: Cwd) => resolveFile(FILE_NAMES, input, from);
const hashToFile = (h: string) => fileForHash(FILE_NAMES, h);
function setHash(h: string) {
  history.replaceState(null, '', h ? `#${h}` : location.pathname + location.search);
}

const mailView = (note = '') =>
  `${note ? `<p class="ok">${note}</p>` : ''}<h2>Say hello</h2><p class="dim">Email is the best way to reach me.</p><p class="mailx">${EMAIL}</p><p><button class="btn" type="button" data-copy>Copy address</button><a class="btn g" href="mailto:${EMAIL}">Open mail app</a><a class="btn g" href="${data.github}">GitHub${external}</a></p>`;

const resumeView = (note = '') =>
  `${note ? `<p class="err">${note}</p>` : ''}<h2>Résumé</h2><p class="dim">One page, to read here or to keep.</p><p><a class="btn" href="/resume">Read it</a><a class="btn g" href="/${PDF}" download="Benny-Yen-Resume.pdf">Download PDF</a></p>`;

async function copy(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}
const copyMail = () => copy(EMAIL);

/* ================= shell ================= */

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

let shellHist: string[] = [];
let shellHistIndex = 0;
let busy = false;
let cwd: Cwd = '~';
/** The last command's exit code: the next prompt's ❯ is red unless it is 0. */
let lastStatus = 0;

const FISH = '4.7.1';
const vars: Vars = new Map([
  ['EDITOR', ['nvim']],
  ['HOME', [HOME_DIR]],
  ['SHELL', ['/usr/bin/fish']],
  ['USER', ['benny']],
  ['version', [FISH]],
]);

const NAMES = [
  'help',
  'whoami',
  'ls',
  'll',
  'tree',
  'cat',
  'less',
  'bat',
  'vim',
  'nvim',
  'vi',
  'fetch',
  'neofetch',
  'fastfetch',
  'curl',
  'git',
  'man',
  ...(data.resume ? ['resume'] : []),
  'open',
  'mail',
  'contact',
  'copy',
  'cp',
  'pbcopy',
  'date',
  'pwd',
  'echo',
  'set',
  'fish',
  'type',
  'which',
  'sleep',
  'true',
  'false',
  'history',
  'clear',
  'cls',
  'cd',
  'startx',
  'sudo',
  'exit',
  'logout',
  'rm',
  'emacs',
  'nano',
  'rain',
];
const PATHCMDS = ['cat', 'less', 'bat', 'vim', 'nvim', 'vi', 'ls', 'll', 'cd', 'open'];
const SHCMDS = [
  'help',
  'whoami',
  'ls',
  ...(NOTES.length ? ['ls notes'] : []),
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
  ...(data.resume ? ['resume', `open ${PDF}`] : []),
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
const BUILTINS = ['cd', 'echo', 'exit', 'false', 'history', 'pwd', 'set', 'true', 'type'];

const runBtn = (c: string, key = false) =>
  `<button type="button" class="run${key ? ' k' : ''}" data-run="${esc(c)}">${esc(c)}</button>`;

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

const complete = (v: string) =>
  completeLine(v, { names: NAMES, pathCmds: PATHCMDS, cwd, files: PATHS });

function suggestion(v: string): string {
  if (busy) return '';
  return ghostText(v, [...shellHist].reverse().concat(complete(v), cwd === '~' ? SHCMDS : []));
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
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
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
function log(cmdText: string | null, html = '') {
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
  if (!vimOn) title.textContent = `benny@bennyyen.com: ${cwd}`;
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

/** A path from home, as a command on a button writes it. */
const typed = (path: string) => (path.startsWith('.') ? `~/${path}` : path);
const lsBtn = (path: string) => {
  const dir = path.endsWith('/');
  const name = path.replace(/\/$/, '');
  return `<button type="button" class="${dir ? 'd' : 'f'}" data-run="${dir ? 'ls' : path === PDF ? 'open' : 'cat'} ${typed(name)}">${name.slice(name.lastIndexOf('/') + 1)}${dir ? '/' : ''}</button>`;
};

function lsHtml(arg: string, all: boolean): string | null {
  const dir = absDir(arg);
  if (!dir) return null;
  if (dir === '~/notes')
    return `<div class="lsn">${NOTES.map((n) => `<div><span class="dim">${n.date}</span>${lsBtn(`notes/${n.file}`)}<em lang="${n.lang}">${esc(n.title)}</em></div>`).join('')}</div><span class="dim">${NOTES.length === 1 ? '1 note' : `${NOTES.length} notes, newest first`}</span>`;
  const list = listDir(dir, PATHS, all);
  return `<div class="lsx">${list.map((f) => lsBtn(`${dir}/${f}`.slice(2))).join('')}</div>`;
}

/** A note's own page, or null for any other file. */
const pageOf = (f: string) => (f.startsWith('notes/') ? `/${f.replace(/\.md$/, '')}` : null);

function catHtml(f: string) {
  const page = pageOf(f);
  return `<div class="cat">${FILES[f].map((l) => `<div>${l.h || '&nbsp;'}</div>`).join('')}</div><p class="dim tail">${page ? `<a class="run k" href="${page}">Read it on its own page</a>` : 'Read it in vim: '}${runBtn(`vim ${typed(f)}`)}</p>`;
}

/** The hidden `rain`, and what `curl bennyyen.com/rain` does here. */
function rain(c: string) {
  print(
    c,
    reduce
      ? '<span class="dim">rain: reduced motion is on, so the desk stays calm.</span>'
      : '<span class="dim">Rain on the desk. Look outside the window.</span>',
  );
  dispatchEvent(new Event('desk:rain'));
}

/** The real thing answers curl with text (src/lib/curl.ts). Here only my own address resolves. */
function curl(c: string, args: string[]) {
  const target = curlTarget(args);
  if (!target) {
    print(c, `<span class="err">curl: (2) no URL specified</span>  ${runBtn(CURL)}`, 2);
    return;
  }
  const { host, path } = target;
  if (!/^(?:www\.)?bennyyen\.com$/.test(host)) {
    print(
      c,
      `<span class="err">curl: (6) Could not resolve host: ${esc(host)}</span>\n<span class="dim">Only my own site is reachable from here.</span> ${runBtn(CURL)}`,
      6,
    );
    return;
  }
  const card = (html: string) =>
    print(
      c,
      `<div class="ansi" tabindex="0">${html}</div><p class="dim tail">It works in your own terminal too. <button type="button" class="run k" data-copy="${esc(CURL + (path === '/' ? '' : path))}">Copy the command</button></p>`,
    );
  if (path === '/') card(views.curl);
  else if (path === '/work') card(views.curlWork);
  else if (path === '/fish') print(c, catHtml('.config/fish/config.fish'));
  else if (path === '/rain') rain(c);
  else
    print(
      c,
      `<span class="err">curl: (22) The requested URL returned error: 404</span>  ${runBtn(CURL)}`,
      22,
    );
}

function shell(raw: string) {
  const c = raw.trim().replace(/\s+/g, ' ');
  if (!c) {
    log('');
    return;
  }
  vars.set('PWD', [cwd.replace('~', HOME_DIR)]).set('status', [String(lastStatus)]);
  const [h = '', ...r] = words(raw, vars);
  const a = r.join(' ');
  if (c !== 'history') shellHist.push(c);
  shellHistIndex = shellHist.length;
  switch (h) {
    case 'help':
      print(
        c,
        `<span class="dim">Click a command or type it.</span>\n${['whoami', 'ls', 'ls -a', 'cat about.md', 'vim .', 'fetch', 'curl bennyyen.com', 'git log', 'man benny', ...(data.resume ? ['resume'] : []), 'mail', 'date', 'sleep 3', 'clear'].map((x) => runBtn(x, x === 'vim .')).join('')}\n<span class="dim">Tab completes · → accepts the grey suggestion · ↑ ↓ walk history · cd work to move around.\nIt’s fish, so set, type and $status work too. ls -a shows hidden files: my own setup is in ~/.config/fish.\nCtrl+C stops sleep. Ctrl+U clears the line up to the cursor, Ctrl+K clears the rest, and Ctrl+Y puts it back.\nA few commands are not listed here. The man page gives one away.</span>`,
      );
      return;
    case 'whoami':
      print(c, views.whoami);
      return;
    case 'ls':
    case 'll':
    case 'tree': {
      const flags = r.filter((x) => x.startsWith('-'));
      const dir = r.filter((x) => !x.startsWith('-')).join(' ');
      const all = flags.some((x) => x === '--all' || /^-\w*[aA]/.test(x));
      const o = lsHtml(dir, all);
      print(
        c,
        o ?? `<span class="err">ls: ${esc(dir)}: No such file or directory</span>`,
        o ? 0 : 1,
      );
      return;
    }
    case 'cat':
    case 'less':
    case 'bat': {
      if (isPdf(a)) {
        print(c, resumeView(`${h}: ${PDF} is a PDF, not text.`), 1);
        return;
      }
      if (a && absDir(a)) {
        print(c, `<span class="err">cat: ${esc(a)}: Is a directory</span>`, 1);
        return;
      }
      const f = resolve(a, cwd);
      print(
        c,
        f ? catHtml(f) : `<span class="err">cat: ${esc(a)}: No such file or directory</span>`,
        f ? 0 : 1,
      );
      return;
    }
    case 'vim':
    case 'nvim':
    case 'vi': {
      // A directory opens its first file, with the tree beside it.
      const dir = absDir(a);
      if (dir && dir !== '~') {
        const inside = FILE_NAMES.filter((x) => `~/${x}`.startsWith(`${dir}/`));
        const [first] = listDir(dir, PATHS);
        print(c);
        enterVim(inside.find((x) => `~/${x}` === `${dir}/${first}`) ?? inside[0], true);
        return;
      }
      if (isPdf(a)) {
        print(c, resumeView(`${h}: ${PDF} is a PDF, not text.`), 1);
        return;
      }
      const f = !a || a === '.' ? 'README.md' : resolve(a, cwd);
      if (!f) {
        print(
          c,
          `<span class="err">"${esc(a)}" [New] — this homepage is readonly. Try ${runBtn('vim .')}</span>`,
          1,
        );
        return;
      }
      print(c);
      enterVim(f, !a || a === '.');
      return;
    }
    case 'resume':
      if (!data.resume) break;
      print(c, resumeView());
      return;
    case 'open': {
      if (isPdf(a) || (data.resume && a === 'resume')) {
        print(c);
        location.assign(a === 'resume' ? '/resume' : `/${PDF}`);
        return;
      }
      const f = a && resolve(a, cwd);
      if (!f) {
        print(
          c,
          `<span class="err">${a ? `open: ${esc(a)}: No such file` : 'open: which file?'}</span>`,
          1,
        );
        return;
      }
      print(c);
      const page = pageOf(f);
      if (page) location.assign(page);
      else enterVim(f, false);
      return;
    }
    case 'fetch':
      print(c, views.fetch);
      return;
    // Not listed anywhere: the site reports on itself, for whoever tries the real command.
    case 'neofetch':
    case 'fastfetch':
      print(c, views.neofetch);
      return;
    case 'git':
      print(
        c,
        a.startsWith('log')
          ? views.log
          : `<span class="err">git: '${esc(a)}' is not available here. Try git log</span>`,
        a.startsWith('log') ? 0 : 1,
      );
      return;
    case 'man':
      print(
        c,
        !a || a === 'benny' ? views.man : `<span class="err">No manual entry for ${esc(a)}</span>`,
        !a || a === 'benny' ? 0 : 1,
      );
      return;
    case 'mail':
    case 'contact':
      print(c, mailView());
      return;
    case 'copy':
    case 'cp':
    case 'pbcopy':
      void copyMail().then((ok) =>
        print(
          c,
          ok
            ? `<span class="ok">✓ ${EMAIL} copied to clipboard</span>`
            : `<span class="err">Copy is unavailable here. The address is ${EMAIL}</span>`,
          ok ? 0 : 1,
        ),
      );
      return;
    case 'date':
      print(
        c,
        `${new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Taipei', dateStyle: 'full', timeStyle: 'short' }).format(new Date())} (Taipei)`,
      );
      return;
    case 'pwd':
      print(c, cwd.replace('~', HOME_DIR));
      return;
    case 'echo':
      print(c, esc(a));
      return;
    case 'set': {
      const { out, code } = set(r, vars);
      print(c, code ? `<span class="err">${esc(out)}</span>` : esc(out), code);
      return;
    }
    case 'fish':
      print(
        c,
        /^(?:-v|--version)$/.test(a)
          ? `fish, version ${FISH}`
          : `Welcome to fish, the friendly interactive shell\nType ${runBtn('help')} for instructions on how to use fish`,
      );
      return;
    case 'type':
    case 'which': {
      const known = NAMES.includes(a);
      const missing =
        h === 'type' ? `<span class="err">type: Could not find '${esc(a)}'</span>` : '';
      print(
        c,
        !known
          ? missing
          : h === 'type'
            ? `${a} is ${BUILTINS.includes(a) ? 'a builtin' : `/usr/bin/${a}`}`
            : `/usr/bin/${a}`,
        known ? 0 : 1,
      );
      return;
    }
    case 'sleep': {
      const ms = sleepMs(a);
      if (ms === null || ms > 10_000) {
        print(
          c,
          `<span class="err">sleep: ${ms === null ? `invalid time interval: ${esc(a)}` : 'this homepage waits 10 seconds at most'}</span>`,
          1,
        );
        return;
      }
      log(c);
      sleep(ms);
      return;
    }
    case 'true':
    case 'false':
      print(c, '', h === 'true' ? 0 : 1);
      return;
    case 'history':
      print(
        c,
        shellHist.map((x, i) => `${String(i + 1).padStart(4)}  ${esc(x)}`).join('\n') ||
          '<span class="dim">(empty)</span>',
      );
      return;
    case 'clear':
    case 'cls':
      hist.innerHTML = '';
      settle();
      return;
    case 'cd': {
      const t = absDir(a || '~');
      if (!t) {
        print(c, `<span class="err">cd: The directory '${esc(a)}' does not exist</span>`, 1);
        return;
      }
      log(c);
      cwd = t;
      settle();
      return;
    }
    case 'startx':
      startx(c);
      return;
    case 'sudo':
      print(
        c,
        a === 'hire benny'
          ? `<span class="ok">[sudo] password for recruiter: not needed ✓</span>\n${mailView()}`
          : '<span class="err">benny is not in the sudoers file. This incident will be reported.</span>',
        a === 'hire benny' ? 0 : 1,
      );
      return;
    case 'rm':
      print(
        c,
        '<span class="err">rm: refusing to remove anything from a homepage. Nice try.</span>',
        1,
      );
      return;
    case 'exit':
    case 'logout':
      print(c, `<span class="dim">There's no leaving. But you can ${runBtn('mail')}</span>`);
      return;
    case 'rain':
      rain(c);
      return;
    case 'curl':
      curl(c, r);
      return;
    case 'emacs':
    case 'nano':
      print(
        c,
        `<span class="dim">${h}? Bold choice. This machine only has vim. ${runBtn('vim .', true)}</span>`,
        127,
      );
      return;
  }
  if (!h) print(c, '<span class="err">fish: The expanded command was empty.</span>', 123);
  else
    print(c, `<span class="err">fish: Unknown command: ${esc(h)}</span>  ${runBtn('help')}`, 127);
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
  if (e.key === 'ArrowUp' && shellHist.length) {
    e.preventDefault();
    shellHistIndex = Math.max(0, shellHistIndex - 1);
    promptIn.value = shellHist[shellHistIndex];
  } else if (e.key === 'ArrowDown' && shellHist.length) {
    e.preventDefault();
    shellHistIndex = Math.min(shellHist.length, shellHistIndex + 1);
    promptIn.value = shellHist[shellHistIndex] ?? '';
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

function typeRun(c: string) {
  if (busy) return;
  busy = true;
  promptIn.value = '';
  let i = 0;
  const tick = () => {
    if (i < c.length) {
      promptIn.value += c[i++];
      renderGhost();
      setTimeout(tick, reduce ? 0 : 28);
      return;
    }
    setTimeout(
      () => {
        promptIn.value = '';
        busy = false;
        renderGhost();
        shell(c);
        if (!vimOn) promptIn.focus({ preventScroll: true });
      },
      reduce ? 0 : 120,
    );
  };
  tick();
}

document.addEventListener('click', (e) => {
  const b = (e.target as Element).closest<HTMLElement>('[data-run]');
  if (!b) return;
  e.preventDefault();
  const c = b.dataset.run ?? '';
  if (vimOn) {
    if (c === 'mail') {
      vimRun('mail');
      return;
    }
    exitVim();
  }
  typeRun(c);
});

sh.addEventListener('click', (e) => {
  const t = e.target as Element;
  const a = t.closest<HTMLElement>('a[data-file],a[data-cmd],a[data-href]');
  if (a) {
    e.preventDefault();
    if (a.dataset.file) typeRun(`vim ${a.dataset.file}`);
    else if (a.dataset.cmd) typeRun(a.dataset.cmd === 'cp email' ? 'copy' : a.dataset.cmd);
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
          : `<span class="err">Copy is unavailable here. Type ${esc(copied)}</span>`,
      ),
    );
    return;
  }
  if (copied === '') {
    void copyMail().then((ok) =>
      print(
        'copy',
        ok
          ? '<span class="ok">✓ copied</span>'
          : '<span class="err">Copy is unavailable here.</span>',
        ok ? 0 : 1,
      ),
    );
    return;
  }
  if (!t.closest('button,a') && !getSelection()?.toString())
    promptIn.focus({ preventScroll: true });
});

/* ================= vim ================= */

const vimEl = byId('vim');
const wins = byId('wins');
const linesEl = byId('lines');
const trl = byId('trl');
const pane = byId('pane');
const echoEl = byId('echo');
const modeEl = byId('mode');
const treeEl = byId('tree');
const bufEl = byId('buf');
/** Links a note open in vim to its own page. */
const bpage = byId<HTMLAnchorElement>('bpage');
const splitEl = byId('split');

let vimOn = false;
let file = 'README.md';
let buffer: BufLine[] = [];
let rows: HTMLElement[] = [];
let cur = 0;
let lineCount = 0;
let active: Win = 'buf';
const pos: Record<string, number> = {};
let tcur = 0;
let splitName = '';
const narrow = () => innerWidth < 900;
// When vim last scrolled the buffer or the split, or resized them so they may scroll;
// see "keys taken by an extension".
let lastOwnScroll = 0;
function ownScroll() {
  lastOwnScroll = performance.now();
}

function echo(t: string, kind: '' | 'ok' | 'err' = '') {
  echoEl.textContent = t;
  echoEl.className = `echo${kind ? ` ${kind}` : ''}`;
}
const MODE_CLASS: Partial<Record<Mode, string>> = {
  COMMAND: 'c',
  SEARCH: 's',
  WINDOW: 'w',
  TREE: 't',
  FIND: 'z',
};
function setMode(m: Mode) {
  modeEl.textContent = m;
  modeEl.className = `mode ${MODE_CLASS[m] ?? ''}`;
}
function focusWin(w: Win) {
  active = w;
  treeEl.classList.toggle('active', w === 'tree');
  bufEl.classList.toggle('active', w === 'buf');
  splitEl.classList.toggle('active', w === 'split');
  setMode(w === 'tree' ? 'TREE' : w === 'split' ? 'WINDOW' : 'NORMAL');
}
/**
 * The windows to move between, from left to right. On narrow screens a split covers the buffer,
 * so it is left out unless Escape already put the cursor there.
 */
function openWins(): Win[] {
  const split = wins.classList.contains('has-split');
  const open: Win[] = [];
  if (!wins.classList.contains('no-tree')) open.push('tree');
  if (!split || !narrow() || active === 'buf') open.push('buf');
  if (split) open.push('split');
  return open;
}
/** Moves to another window by key. Undefined, past the first or last one, stays put as in vim. */
function switchWin(w: Win | undefined) {
  echo('');
  if (!w) return;
  // A link or button left focused in the old window would still take Enter and Space.
  (document.activeElement as HTMLElement | null)?.blur();
  focusWin(w);
  tabs();
}

/* tree */
interface TreeItem {
  t: string;
  d: number;
  dir?: boolean;
  path: string;
}
const treeOf = (dir: Cwd, d = 0): TreeItem[] =>
  listDir(dir, FILE_NAMES, true).flatMap((t) => {
    const path = `${dir}/${t}`;
    const item = { t, d, path: path.slice(2) };
    return t.endsWith('/') ? [{ ...item, dir: true }, ...treeOf(path.slice(0, -1), d + 1)] : [item];
  });
const TREE = treeOf('~');
function drawTree() {
  trl.innerHTML = TREE.map(
    (x, i) =>
      `<li><button type="button" class="${x.dir ? 'dir' : ''}${x.path === file ? ' open' : ''}${i === tcur ? ' tc' : ''}" style="--d:${x.d}" data-ti="${i}"${x.path === file ? ' aria-current="true"' : ''}>${x.dir ? '▾ ' : '  '}${x.t}${x.path === file ? ' <small aria-hidden="true">●</small>' : ''}</button></li>`,
  ).join('');
  trl.querySelector('.tc')?.scrollIntoView({ block: 'nearest' });
}
trl.addEventListener('click', (e) => {
  const b = (e.target as Element).closest<HTMLElement>('[data-ti]');
  if (!b) return;
  tcur = Number(b.dataset.ti);
  const x = TREE[tcur];
  if (x.dir) {
    drawTree();
    return;
  }
  openFile(x.path);
  if (narrow()) toggleTree(false);
});
function toggleTree(show?: boolean) {
  ownScroll();
  wins.classList.toggle(
    'no-tree',
    show === undefined ? !wins.classList.contains('no-tree') : !show,
  );
  byId('tgl').setAttribute('aria-expanded', String(!wins.classList.contains('no-tree')));
  if (wins.classList.contains('no-tree') && active === 'tree') focusWin('buf');
}

/* buffer */
function tabs() {
  byId('tabline').innerHTML =
    `<button type="button" id="tgl" aria-controls="tree" aria-expanded="${!wins.classList.contains('no-tree')}"><span aria-hidden="true">☰</span> files</button><span class="${active !== 'split' ? 'on' : ''}">${esc(file)}</span>${splitName ? `<span class="${active === 'split' ? 'on' : ''}">${esc(splitName)}</span>` : ''}<span class="r">bennyyen.com</span>`;
}
document.addEventListener('click', (e) => {
  if (!(e.target as Element).closest('#tgl')) return;
  toggleTree();
  if (!wins.classList.contains('no-tree')) focusWin('tree');
});

function openFile(f: string, line?: number) {
  if (buffer.length) pos[file] = cur;
  // Search hits are line numbers in the old buffer.
  term = '';
  hits = [];
  clearHl();
  file = f;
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
  title.textContent = `vim ${f} — benny@bennyyen.com`;
  cur = 0;
  bufEl.scrollTop = 0;
  move(line ?? pos[f] ?? 0, false, true);
  tcur = TREE.findIndex((x) => x.path === f);
  drawTree();
  focusWin('buf');
  tabs();
  echo(`"${f}" [readonly] ${lineCount}L`);
  setHash(fileToHash(f));
}

function numbers() {
  rows.forEach((r, i) => {
    const nr = r.firstElementChild;
    if (nr) nr.textContent = buffer[i].tilde ? '' : String(i === cur ? i + 1 : Math.abs(i - cur));
  });
}
function restartAnimation(node: HTMLElement, className: string) {
  node.classList.remove(className);
  // Flush layout so the browser sees the class removal before restarting the animation.
  node.getBoundingClientRect();
  node.classList.add(className);
}
function beacon() {
  const r = rows[cur];
  if (!r || reduce) return;
  restartAnimation(r, 'beacon');
}
function move(target: number, smooth = false, flash = false) {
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
  const behavior: ScrollBehavior = smooth && !reduce ? 'smooth' : 'auto';
  if (top - so < bufEl.scrollTop) bufEl.scrollTo({ top: Math.max(0, top - so), behavior });
  else if (top + r.offsetHeight + so > bufEl.scrollTop + bufEl.clientHeight - bar)
    bufEl.scrollTo({ top: top + r.offsetHeight + so - bufEl.clientHeight + bar, behavior });
  if (jump || flash) beacon();
  byId('sec').textContent = buffer[cur].sec ? `§ ${buffer[cur].sec}` : '';
  const pct =
    cur === 0
      ? 'Top'
      : cur === lineCount - 1
        ? 'Bot'
        : `${Math.round((cur / (lineCount - 1)) * 100)}%`;
  byId('pos').textContent = `Ln ${cur + 1}/${lineCount} · ${pct}`;
}

/* split */
function openSplit(name: string, html: string) {
  pane.innerHTML = html;
  splitName = name;
  byId('sname').textContent = name;
  wins.classList.add('has-split');
  ownScroll();
  splitEl.scrollTop = 0;
  focusWin('split');
  tabs();
}
function closeSplit(): boolean {
  if (!wins.classList.contains('has-split')) return false;
  wins.classList.remove('has-split');
  ownScroll();
  splitName = '';
  focusWin('buf');
  tabs();
  return true;
}
byId('sclose').addEventListener('click', () => {
  closeSplit();
  echo('');
});

/* enter / exit */
let vimAt = 0;
function enterVim(f: string, showTree: boolean) {
  vimOn = true;
  vimAt = performance.now();
  sh.hidden = true;
  vimEl.hidden = false;
  promptIn.blur();
  restartAnimation(vimEl, 'alt');
  wins.classList.toggle('no-tree', !(showTree && !narrow()));
  openFile(f);
  echo(
    showTree
      ? `"." opened ${f} · j/k move · Enter open · :q quit · Space menu`
      : `"${f}" [readonly] · :q to return to the shell`,
  );
  chips();
}
function exitVim() {
  vimOn = false;
  closeSplit();
  closeFz();
  closeWk();
  vimEl.hidden = true;
  sh.hidden = false;
  restartAnimation(sh, 'alt');
  setHash('');
  // Like a real shell, the prompt says how long vim was open.
  settle(0, performance.now() - vimAt);
  chips();
  sh.scrollTop = sh.scrollHeight;
  promptIn.focus({ preventScroll: true });
}

/* commands */
const CMDS = [
  { n: 'whoami', d: 'Who is this?' },
  { n: 'fetch', d: 'Everything at a glance' },
  { n: 'e', d: 'Edit a file, e.g. :e about.md' },
  { n: 'Ex', d: 'Toggle the file tree' },
  { n: 'log', d: 'Career, as a git log' },
  { n: 'man benny', d: 'The manual' },
  { n: 'mail', d: 'Contact' },
  { n: 'cp email', d: 'Copy the email address' },
  { n: 'find', d: 'Fuzzy-find files and headings (Space Space)' },
  { n: 'RenderMarkdown toggle', d: 'Show or hide the marks around bold, code and links' },
  { n: 'help', d: 'Keys and commands' },
  { n: 'q', d: 'Close split, or back to the shell' },
];
const CMD_NAMES = CMDS.map((x) => x.n);
const HELP = `<h2>help</h2><h3>normal mode</h3><dl class="kt"><dt>j k</dt><dd>Down, up (try 5j)</dd><dt>gg G</dt><dd>Top, bottom</dd><dt>]] [[</dt><dd>Next, previous heading</dd><dt>Enter</dt><dd>Open what is under the cursor</dd><dt>/ n N</dt><dd>Search</dd><dt>Space</dt><dd>Leader menu</dd><dt>Space Space</dt><dd>Find files and headings</dd><dt>Space e</dt><dd>File tree</dd><dt>Ctrl-H Ctrl-L</dt><dd>Window to the left, right</dd><dt>Space w</dt><dd>Next window</dd></dl><h3>commands</h3><dl class="kt">${CMDS.map((x) => `<dt>:${x.n}</dt><dd>${x.d}</dd>`).join('')}</dl>`;

function vimRun(raw: string) {
  const c = raw.trim().replace(/\s+/g, ' ');
  const [h, ...r] = c.split(' ');
  const a = r.join(' ');
  if (!c) return;
  if (/^\d+$/.test(c)) {
    move(Number(c) - 1, true);
    return;
  }
  switch (h) {
    case 'whoami':
      echo(vimEl.dataset.who ?? '', 'ok');
      return;
    case 'fetch':
      openSplit('fetch', views.fetch);
      return;
    case 'neofetch':
      openSplit('neofetch', views.neofetch);
      return;
    case 'find':
    case 'Telescope':
    case 'Files':
    case 'FZF':
      openFz();
      return;
    case 'log':
      openSplit('git log', views.log);
      return;
    case 'man':
      openSplit('man benny(1)', views.man);
      return;
    case 'mail':
    case 'contact':
      openSplit('mail', mailView());
      return;
    case 'cp':
    case 'yank':
      void copyMail().then((ok) =>
        echo(
          ok
            ? `"${EMAIL}" yanked to clipboard`
            : 'E353: Nothing in register + (copy is unavailable here)',
          ok ? 'ok' : 'err',
        ),
      );
      return;
    case 'help':
    case 'h':
      openSplit('help', HELP);
      return;
    case 'e':
    case 'edit':
    case 'open': {
      if (!a) {
        echo('E32: No file name', 'err');
        return;
      }
      const f = resolve(a);
      if (f) openFile(f);
      else echo(`E484: Can't open file ${a}`, 'err');
      return;
    }
    case 'Ex':
    case 'Explore':
    case 'NvimTreeToggle':
      toggleTree();
      if (!wins.classList.contains('no-tree')) focusWin('tree');
      return;
    case 'RenderMarkdown': {
      if (a && !['toggle', 'enable', 'disable'].includes(a)) {
        echo(`RenderMarkdown: unknown command: ${a}`, 'err');
        return;
      }
      const raw = linesEl.classList.toggle('raw', a === 'toggle' ? undefined : a === 'disable');
      move(cur);
      echo(`RenderMarkdown: ${raw ? 'off, showing the source' : 'on'}`);
      return;
    }
    case 'q':
    case 'quit':
    case 'close':
      if (!closeSplit()) exitVim();
      return;
    case 'q!':
    case 'qa':
    case 'qa!':
      exitVim();
      return;
    case 'only':
      closeSplit();
      toggleTree(false);
      return;
    case 'w':
    case 'write':
      echo("E45: 'readonly' option is set. Only Benny can write here.", 'err');
      return;
    case 'wq':
    case 'x':
      echo("Can't write, won't quit. Let's talk instead → :mail", 'err');
      return;
    case 'sudo':
      if (a === 'hire benny')
        openSplit('mail', mailView('[sudo] password for recruiter: not needed ✓'));
      else echo('benny is not in the sudoers file.', 'err');
      return;
  }
  echo(`E492: Not an editor command: ${c}`, 'err');
}

/* command line */
const cmd = byId<HTMLInputElement>('cmd');
const pre = byId('pre');
const wild = byId('wild');
let linePrefix: ':' | '/' | null = null;
const vimHist: string[] = [];
let vimHistIndex = 0;
let wildIndex = -1;
let searchStart = 0;

function openLine(p: ':' | '/') {
  linePrefix = p;
  pre.textContent = p;
  cmd.hidden = false;
  echo('');
  cmd.value = '';
  cmd.focus();
  setMode(p === ':' ? 'COMMAND' : 'SEARCH');
  vimHistIndex = vimHist.length;
  searchStart = cur;
  closeWk();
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
const matches = (v: string) => vimMatches(v, FILE_NAMES, CMD_NAMES);
function suggest() {
  if (linePrefix !== ':') {
    wild.hidden = true;
    return;
  }
  const m = matches(cmd.value);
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
    if (v.trim()) vimHist.push(v.trim());
    vimRun(v);
  } else if (p === '/') search(v, true);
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
  if (linePrefix === '/') search(cmd.value, false);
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
  } else if (e.key === 'ArrowUp' && vimHist.length) {
    e.preventDefault();
    vimHistIndex = Math.max(0, vimHistIndex - 1);
    cmd.value = vimHist[vimHistIndex];
  } else if (e.key === 'ArrowDown' && vimHist.length) {
    e.preventDefault();
    vimHistIndex = Math.min(vimHist.length, vimHistIndex + 1);
    cmd.value = vimHist[vimHistIndex] ?? '';
  } else if (e.key === 'Backspace' && !cmd.value) {
    e.preventDefault();
    closeLine();
    echo('');
  }
});

/* search */
let term = '';
let hits: number[] = [];
const canHighlight = 'highlights' in CSS && typeof Highlight === 'function';
function clearHl() {
  if (!canHighlight) return;
  CSS.highlights.delete('hl');
  CSS.highlights.delete('hlc');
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
function search(v: string, commit: boolean) {
  term = v;
  const q = v.toLowerCase();
  hits = v
    ? buffer.flatMap((l, i) => (!l.tilde && l.txt?.toLowerCase().includes(q) ? [i] : []))
    : [];
  if (!v) {
    clearHl();
    return;
  }
  if (!hits.length) {
    clearHl();
    if (commit) echo(`E486: Pattern not found: ${v}`, 'err');
    return;
  }
  const nx = hits.find((i) => i >= searchStart) ?? hits[0];
  move(nx, true);
  paint(nx);
  if (commit) echo(`/${v}  [${hits.indexOf(nx) + 1}/${hits.length}]  n next · N previous`);
}
function step(d: 1 | -1) {
  if (!hits.length) {
    echo('E35: No previous regular expression', 'err');
    return;
  }
  let k = hits.indexOf(cur);
  k = k < 0 ? (d > 0 ? hits.findIndex((i) => i > cur) : hits.length - 1) : k + d;
  if (k < 0) k = hits.length - 1;
  if (k >= hits.length) k = 0;
  move(hits[k], true);
  paint(hits[k]);
  echo(`/${term}  [${k + 1}/${hits.length}]`);
}

/* finder */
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
function openFz() {
  closeWk();
  fz.hidden = false;
  fzi.value = '';
  fzSel = 0;
  fzRender();
  fzi.focus();
  setMode('FIND');
  echo('');
}
function closeFz() {
  if (fz.hidden) return;
  fz.hidden = true;
  fzi.blur();
  focusWin(active);
}
function fzGo() {
  const r = fzRes[fzSel];
  closeFz();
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
    closeFz();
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

/* which-key */
const wk = byId('wk');
const WK: [key: string, label: string, action: string][] = [
  ['f', 'find files and headings', '#fz'],
  ['e', 'file tree', 'Ex'],
  ['i', 'info (fetch)', 'fetch'],
  ['l', 'career log', 'log'],
  ['m', 'man page', 'man benny'],
  ['c', 'contact', 'mail'],
  ['/', 'search', '/'],
  ['w', 'next window', '#w'],
  ['q', 'quit to shell', 'q'],
  ['?', 'help', 'help'],
];
byId('wkl').innerHTML = WK.map(
  ([k, label]) =>
    `<b aria-hidden="true">${esc(k)}</b><button type="button" data-k="${esc(k)}" aria-keyshortcuts="${esc(k)}">${label}</button>`,
).join('');
let wkOn = false;
// The menu is a dialog: focus moves to its first item, and goes back where it was on close.
let wkFrom: HTMLElement | null = null;
function openWk() {
  wkOn = true;
  wk.hidden = false;
  wkFrom = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  wk.querySelector<HTMLElement>('button')?.focus({ preventScroll: true });
  echo('leader…');
}
function closeWk() {
  if (!wkOn) return;
  wkOn = false;
  const inside = wk.contains(document.activeElement);
  wk.hidden = true;
  if (inside) {
    if (wkFrom && wkFrom !== document.body) wkFrom.focus({ preventScroll: true });
    else (document.activeElement as HTMLElement | null)?.blur();
  }
  wkFrom = null;
}
// Tabbing or clicking out of the menu closes it, without pulling focus back.
wk.addEventListener('focusout', (e) => {
  if (wkOn && !wk.contains(e.relatedTarget as Node | null)) {
    wkFrom = null;
    closeWk();
    echo('');
  }
});
function wkDo(k: string) {
  closeWk();
  if (k === ' ') {
    openFz();
    return;
  }
  const x = WK.find(([key]) => key === k);
  if (!x) {
    echo('');
    return;
  }
  const action = x[2];
  if (action === '#fz') openFz();
  else if (action === '/') openLine('/');
  else if (action === '#w') {
    const open = openWins();
    switchWin(open[(open.indexOf(active) + 1) % open.length]);
  } else {
    echo('');
    vimRun(action);
  }
}
wk.addEventListener('click', (e) => {
  const b = (e.target as Element).closest<HTMLElement>('[data-k]');
  if (b?.dataset.k) wkDo(b.dataset.k);
});

/* keys */
let count = '';
let pendingKey = '';
function act() {
  const l = buffer[cur];
  if (l.file) openFile(l.file);
  else if (l.cmd) vimRun(l.cmd);
  else if (l.href) {
    echo(`opening ${l.href}`);
    location.assign(l.href);
  } else echo('Nothing to open on this line');
}
function nextSec(d: 1 | -1) {
  const js = buffer.flatMap((l, i) => (l.jump ? [i] : []));
  const t = d > 0 ? js.find((i) => i > cur) : js.reverse().find((i) => i < cur);
  if (t !== undefined) move(t, true);
}
function pending(k: string, then: () => void) {
  if (pendingKey === k) {
    pendingKey = '';
    then();
  } else {
    pendingKey = k;
    setTimeout(() => (pendingKey = ''), 600);
  }
}

addEventListener('keydown', (e) => {
  const target = e.target as Element;
  if (
    !vimOn &&
    document.activeElement !== promptIn &&
    e.key.length === 1 &&
    !e.ctrlKey &&
    !e.metaKey &&
    !e.altKey &&
    !target.closest('input,textarea')
  )
    promptIn.focus({ preventScroll: true });
  if (!vimOn || target === cmd || target === fzi || e.altKey || e.metaKey) return;
  const k = e.key;
  // Enter and Space belong to a focused link or button, not to vim.
  if ((k === 'Enter' || k === ' ') && target.closest('a[href],button')) return;
  if (wkOn) {
    // Tab moves between the menu's items, like any dialog.
    if (k === 'Tab') return;
    e.preventDefault();
    if (k === 'Escape') {
      closeWk();
      echo('');
    } else wkDo(k);
    return;
  }
  if (e.ctrlKey) {
    // LazyVim's window keys, as in my nvim. Taken even with nowhere to go, or the browser
    // would open its history or jump to the address bar on Windows and Linux.
    if ((k === 'h' || k === 'l') && !e.shiftKey) {
      e.preventDefault();
      count = '';
      const open = openWins();
      switchWin(open[open.indexOf(active) + (k === 'h' ? -1 : 1)]);
    }
    return;
  }
  if (/^[0-9]$/.test(k) && !(k === '0' && !count)) {
    count += k;
    echo(count);
    return;
  }
  const n = Number(count) || 1;
  const had = Boolean(count);
  count = '';
  if (active === 'tree') {
    if (k === 'j' || k === 'ArrowDown') {
      e.preventDefault();
      tcur = Math.min(TREE.length - 1, tcur + n);
      drawTree();
      return;
    }
    if (k === 'k' || k === 'ArrowUp') {
      e.preventDefault();
      tcur = Math.max(0, tcur - n);
      drawTree();
      return;
    }
    if (k === 'Enter' || k === 'l') {
      e.preventDefault();
      const x = TREE[tcur];
      if (!x.dir) {
        openFile(x.path);
        if (narrow()) toggleTree(false);
      }
      return;
    }
  }
  const sp = active === 'split' ? splitEl : null;
  switch (k) {
    case 'j':
    case 'ArrowDown':
      e.preventDefault();
      if (sp) sp.scrollBy({ top: 24 * n });
      else move(cur + n);
      return;
    case 'k':
    case 'ArrowUp':
      e.preventDefault();
      if (sp) sp.scrollBy({ top: -24 * n });
      else move(cur - n);
      return;
    case 'g':
      pending('g', () => (sp ? sp.scrollTo({ top: 0 }) : move(0, true)));
      return;
    case 'G':
      if (sp) sp.scrollTo({ top: sp.scrollHeight });
      else move(had ? n - 1 : lineCount - 1, true);
      return;
    case ']':
      pending(']', () => nextSec(1));
      return;
    case '[':
      pending('[', () => nextSec(-1));
      return;
    case ':':
      e.preventDefault();
      openLine(':');
      return;
    case '/':
      e.preventDefault();
      openLine('/');
      return;
    case 'n':
      step(1);
      return;
    case 'N':
      step(-1);
      return;
    case 'Enter':
      if (active === 'buf') {
        e.preventDefault();
        act();
      }
      return;
    case ' ':
      e.preventDefault();
      openWk();
      return;
    case '-':
      toggleTree(true);
      focusWin('tree');
      return;
    case '?':
      vimRun('help');
      return;
    case 'Escape':
      clearHl();
      term = '';
      hits = [];
      if (active !== 'buf') focusWin('buf');
      beacon();
      echo('');
      return;
    case 'i':
    case 'a':
    case 'o':
      echo('-- INSERT -- is disabled. This buffer is readonly.', 'err');
      return;
    case 'd':
    case 'x':
      echo("E21: Cannot make changes, 'modifiable' is off", 'err');
      return;
  }
});

/* mouse in vim */
linesEl.addEventListener('click', (e) => {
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
treeEl.addEventListener('mousedown', () => focusWin('tree'));
splitEl.addEventListener('click', (e) => {
  // The close button has already closed the split and focused the buffer.
  if ((e.target as Element).closest('#sclose')) return;
  focusWin('split');
  if ((e.target as Element).closest('[data-copy]')) vimRun('cp email');
});

/* keys taken by an extension */
// Vimium and similar extensions take j/k before the page sees them and scroll the buffer
// themselves, so the cursor never moves. The page can't see their keys, only scrolls it
// didn't cause: no input reached the page and vim didn't scroll in the last 1.5 s. Each
// such scroll adds its distance, and a notice shows once that passes about three of
// Vimium's 60px steps. Counting distance, not separate scrolls, still works when the keys
// are pressed without a pause. The window is generous because a busy or throttled page can
// fire its scroll events late.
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
      if (hinted || touched || mouseHeld || !vimOn) return;
      if (now - lastInput < 1500 || now - lastOwnScroll < 1500) return;
      oddPx += moved;
      if (oddPx < 180) return;
      hinted = true;
      ntf.hidden = false;
    },
    { passive: true },
  );
}
watchScroll(bufEl);
watchScroll(splitEl);

/* touch chips */
const chipsEl = byId('chips');
function chips() {
  const set: [label: string, action: string, key?: boolean][] = vimOn
    ? [
        [':', ':', true],
        ['find', '#fz'],
        ['Space menu', '#wk'],
        ['files', 'Ex'],
        [':fetch', 'fetch'],
        [':mail', 'mail'],
        ['/ search', '/'],
        [':q', 'q'],
      ]
    : [
        ['vim .', 'vim .', true],
        ['whoami', 'whoami'],
        ['ls', 'ls'],
        ['cat about.md', 'cat about.md'],
        ['fetch', 'fetch'],
        ['mail', 'mail'],
        ['help', 'help'],
      ];
  chipsEl.innerHTML = set
    .map(
      ([label, action, key]) =>
        `<button type="button" class="${key ? 'k' : ''}" data-ch="${esc(action)}">${esc(label)}</button>`,
    )
    .join('');
}
chipsEl.addEventListener('click', (e) => {
  const b = (e.target as Element).closest<HTMLElement>('[data-ch]');
  const c = b?.dataset.ch;
  if (!c) return;
  if (!vimOn) typeRun(c);
  else if (c === ':' || c === '/') openLine(c);
  else if (c === '#wk') openWk();
  else if (c === '#fz') openFz();
  else vimRun(c);
});

/* clock */
const clk = byId('clk');
const clockFmt = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Taipei',
  hour: '2-digit',
  minute: '2-digit',
});
const tickClock = () => (clk.textContent = `Taipei ${clockFmt.format(new Date())}`);
tickClock();
setInterval(tickClock, 15000);

/* intro */
document.querySelector('.ssr')?.remove();
chips();
const intro = ['whoami', 'ls'];
const deep = hashToFile(location.hash.slice(1));
/** /rain in a browser ends up here. */
const wet = location.hash === '#rain';
let skip = Boolean(deep) || wet;
promptIn.addEventListener(
  'keydown',
  () => {
    // The visitor started typing during the intro: drop the half-typed intro command so their
    // first key lands in an empty prompt.
    if (!skip && busy) promptIn.value = '';
    skip = true;
  },
  { once: true },
);

function finishIntro() {
  shellHist = [];
  shellHistIndex = 0;
  busy = false;
  log(
    null,
    `<span class="dim">New here? Click a command, or type one.</span>\n${runBtn('vim .', true)}${runBtn('cat about.md')}${runBtn('fetch')}${runBtn('git log')}${runBtn('mail')}${runBtn('help')}`,
  );
  if (deep) shell(`vim ${deep === 'README.md' ? '.' : deep}`);
  if (wet) shell('rain');
}
addEventListener('hashchange', () => {
  const h = location.hash.slice(1);
  const f = hashToFile(h);
  if (f) {
    if (!vimOn) enterVim(f, false);
    else if (f !== file) openFile(f);
  } else if (!h && vimOn) exitVim();
});

function playIntro(i: number) {
  if (skip || reduce) {
    for (const c of intro.slice(i)) shell(c);
    finishIntro();
    return;
  }
  if (i >= intro.length) {
    finishIntro();
    return;
  }
  const c = intro[i];
  busy = true;
  promptIn.value = '';
  let j = 0;
  const tick = () => {
    if (skip) {
      busy = false;
      renderGhost();
      for (const rest of intro.slice(i)) shell(rest);
      finishIntro();
      return;
    }
    if (j < c.length) {
      promptIn.value += c[j++];
      renderGhost();
      setTimeout(tick, 55);
      return;
    }
    setTimeout(() => {
      busy = false;
      if (skip) {
        // The visitor took over during the pause: keep what they typed.
        renderGhost();
        for (const rest of intro.slice(i)) shell(rest);
        finishIntro();
        return;
      }
      promptIn.value = '';
      renderGhost();
      shell(c);
      setTimeout(() => playIntro(i + 1), 350);
    }, 180);
  };
  setTimeout(tick, i ? 0 : 450);
}
playIntro(0);
document.documentElement.classList.remove('boot', 'deep');
promptIn.focus({ preventScroll: true });

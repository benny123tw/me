// Client side of the terminal homepage: a small shell, and a read-only vim that `vim .` opens.
// The file contents are built at build time (src/lib/terminal.ts) and read from #terminal-data.

import { external } from '../lib/icons';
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

const esc = (s: string) =>
  s.replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] ?? c,
  );
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const data = JSON.parse(byId('terminal-data').textContent ?? '{}') as TerminalData;
const { files: FILES, root: ROOT, work: WORK, email: EMAIL, views: V } = data;

/* ================= files ================= */

function resolve(input: string): string | null {
  const path = input
    .replace(/^\.\//, '')
    .replace(/^~\//, '')
    .replace(/^\.\.\//, '');
  for (const f of [path, `work/${path}`, `${path}.md`, `work/${path}.md`]) if (FILES[f]) return f;
  if (path.length > 1) {
    const m = Object.keys(FILES).filter(
      (f) => f.startsWith(path) || f.replace('work/', '').startsWith(path),
    );
    if (m.length === 1) return m[0];
  }
  return null;
}

const fileToHash = (f: string) =>
  f === 'README.md' ? 'readme' : f.replace(/^work\//, '').replace(/\.md$/, '');
function hashToFile(h: string): string | null {
  if (!h) return null;
  if (h === 'vim' || h === 'readme') return 'README.md';
  if (FILES[`${h}.md`]) return `${h}.md`;
  if (FILES[`work/${h}.md`]) return `work/${h}.md`;
  return null;
}
function setHash(h: string) {
  history.replaceState(null, '', h ? `#${h}` : location.pathname + location.search);
}

const mailView = (note = '') =>
  `${note ? `<p class="ok">${note}</p>` : ''}<h2>Say hello</h2><p class="dim">Email is the best way to reach me.</p><p class="mailx">${EMAIL}</p><p><button class="btn" type="button" data-copy>Copy address</button><a class="btn g" href="mailto:${EMAIL}">Open mail app</a><a class="btn g" href="${data.github}">GitHub${external}</a></p>`;

async function copyMail(): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(EMAIL);
    return true;
  } catch {
    return false;
  }
}

/* ================= shell ================= */

const sh = byId('sh');
const hist = byId('hist');
const promptIn = byId<HTMLInputElement>('prompt');
const pf = byId<HTMLFormElement>('pf');
const ghost = byId('ghost');
const ps = byId('ps');
const title = byId('title');

let shHist: string[] = [];
let shI = 0;
let busy = false;
let cwd: '~' | '~/work' = '~';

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
  'git',
  'man',
  'mail',
  'contact',
  'copy',
  'cp',
  'pbcopy',
  'date',
  'pwd',
  'echo',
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
const PATHCMDS = ['cat', 'less', 'bat', 'vim', 'nvim', 'vi', 'ls', 'll', 'cd'];
const SHCMDS = [
  'help',
  'whoami',
  'ls',
  'ls work',
  'cat README.md',
  'cat about.md',
  'cat contact.md',
  'vim .',
  'vim README.md',
  'fetch',
  'git log',
  'man benny',
  'mail',
  'copy',
  'date',
  'clear',
  'history',
  'pwd',
];

const psHtml = () => `<b>benny</b> <em>${cwd}</em> ❯`;
const runBtn = (c: string, key = false) =>
  `<button type="button" class="run${key ? ' k' : ''}" data-run="${esc(c)}">${esc(c)}</button>`;

function absDir(input: string): typeof cwd | null {
  const d = input.replace(/\/$/, '');
  if (!d || d === '.') return cwd;
  if (d === '~' || d === '..' || d === '/home/benny') return '~';
  if ((d === 'work' && cwd === '~') || d === '~/work' || d === '../work') return '~/work';
  return null;
}
const entries = () => (cwd === '~' ? [...ROOT, 'work/'] : [...WORK, '../']);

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

function complete(v: string): string[] {
  const i = v.lastIndexOf(' ');
  if (i < 0) return NAMES.filter((n) => n.startsWith(v));
  const c = v.split(' ')[0];
  if (!PATHCMDS.includes(c)) return [];
  const head = v.slice(0, i + 1);
  const part = v.slice(i + 1);
  return entries()
    .filter((e) => e.startsWith(part) && (c !== 'cd' || e.endsWith('/')))
    .map((e) => head + e);
}

function suggestion(v: string): string {
  if (!v || busy) return '';
  const pool = [...shHist].reverse().concat(complete(v), cwd === '~' ? SHCMDS : []);
  const hit = pool.find((x) => x.startsWith(v) && x.length > v.length);
  return hit ? hit.slice(v.length) : '';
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
    `loading work/ (${WORK.length} entries) … ok`,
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

function print(cmdText: string | null, html = '') {
  const d = document.createElement('div');
  d.className = 'blk';
  d.innerHTML =
    (cmdText === null
      ? ''
      : `<div class="pl"><span class="ps">${psHtml()}</span><span>${hiCmd(cmdText)}</span></div>`) +
    (html ? `<div class="out">${html}</div>` : '');
  hist.append(d);
  sh.scrollTop = sh.scrollHeight;
}

function lsHtml(arg: string): string | null {
  const dir = absDir(arg);
  if (dir === '~')
    return `<div class="lsx">${ROOT.map((f) => `<button type="button" class="f" data-run="cat ${f}">${f}</button>`).join('')}<button type="button" class="d" data-run="ls work">work/</button></div>`;
  if (dir === '~/work')
    return `<div class="lsx">${WORK.map((f) => `<button type="button" class="f" data-run="cat work/${f}">${f}</button>`).join('')}</div>`;
  return null;
}

const catHtml = (f: string) =>
  `<div class="cat">${FILES[f].map((l) => `<div>${l.h || '&nbsp;'}</div>`).join('')}</div><p class="dim tail">Read it in vim: ${runBtn(`vim ${f}`)}</p>`;

function shell(raw: string) {
  const c = raw.trim().replace(/\s+/g, ' ');
  const [h, ...r] = c.split(' ');
  const a = r.join(' ');
  if (!c) {
    print('');
    return;
  }
  if (c !== 'history') shHist.push(c);
  shI = shHist.length;
  switch (h) {
    case 'help':
      print(
        c,
        `<span class="dim">Click a command or type it.</span>\n${['whoami', 'ls', 'cat about.md', 'vim .', 'fetch', 'git log', 'man benny', 'mail', 'date', 'clear'].map((x) => runBtn(x, x === 'vim .')).join('')}\n<span class="dim">Tab completes · → accepts the grey suggestion · ↑ ↓ walk history · cd work to move around.\nA few commands are not listed here. The man page gives one away.</span>`,
      );
      return;
    case 'whoami':
      print(c, V.whoami);
      return;
    case 'ls':
    case 'll':
    case 'tree': {
      const o = lsHtml(a);
      print(c, o ?? `<span class="err">ls: ${esc(a)}: No such file or directory</span>`);
      return;
    }
    case 'cat':
    case 'less':
    case 'bat': {
      const f = resolve(cwd === '~/work' && a && !a.includes('/') ? `work/${a}` : a);
      print(
        c,
        f ? catHtml(f) : `<span class="err">cat: ${esc(a)}: No such file or directory</span>`,
      );
      return;
    }
    case 'vim':
    case 'nvim':
    case 'vi': {
      if (a === 'work' || a === 'work/' || ((!a || a === '.') && cwd === '~/work')) {
        print(c);
        enterVim(`work/${WORK[0]}`, true);
        return;
      }
      const f =
        !a || a === '.'
          ? 'README.md'
          : resolve(cwd === '~/work' && !a.includes('/') ? `work/${a}` : a);
      if (!f) {
        print(
          c,
          `<span class="err">"${esc(a)}" [New] — this homepage is readonly. Try ${runBtn('vim .')}</span>`,
        );
        return;
      }
      print(c);
      enterVim(f, !a || a === '.');
      return;
    }
    case 'fetch':
      print(c, V.fetch);
      return;
    // Not listed anywhere: the site reports on itself, for whoever tries the real command.
    case 'neofetch':
    case 'fastfetch':
      print(c, V.neofetch);
      return;
    case 'git':
      print(
        c,
        a.startsWith('log')
          ? V.log
          : `<span class="err">git: '${esc(a)}' is not available here. Try git log</span>`,
      );
      return;
    case 'man':
      print(
        c,
        !a || a === 'benny' ? V.man : `<span class="err">No manual entry for ${esc(a)}</span>`,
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
      print(c, cwd.replace('~', '/home/benny'));
      return;
    case 'echo':
      print(c, esc(a));
      return;
    case 'history':
      print(
        c,
        shHist.map((x, i) => `${String(i + 1).padStart(4)}  ${esc(x)}`).join('\n') ||
          '<span class="dim">(empty)</span>',
      );
      return;
    case 'clear':
    case 'cls':
      hist.innerHTML = '';
      return;
    case 'cd': {
      const t = absDir(a || '~');
      if (!t) {
        print(c, `<span class="err">cd: no such file or directory: ${esc(a)}</span>`);
        return;
      }
      print(c);
      cwd = t;
      ps.innerHTML = psHtml();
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
      );
      return;
    case 'rm':
      print(
        c,
        '<span class="err">rm: refusing to remove anything from a homepage. Nice try.</span>',
      );
      return;
    case 'exit':
    case 'logout':
      print(c, `<span class="dim">There's no leaving. But you can ${runBtn('mail')}</span>`);
      return;
    case 'rain':
      print(
        c,
        matchMedia('(prefers-reduced-motion: reduce)').matches
          ? '<span class="dim">rain: reduced motion is on, so the desk stays calm.</span>'
          : '<span class="dim">Rain on the desk. Look outside the window.</span>',
      );
      dispatchEvent(new Event('desk:rain'));
      return;
    case 'emacs':
    case 'nano':
      print(
        c,
        `<span class="dim">${h}? Bold choice. This machine only has vim. ${runBtn('vim .', true)}</span>`,
      );
      return;
  }
  print(c, `<span class="err">zsh: command not found: ${esc(h)}</span>  ${runBtn('help')}`);
}

pf.addEventListener('submit', (e) => {
  e.preventDefault();
  const v = promptIn.value;
  promptIn.value = '';
  renderGhost();
  shell(v);
});
for (const ev of ['input', 'keyup', 'click']) promptIn.addEventListener(ev, renderGhost);

promptIn.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowUp' && shHist.length) {
    e.preventDefault();
    shI = Math.max(0, shI - 1);
    promptIn.value = shHist[shI];
  } else if (e.key === 'ArrowDown' && shHist.length) {
    e.preventDefault();
    shI = Math.min(shHist.length, shI + 1);
    promptIn.value = shHist[shI] ?? '';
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
        print(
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
    print(`${promptIn.value}^C`);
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
  if (t.closest('[data-copy]')) {
    void copyMail().then((ok) =>
      print(
        'copy',
        ok
          ? '<span class="ok">✓ copied</span>'
          : '<span class="err">Copy is unavailable here.</span>',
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
const splitEl = byId('split');

let vimOn = false;
let file = 'README.md';
let L: BufLine[] = [];
let rows: HTMLElement[] = [];
let cur = 0;
let real = 0;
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

/* tree */
interface TreeItem {
  t: string;
  d: number;
  dir?: boolean;
  path: string;
}
const TREE: TreeItem[] = [
  ...ROOT.map((t) => ({ t, d: 0, path: t })),
  { t: 'work/', d: 0, dir: true, path: 'work/' },
  ...WORK.map((t) => ({ t, d: 1, path: `work/${t}` })),
];
function drawTree() {
  trl.innerHTML = TREE.map(
    (x, i) =>
      `<li><button type="button" class="${x.dir ? 'dir' : ''}${x.path === file ? ' open' : ''}${i === tcur ? ' tc' : ''}" style="--d:${x.d}" data-ti="${i}">${x.dir ? '▾ ' : '  '}${x.t}${x.path === file ? ' <small>●</small>' : ''}</button></li>`,
  ).join('');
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
  if (wins.classList.contains('no-tree') && active === 'tree') focusWin('buf');
}

/* buffer */
function tabs() {
  byId('tabline').innerHTML =
    `<button type="button" id="tgl" aria-label="Toggle file tree">☰ files</button><span class="${active !== 'split' ? 'on' : ''}">${esc(file)}</span>${splitName ? `<span class="${active === 'split' ? 'on' : ''}">${esc(splitName)}</span>` : ''}<span class="r">bennyyen.com</span>`;
}
document.addEventListener('click', (e) => {
  if (!(e.target as Element).closest('#tgl')) return;
  toggleTree();
  if (!wins.classList.contains('no-tree')) focusWin('tree');
});

function openFile(f: string, line?: number) {
  if (L.length) pos[file] = cur;
  // Search hits are line numbers in the old buffer.
  term = '';
  hits = [];
  clearHl();
  file = f;
  L = [
    ...FILES[f],
    ...Array.from({ length: 3 }, () => ({ h: '<span class="tilde">~</span>', tilde: true })),
  ];
  real = FILES[f].length;
  linesEl.innerHTML = L.map(
    (l, i) =>
      `<div class="ln" data-i="${i}"><span class="nr"></span><span class="tx">${l.h || ' '}${l.vt ? '<span class="vt"></span>' : ''}</span></div>`,
  ).join('');
  rows = [...linesEl.querySelectorAll<HTMLElement>('.ln')];
  L.forEach((l, i) => (l.txt = rows[i].querySelector('.tx')?.textContent ?? ''));
  byId('bname').textContent = f;
  byId('sfile').textContent = f;
  title.textContent = `vim ${f} — benny@bennyyen.com`;
  cur = 0;
  bufEl.scrollTop = 0;
  move(line ?? pos[f] ?? 0, false, true);
  tcur = TREE.findIndex((x) => x.path === f);
  drawTree();
  focusWin('buf');
  tabs();
  echo(`"${f}" [readonly] ${real}L`);
  setHash(fileToHash(f));
}

function numbers() {
  rows.forEach((r, i) => {
    const nr = r.firstElementChild;
    if (nr) nr.textContent = L[i].tilde ? '' : String(i === cur ? i + 1 : Math.abs(i - cur));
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
  const i = Math.max(0, Math.min(real - 1, target));
  const jump = Math.abs(i - cur) > 1;
  const prev = rows[cur];
  prev?.classList.remove('cur');
  const pvt = prev?.querySelector('.vt');
  if (pvt) pvt.textContent = '';
  cur = i;
  const r = rows[cur];
  r.classList.add('cur');
  const vt = r.querySelector('.vt');
  if (vt) vt.textContent = L[cur].vt ?? '';
  numbers();
  const bar = 32;
  const so = 72;
  const top = r.offsetTop - bar;
  const behavior: ScrollBehavior = smooth && !reduce ? 'smooth' : 'auto';
  if (top - so < bufEl.scrollTop) bufEl.scrollTo({ top: Math.max(0, top - so), behavior });
  else if (top + r.offsetHeight + so > bufEl.scrollTop + bufEl.clientHeight - bar)
    bufEl.scrollTo({ top: top + r.offsetHeight + so - bufEl.clientHeight + bar, behavior });
  if (jump || flash) beacon();
  byId('sec').textContent = L[cur].sec ? `§ ${L[cur].sec}` : '';
  const pct =
    cur === 0 ? 'Top' : cur === real - 1 ? 'Bot' : `${Math.round((cur / (real - 1)) * 100)}%`;
  byId('pos').textContent = `Ln ${cur + 1}/${real} · ${pct}`;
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
function enterVim(f: string, showTree: boolean) {
  vimOn = true;
  sh.hidden = true;
  vimEl.hidden = false;
  promptIn.blur();
  restartAnimation(vimEl, 'alt');
  wins.classList.toggle('no-tree', !(showTree && !narrow()));
  openFile(f);
  echo(
    showTree
      ? '"." opened README.md · j/k move · Enter open · :q quit · Space menu'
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
  title.textContent = 'benny@bennyyen.com: ~';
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
  { n: 'help', d: 'Keys and commands' },
  { n: 'q', d: 'Close split, or back to the shell' },
];
const HELP = `<h2>help</h2><h3>normal mode</h3><dl class="kt"><dt>j k</dt><dd>Down, up (try 5j)</dd><dt>gg G</dt><dd>Top, bottom</dd><dt>]] [[</dt><dd>Next, previous heading</dd><dt>Enter</dt><dd>Open what is under the cursor</dd><dt>/ n N</dt><dd>Search</dd><dt>Space</dt><dd>Leader menu</dd><dt>Space Space</dt><dd>Find files and headings</dd><dt>Space e</dt><dd>File tree</dd><dt>Space w</dt><dd>Next window</dd></dl><h3>commands</h3><dl class="kt">${CMDS.map((x) => `<dt>:${x.n}</dt><dd>${x.d}</dd>`).join('')}</dl>`;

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
      openSplit('fetch', V.fetch);
      return;
    case 'neofetch':
      openSplit('neofetch', V.neofetch);
      return;
    case 'find':
    case 'Telescope':
    case 'Files':
    case 'FZF':
      openFz();
      return;
    case 'log':
      openSplit('git log', V.log);
      return;
    case 'man':
      openSplit('man benny(1)', V.man);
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
let cm: ':' | '/' | null = null;
const vh: string[] = [];
let vhi = 0;
let wi = -1;
let saved = 0;

function openLine(p: ':' | '/') {
  cm = p;
  pre.textContent = p;
  cmd.hidden = false;
  echo('');
  cmd.value = '';
  cmd.focus();
  setMode(p === ':' ? 'COMMAND' : 'SEARCH');
  vhi = vh.length;
  saved = cur;
  closeWk();
  suggest();
}
function closeLine() {
  cm = null;
  pre.textContent = '';
  cmd.hidden = true;
  wild.hidden = true;
  cmd.blur();
  focusWin(active);
}
function matches(v: string): string[] {
  const m = /^(e|edit|open) (.*)$/.exec(v);
  if (m)
    return Object.keys(FILES)
      .filter((f) => f.startsWith(m[2]) || f.replace('work/', '').startsWith(m[2]))
      .map((f) => `${m[1]} ${f}`);
  return CMDS.filter((x) => x.n.startsWith(v)).map((x) => x.n);
}
function suggest() {
  if (cm !== ':') {
    wild.hidden = true;
    return;
  }
  const m = matches(cmd.value);
  wi = -1;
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
  const p = cm;
  closeLine();
  if (p === ':') {
    if (v.trim()) vh.push(v.trim());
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
  if (cm === '/') search(cmd.value, false);
});
cmd.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    e.preventDefault();
    if (cm === '/') move(saved);
    closeLine();
    echo('');
    clearHl();
  } else if (e.key === 'Tab' && cm === ':') {
    e.preventDefault();
    const s = [...wild.querySelectorAll('span')];
    if (!s.length) return;
    wi = (wi + (e.shiftKey ? -1 : 1) + s.length) % s.length;
    s.forEach((x, i) => x.classList.toggle('on', i === wi));
    const t = s[wi].textContent ?? '';
    cmd.value = t + (t === 'e' ? ' ' : '');
    if (cmd.value === 'e ') suggest();
  } else if (e.key === 'ArrowUp' && vh.length) {
    e.preventDefault();
    vhi = Math.max(0, vhi - 1);
    cmd.value = vh[vhi];
  } else if (e.key === 'ArrowDown' && vh.length) {
    e.preventDefault();
    vhi = Math.min(vh.length, vhi + 1);
    cmd.value = vh[vhi] ?? '';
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
  hits = v ? L.flatMap((l, i) => (!l.tilde && l.txt?.toLowerCase().includes(q) ? [i] : [])) : [];
  if (!v) {
    clearHl();
    return;
  }
  if (!hits.length) {
    clearHl();
    if (commit) echo(`E486: Pattern not found: ${v}`, 'err');
    return;
  }
  const nx = hits.find((i) => i >= saved) ?? hits[0];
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
function fuzzy(query: string, s: string): { score: number; idx: number[] } | null {
  const q = query.toLowerCase();
  const t = s.toLowerCase();
  let j = 0;
  let score = 0;
  let last = -2;
  const idx: number[] = [];
  for (let i = 0; i < t.length && j < q.length; i++) {
    if (t[i] !== q[j]) continue;
    const boundary = i === 0 || /[\s/\-.]/.test(t[i - 1]);
    idx.push(i);
    score +=
      (i === last + 1 ? 5 : 1) +
      (boundary ? 3 : 0) +
      (boundary && j === 0 ? 4 : 0) -
      (last >= 0 && i > last + 1 ? Math.min(3, (i - last - 1) * 0.2) : 0);
    last = i;
    j++;
  }
  return j === q.length ? { score: score - t.length * 0.01, idx } : null;
}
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
            `<li class="${i === fzSel ? 'on' : ''}" data-fi="${i}"><i>${r.k === 'file' ? '▤' : '§'}</i><span>${r.label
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
  ([k, label]) => `<b>${esc(k)}</b><button type="button" data-k="${esc(k)}">${label}</button>`,
).join('');
let wkOn = false;
function openWk() {
  wkOn = true;
  wk.hidden = false;
  echo('leader…');
}
function closeWk() {
  wkOn = false;
  wk.hidden = true;
}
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
    const vis: Win[] = ['tree', 'buf', 'split'].filter(
      (w): w is Win =>
        w === 'buf' ||
        (w === 'tree' && !wins.classList.contains('no-tree')) ||
        (w === 'split' && wins.classList.contains('has-split')),
    );
    focusWin(vis[(vis.indexOf(active) + 1) % vis.length]);
    echo('');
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
let pend = '';
function act() {
  const l = L[cur];
  if (l.file) openFile(l.file);
  else if (l.cmd) vimRun(l.cmd);
  else if (l.href) {
    echo(`opening ${l.href}`);
    location.assign(l.href);
  } else echo('Nothing to open on this line');
}
function nextSec(d: 1 | -1) {
  const js = L.flatMap((l, i) => (l.jump ? [i] : []));
  const t = d > 0 ? js.find((i) => i > cur) : js.reverse().find((i) => i < cur);
  if (t !== undefined) move(t, true);
}
function pending(k: string, then: () => void) {
  if (pend === k) {
    pend = '';
    then();
  } else {
    pend = k;
    setTimeout(() => (pend = ''), 600);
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
    e.preventDefault();
    if (k === 'Escape') {
      closeWk();
      echo('');
    } else wkDo(k);
    return;
  }
  if (e.ctrlKey) return;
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
      else move(had ? n - 1 : real - 1, true);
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
  if (L[i].tilde) return;
  focusWin('buf');
  move(i);
  if (a) {
    e.preventDefault();
    if (a.dataset.cmd) vimRun(a.dataset.cmd);
    else if (a.dataset.file) openFile(a.dataset.file);
    else if (a.dataset.href) location.assign(a.dataset.href);
  } else if (L[i].file && L[i].jump) openFile(L[i].file);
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
let skip = Boolean(deep);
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
  shHist = [];
  shI = 0;
  busy = false;
  print(
    null,
    `<span class="dim">New here? Click a command, or type one.</span>\n${runBtn('vim .', true)}${runBtn('cat about.md')}${runBtn('fetch')}${runBtn('git log')}${runBtn('mail')}${runBtn('help')}`,
  );
  if (deep) shell(`vim ${deep === 'README.md' ? '.' : deep}`);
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
promptIn.focus({ preventScroll: true });

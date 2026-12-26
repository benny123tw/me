// The homepage shell's commands: one table with their names and what each one prints. Like
// src/lib/shell.ts, this file has no DOM and no Astro, so unit tests can import it. The commands
// that need the browser, and `cd`, come from src/scripts/terminal/shell.ts.

import { set, type Vars } from './fish';
import { esc } from './html';
import { external } from './icons';
import {
  curlTarget,
  HOME_DIR,
  listDir,
  resolveDir,
  resolveFile,
  type Completable,
  type Cwd,
} from './shell';
import type { TerminalData } from './terminal';

interface Call {
  /** The whole line, as the log repeats it. */
  line: string;
  name: string;
  args: readonly string[];
  arg: string;
  site: TerminalData;
  cwd: Cwd;
  vars: Vars;
  history: readonly string[];
  commands: readonly Command[];
}

/** What a command prints, and its exit code when that is not 0. */
interface Output {
  html: string;
  code?: number;
}

/** Returns nothing when the command updates the log itself. */
type Run = (call: Call) => Output | undefined;

interface Command extends Completable {
  builtin?: boolean;
  run: Run;
}

export type PageCommands = Record<
  'vim' | 'open' | 'copy' | 'sleep' | 'clear' | 'cd' | 'startx' | 'rain' | 'snow',
  Run
>;

export const FISH = '4.7.1';
/** The résumé is a page and a PDF, so the shell lists it but vim has no such file. */
export const PDF = 'resume.pdf';
const CURL = 'curl bennyyen.com';

export const err = (html: string) => `<span class="err">${html}</span>`;
const dim = (html: string) => `<span class="dim">${html}</span>`;
export const fail = (html: string, code = 1): Output => ({ html: err(html), code });

export const runBtn = (c: string, key = false) =>
  `<button type="button" class="run${key ? ' k' : ''}" data-run="${esc(c)}">${esc(c)}</button>`;

export const mailView = ({ email, github }: TerminalData, note = '') =>
  `${note ? `<p class="ok">${note}</p>` : ''}<h2>Say hello</h2><p class="dim">Email is the best way to reach me.</p><p class="mailx">${email}</p><p><button class="btn" type="button" data-copy="${email}">Copy address</button><a class="btn g" href="mailto:${email}">Open mail app</a><a class="btn g" href="${github}">GitHub${external}</a></p>`;

const resumeView = (note = '') =>
  `${note ? `<p class="err">${note}</p>` : ''}<h2>Résumé</h2><p class="dim">One page, to read here or to keep.</p><p><a class="btn" href="/resume">Read it</a><a class="btn g" href="/${PDF}" download="Benny-Yen-Resume.pdf">Download PDF</a></p>`;

export const refusePdf = (program: string): Output => ({
  html: resumeView(`${program}: ${PDF} is a PDF, not text.`),
  code: 1,
});

export const shellPaths = ({ files, resume }: TerminalData) =>
  resume ? [...Object.keys(files), PDF] : Object.keys(files);

export const isPdf = (path: string, { resume }: TerminalData) =>
  resume && /^(?:~\/|\.\/|\.\.\/)?resume\.pdf$/.test(path);

export const fullPath = (cwd: Cwd) => cwd.replace('~', HOME_DIR);

/** A path from home, as a command on a button writes it. */
const typed = (path: string) => (path.startsWith('.') ? `~/${path}` : path);

/** A note's own page, or null for any other file. */
export const pageOf = (f: string) => (f.startsWith('notes/') ? `/${f.replace(/\.md$/, '')}` : null);

function lsBtn(path: string) {
  const dir = path.endsWith('/');
  const name = path.replace(/\/$/, '');
  return `<button type="button" class="${dir ? 'd' : 'f'}" data-run="${dir ? 'ls' : path === PDF ? 'open' : 'cat'} ${typed(name)}">${name.slice(name.lastIndexOf('/') + 1)}${dir ? '/' : ''}</button>`;
}

function notesList({ notes }: TerminalData) {
  const rows = notes.map(
    (n) =>
      `<div>${dim(n.date)}${lsBtn(`notes/${n.file}`)}<em lang="${n.lang}">${esc(n.title)}</em></div>`,
  );
  return `<div class="lsn">${rows.join('')}</div>${dim(notes.length === 1 ? '1 note' : `${notes.length} notes, newest first`)}`;
}

function fileText(f: string, { files }: TerminalData) {
  const page = pageOf(f);
  return `<div class="cat">${files[f].map((l) => `<div>${l.h || '&nbsp;'}</div>`).join('')}</div><p class="dim tail">${page ? `<a class="run k" href="${page}">Read it on its own page</a>` : 'Read it in vim: '}${runBtn(`vim ${typed(f)}`)}</p>`;
}

function help({ site }: Call): Output {
  const examples = [
    'whoami',
    'ls',
    'ls -a',
    'cat about.md',
    'vim .',
    'fetch',
    CURL,
    'git log',
    'man benny',
    ...(site.resume ? ['resume'] : []),
    'mail',
    'date',
    'sleep 3',
    'clear',
  ];
  const notes = [
    'Tab completes · → accepts the grey suggestion · ↑ ↓ walk history · cd work to move around.',
    'It’s fish, so set, type and $status work too. ls -a shows hidden files: my own setup is in ~/.config/fish.',
    'Ctrl+C stops sleep. Ctrl+U clears the line up to the cursor, Ctrl+K clears the rest, and Ctrl+Y puts it back.',
    'A few commands are not listed here. The man page gives one away.',
  ];
  return {
    html: `${dim('Click a command or type it.')}\n${examples.map((x) => runBtn(x, x === 'vim .')).join('')}\n${dim(notes.join('\n'))}`,
  };
}

function ls({ name, args, cwd, site }: Call): Output {
  const flags = args.filter((x) => x.startsWith('-'));
  const path = args.filter((x) => !x.startsWith('-')).join(' ');
  const all = flags.some((x) => x === '--all' || /^-\w*[aA]/.test(x));
  const dir = resolveDir(cwd, path, shellPaths(site));
  if (!dir)
    return fail(`${name === 'tree' ? 'tree' : 'ls'}: ${esc(path)}: No such file or directory`);
  if (dir === '~/notes') return { html: notesList(site) };
  const entries = listDir(dir, shellPaths(site), all).map((f) => lsBtn(`${dir}/${f}`.slice(2)));
  return { html: `<div class="lsx">${entries.join('')}</div>` };
}

function cat({ name, arg, cwd, site }: Call): Output {
  if (isPdf(arg, site)) return refusePdf(name);
  if (arg && resolveDir(cwd, arg, shellPaths(site)))
    return fail(`${name}: ${esc(arg)}: Is a directory`);
  const f = resolveFile(Object.keys(site.files), arg, cwd);
  return f ? { html: fileText(f, site) } : fail(`${name}: ${esc(arg)}: No such file or directory`);
}

/** The real thing answers curl with text (src/lib/curl.ts). Here only my own address resolves. */
function curl(call: Call, rain: Run): Output | undefined {
  const { args, site } = call;
  const target = curlTarget(args);
  if (!target) return { html: `${err('curl: (2) no URL specified')}  ${runBtn(CURL)}`, code: 2 };
  const { host, path } = target;
  if (!/^(?:www\.)?bennyyen\.com$/.test(host))
    return {
      html: `${err(`curl: (6) Could not resolve host: ${esc(host)}`)}\n${dim('Only my own site is reachable from here.')} ${runBtn(CURL)}`,
      code: 6,
    };
  const card = (html: string): Output => ({
    html: `<div class="ansi" tabindex="0">${html}</div><p class="dim tail">It works in your own terminal too. <button type="button" class="run k" data-copy="${esc(CURL + (path === '/' ? '' : path))}">Copy the command</button></p>`,
  });
  if (path === '/') return card(site.views.curl);
  if (path === '/work') return card(site.views.curlWork);
  if (path === '/fish') return { html: fileText('.config/fish/config.fish', site) };
  if (path === '/rain') return rain(call);
  return {
    html: `${err('curl: (22) The requested URL returned error: 404')}  ${runBtn(CURL)}`,
    code: 22,
  };
}

function git({ arg, site }: Call): Output {
  if (arg.startsWith('log')) return { html: site.views.log };
  return fail(`git: '${esc(arg)}' is not available here. Try git log`);
}

function man({ arg, site }: Call): Output {
  if (!arg || arg === 'benny') return { html: site.views.man };
  return fail(`No manual entry for ${esc(arg)}`);
}

const dateFmt = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Taipei',
  dateStyle: 'full',
  timeStyle: 'short',
});

function setVar({ args, vars }: Call): Output {
  const { out, code } = set(args, vars);
  return code ? fail(esc(out), code) : { html: esc(out) };
}

function fish({ arg }: Call): Output {
  if (/^(?:-v|--version)$/.test(arg)) return { html: `fish, version ${FISH}` };
  return {
    html: `Welcome to fish, the friendly interactive shell\nType ${runBtn('help')} for instructions on how to use fish`,
  };
}

const find = (commands: readonly Command[], name: string) =>
  commands.find(({ names }) => names.includes(name));

function type({ arg, commands }: Call): Output {
  const found = find(commands, arg);
  if (!found) return fail(`type: Could not find '${esc(arg)}'`);
  return { html: `${arg} is ${found.builtin ? 'a builtin' : `/usr/bin/${arg}`}` };
}

const which = ({ arg, commands }: Call): Output =>
  find(commands, arg) ? { html: `/usr/bin/${arg}` } : { html: '', code: 1 };

const history = ({ history: lines }: Call): Output => ({
  html: lines.map((x, i) => `${String(i + 1).padStart(4)}  ${esc(x)}`).join('\n') || dim('(empty)'),
});

function sudo({ arg, site }: Call): Output {
  if (arg !== 'hire benny')
    return fail('benny is not in the sudoers file. This incident will be reported.');
  return {
    html: `<span class="ok">[sudo] password for recruiter: not needed ✓</span>\n${mailView(site)}`,
  };
}

const exit = (): Output => ({
  html: dim(`There's no leaving. But you can ${runBtn('mail')}`),
});

const otherEditor = ({ name }: Call): Output => ({
  html: dim(`${name}? Bold choice. This machine only has vim. ${runBtn('vim .', true)}`),
  code: 127,
});

/** Tab and the grey suggestions offer the names in this order. */
export const shellCommands = (site: TerminalData, page: PageCommands): Command[] => [
  { names: ['help'], run: help },
  { names: ['whoami'], run: () => ({ html: site.views.whoami }) },
  { names: ['ls', 'll', 'tree'], completes: 'directories', run: ls },
  { names: ['cat', 'less', 'bat'], completes: 'files', run: cat },
  { names: ['vim', 'nvim', 'vi'], completes: 'files', run: page.vim },
  { names: ['fetch'], run: () => ({ html: site.views.fetch }) },
  // Not listed anywhere: the site reports on itself, for whoever tries the real command.
  { names: ['neofetch', 'fastfetch'], run: () => ({ html: site.views.neofetch }) },
  { names: ['curl'], run: (call) => curl(call, page.rain) },
  { names: ['git'], run: git },
  { names: ['man'], run: man },
  ...(site.resume ? [{ names: ['resume'], run: () => ({ html: resumeView() }) }] : []),
  { names: ['open'], completes: 'files', run: page.open },
  { names: ['mail', 'contact'], run: () => ({ html: mailView(site) }) },
  { names: ['copy', 'cp', 'pbcopy'], run: page.copy },
  { names: ['date'], run: () => ({ html: `${dateFmt.format(new Date())} (Taipei)` }) },
  { names: ['pwd'], builtin: true, run: ({ cwd }) => ({ html: fullPath(cwd) }) },
  { names: ['echo'], builtin: true, run: ({ arg }) => ({ html: esc(arg) }) },
  { names: ['set'], builtin: true, run: setVar },
  { names: ['fish'], run: fish },
  { names: ['type'], builtin: true, run: type },
  { names: ['which'], run: which },
  { names: ['sleep'], run: page.sleep },
  { names: ['true'], builtin: true, run: () => ({ html: '' }) },
  { names: ['false'], builtin: true, run: () => ({ html: '', code: 1 }) },
  { names: ['history'], builtin: true, run: history },
  { names: ['clear', 'cls'], run: page.clear },
  { names: ['cd'], completes: 'directories', builtin: true, run: page.cd },
  { names: ['startx'], run: page.startx },
  { names: ['sudo'], run: sudo },
  { names: ['exit'], builtin: true, run: exit },
  { names: ['logout'], run: exit },
  {
    names: ['rm'],
    run: () => fail('rm: refusing to remove anything from a homepage. Nice try.'),
  },
  { names: ['emacs', 'nano'], run: otherEditor },
  { names: ['rain'], run: page.rain },
  { names: ['snow'], run: page.snow },
];

export function runCommand(input: Omit<Call, 'arg'>): Output | undefined {
  const { name, args, commands } = input;
  const found = find(commands, name);
  if (found) return found.run({ ...input, arg: args.join(' ') });
  if (!name) return fail('fish: The expanded command was empty.', 123);
  return { html: `${err(`fish: Unknown command: ${esc(name)}`)}  ${runBtn('help')}`, code: 127 };
}

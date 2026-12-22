// Builds the read-only file system the terminal homepage shows: README.md, about.md, contact.md,
// open-source.md, notes/<id>.md, work/<id>.md and my fish setup in .config/. Everything comes from
// the content collections, src/data/ and src/dotfiles/.

import { assists, builds, bumpkin, fixes, intro, type Story } from '../data/open-source';
import {
  email,
  games,
  github,
  lede,
  location,
  name,
  outside,
  ownTalks,
  role,
  talk,
  timezone,
  website,
  type Item,
  type Text,
} from '../data/profile';
import { ansiHtml, B_DOTS, card, workList } from './curl';
import { highlight } from './highlight';
import { esc } from './html';
import { bold, code, dim, link, markdownHtml, mk } from './markdown';
import { getNotes, isoDate, type Note } from './notes';
import { getResume } from './resume';
import { markdownLines } from './shell';
import { getPath, getWork, type Stage, type Work } from './work';

/** One buffer line. `h` is trusted HTML built here; the rest drives Enter and the finder. */
export interface Line {
  h: string;
  /** Heading the line belongs to, shown in the status bar. */
  sec?: string;
  /** Heading lines, so ]] and [[ can jump between them. */
  jump?: boolean;
  /** Enter opens this file. */
  file?: string;
  /** Enter follows this link. */
  href?: string;
  /** Enter runs this vim command. */
  cmd?: string;
  /** Hint shown after the cursor line. */
  vt?: string;
  /** Part of a fenced code block. */
  code?: boolean;
}

export interface TerminalData {
  /** Every file by its path from home, in the order `ls` lists them. */
  files: Record<string, Line[]>;
  /** What `ls notes` prints, newest first. */
  notes: { file: string; title: string; date: string; lang: string }[];
  /** Whether /resume and /resume.pdf exist. */
  resume: boolean;
  email: string;
  github: string;
  views: {
    whoami: string;
    /** The same on one line, for vim. */
    who: string;
    fetch: string;
    neofetch: string;
    log: string;
    man: string;
    curl: string;
    curlWork: string;
  };
}

class Doc {
  lines: Line[] = [];
  private sec = '';

  heading(level: 1 | 2 | 3, text: string, extra: Partial<Line> = {}, after = '') {
    this.sec = text;
    const marks = '#'.repeat(level) + ' ';
    this.lines.push({
      h: `<span class="h${level}">${mk(marks)}${esc(text)}</span>${after}`,
      sec: text,
      jump: true,
      ...extra,
    });
  }

  line(h: string, extra: Partial<Line> = {}) {
    this.lines.push({ h, sec: this.sec, ...extra });
  }

  blank() {
    this.lines.push({ h: '', sec: this.sec });
  }

  async markdown(body: string) {
    for (const { h, code: inCode, heading } of await markdownHtml(body)) {
      if (heading) this.sec = heading;
      this.line(h, { code: inCode, jump: heading ? true : undefined });
    }
  }
}

const yaml = (key: string, value: string) =>
  `<span class="yk">${esc(key)}:</span> <span class="yv">${esc(value)}</span>`;

const rich = (text: Text) =>
  text.map((t) => (typeof t === 'string' ? esc(t) : link(t.label, t.href))).join('');

const opensLink = (href: string, vt = 'Enter to open') => ({ href, vt });
const opensFile = (file: string, vt = 'Enter to open') => ({ file, vt });
const opensFirstLink = (text: Text) => {
  const site = text.find((t) => typeof t !== 'string');
  return site ? opensLink(site.href) : {};
};

const ghLabel = github.replace(/^https?:\/\//, '');

const mailLine = (d: Doc) =>
  d.line(`${dim('→ ')}<a data-cmd="mail">${esc(email)}</a>`, { cmd: 'mail', vt: 'Enter → :mail' });
const githubLine = (d: Doc) =>
  d.line(
    `${dim('→ ')}<a data-href="${github}">${esc(ghLabel)}</a>`,
    opensLink(github, 'Enter to open GitHub'),
  );
const backLine = (d: Doc) =>
  d.line(
    `${dim('← ')}<a data-file="README.md">back to README.md</a>`,
    opensFile('README.md', 'Enter to go back'),
  );

/** Titled entries as a list; Enter follows an entry's link. */
function listItems(d: Doc, items: Item[]) {
  for (const { title, text } of items)
    d.line(`${mk('- ')}${bold(title)}${dim(':')} ${rich(text)}`, opensFirstLink(text));
}

/** One entry of open-source.md: the story, then its links, each on a line Enter can follow. */
function story(d: Doc, { name, kind, lead, rest, quote, lesson, install, links }: Story) {
  d.heading(3, name, {}, `  ${code(kind)}`);
  d.line(esc(lead));
  for (const text of rest) d.line(rich(text), opensFirstLink(text));
  if (quote) d.line(`${dim('> ')}<span class="em">“${esc(quote.text)}”</span> ${dim(quote.by)}`);
  if (lesson)
    d.line(`${dim('> ')}${bold('Lesson')}${dim(':')} ${rich(lesson)}`, opensFirstLink(lesson));
  if (install) d.line(`${dim('$ ')}${code(install)}`);
  for (const l of links) d.line(`${dim('→ ')}${link(l.label, l.href)}`, opensLink(l.href));
  d.blank();
}

function readme(work: Work[], hasResume: boolean): Line[] {
  const d = new Doc();
  const fileLine = (file: string, what: string) =>
    d.line(`${dim('- ')}<a data-file="${file}">${file}</a>  ${dim(what)}`, opensFile(file));

  d.heading(1, name);
  d.line(`${esc(role)}, based in ${esc(location)}.`);
  d.line(esc(lede));
  d.blank();
  githubLine(d);
  mailLine(d);
  d.line(
    '<span class="cm">&lt;!-- j/k to move · Enter to open · : for commands · Space for menu --&gt;</span>',
  );
  d.blank();
  d.heading(2, 'Work');
  d.line('What I build and maintain.');
  d.blank();
  for (const { id, data } of work) {
    const file = `work/${id}.md`;
    d.heading(
      3,
      data.title,
      opensFile(file, `Enter → ${file}`),
      `  ${code(data.stack.slice(0, 3).join(', '))}`,
    );
    d.line(esc(data.summary));
    d.blank();
  }
  d.line(
    `${dim('<!-- ')}${esc(talk.before)}${talk.links.map((l) => link(l.label, l.href)).join(' and ')}${esc(talk.after)}${dim(' -->')}`,
    opensLink(talk.links[0].href, 'Enter to open the newer talk'),
  );
  d.blank();
  d.heading(2, 'More');
  fileLine('about.md', 'Path, talks, and life outside work');
  fileLine('open-source.md', 'Fixes for tools I use, and tools I built');
  if (hasResume)
    d.line(
      `${dim('- ')}<a data-href="/resume">resume.pdf</a>  ${dim('One page')}`,
      opensLink('/resume'),
    );
  fileLine('contact.md', 'Say hello');
  return d.lines;
}

async function about(path: Stage[], hasNotes: boolean): Promise<Line[]> {
  const d = new Doc();
  d.heading(1, 'About');
  d.blank();
  d.heading(2, 'Path');
  d.line(dim('From testing software to building it.'));
  d.blank();
  for (const stage of path) {
    d.heading(3, stage.data.stage);
    await d.markdown(stage.body ?? '');
    d.blank();
  }
  d.heading(2, 'Talks');
  d.line(esc(ownTalks.intro));
  listItems(d, ownTalks.items);
  d.blank();
  d.heading(2, 'Outside work');
  listItems(d, outside(hasNotes));
  return d.lines;
}

function contact(): Line[] {
  const d = new Doc();
  d.heading(1, 'Say hello');
  d.blank();
  d.line('Email is the best way to reach me.');
  d.blank();
  mailLine(d);
  d.line(`${dim('→ ')}<a data-cmd="cp email">copy the address</a>`, {
    cmd: 'cp email',
    vt: 'Enter → :cp email',
  });
  githubLine(d);
  return d.lines;
}

function openSource(): Line[] {
  const d = new Doc();
  d.heading(1, 'Open source');
  d.line(esc(intro.replace(/^Open source: (.)/, (_, c: string) => c.toUpperCase())));
  d.blank();
  d.heading(2, 'Assists');
  for (const entry of assists) story(d, entry);
  for (const { name: project, text, when, href } of fixes)
    d.line(
      `${mk('- ')}${link(project, href)}${dim(':')} ${esc(text)} ${dim(when)}`,
      opensLink(href),
    );
  d.blank();
  d.heading(2, 'My builds');
  for (const entry of [...builds, bumpkin]) story(d, entry);
  backLine(d);
  return d.lines;
}

// Notes and work entries keep their frontmatter in view, like real source files.

async function noteFile({ data, body }: Note): Promise<Line[]> {
  const { title, date, tags, draft } = data;
  const d = new Doc();
  d.line(mk('---'));
  d.line(yaml('date', isoDate(date)));
  if (tags.length) d.line(yaml('tags', `[${tags.join(', ')}]`));
  if (draft) d.line(yaml('draft', 'true'));
  d.line(mk('---'));
  d.heading(1, title);
  d.blank();
  await d.markdown(body ?? '');
  d.blank();
  backLine(d);
  return d.lines;
}

async function workFile({ data, body }: Work): Promise<Line[]> {
  const { title, role: workRole, stack, stat, summary, lesson } = data;
  const d = new Doc();
  d.line(mk('---'));
  d.line(yaml('role', workRole));
  d.line(yaml('stack', `[${stack.join(', ')}]`));
  if (stat) d.line(yaml(stat.label.toLowerCase(), stat.value));
  d.line(mk('---'));
  d.heading(1, title);
  d.blank();
  d.line(`<span class="em">${esc(summary)}</span>`);
  d.blank();
  d.heading(2, 'What I did');
  await d.markdown(body ?? '');
  if (lesson) {
    d.blank();
    d.heading(2, 'Lesson');
    d.line(`${dim('> ')}<span class="em">${esc(lesson)}</span>`);
  }
  d.blank();
  backLine(d);
  return d.lines;
}

/** The config files `pnpm dotfiles` copied, by their path from this folder. */
const dotfiles = import.meta.glob<string>('../dotfiles/**/*', {
  query: '?raw',
  import: 'default',
  eager: true,
});

async function dotfile(path: string, text: string): Promise<Line[]> {
  const lines = await highlight(text.trimEnd(), path.endsWith('.fish') ? 'fish' : 'text');
  return lines.map((h) => ({ h }));
}

const PALETTE = ['pink', 'org', 'yel', 'mint', 'cy', 'pur', 'lav'];
const TOOLS = ['Kubernetes', 'Playwright', 'AWS', 'Prometheus', 'Grafana'];
// Languages counted across work/ for the fetch bar, each with its colour. A language that no
// entry lists drops out of the bar, so add new ones here when a work entry starts using them.
const LANGS: Record<string, string> = {
  Go: 'cy',
  TypeScript: 'pur',
  'Node.js': 'mint',
  Python: 'yel',
  Java: 'org',
  PHP: 'lav',
  Rust: 'pink',
};

const go = (label: string, cmd: string) =>
  `<button type="button" class="fv" data-run="${esc(cmd)}">${label}</button>`;
const stagesText = (path: Stage[]) => path.map((p) => esc(p.data.stage)).join(' → ');

/** The B drawn with the desk's own dots; each dot's delay makes the colour sweep left to right. */
function dotB(): string {
  const gap = 16;
  const dots = B_DOTS.flatMap((row, y) =>
    row
      .split('')
      .flatMap((ch, x) =>
        ch === '#'
          ? [
              `<circle cx="${x * gap + 8}" cy="${y * gap + 8}" r="6" style="--d:${x * 70 + y * 25}ms"/>`,
            ]
          : [],
      ),
  );
  return `<svg class="dotb" width="${7 * gap}" height="${8 * gap}" aria-hidden="true">${dots.join('')}</svg>`;
}

function fetchView(work: Work[], path: Stage[]): string {
  const langs = Object.keys(LANGS)
    .map((l) => ({ l, n: work.filter((w) => w.data.stack.includes(l)).length }))
    .filter((x) => x.n > 0)
    .sort((a, b) => b.n - a.n);
  const row = (k: string, v: string) =>
    `<div><dt>${k}</dt><span class="lead" aria-hidden="true"></span><dd>${v}</dd></div>`;
  return [
    `<div class="fetch">${dotB()}<div class="fi">`,
    '<div class="u">benny<i>@</i>bennyyen.com</div>',
    '<div class="sep" aria-hidden="true">──────────────────────────</div>',
    '<dl>',
    row('role', esc(role)),
    row('location', `${esc(location)} (${timezone})`),
    row('path', go(stagesText(path), 'git log')),
    row('work', go(`${work.length} projects`, 'ls work')),
    row('tools', TOOLS.join(', ')),
    row('off hours', games.join(', ')),
    row('contact', go(esc(email), 'mail')),
    '</dl>',
    '<div class="lh">languages across work/</div>',
    `<div class="lbar" role="img" aria-label="${langs.map((x) => `${x.l}: ${x.n} of ${work.length} projects`).join(', ')}">`,
    ...langs.map((x) => `<i style="flex:${x.n};background:var(--${LANGS[x.l]})"></i>`),
    '</div><div class="lkey" aria-hidden="true">',
    ...langs.map(
      (x) => `<span><i style="background:var(--${LANGS[x.l]})"></i>${esc(x.l)} ${x.n}</span>`,
    ),
    '</div>',
    // The palette row: clicking it runs the hidden `rain`.
    '<button type="button" class="pal" data-run="rain" aria-label="rain">',
    ...PALETTE.map((c) => `<i style="background:var(--${c})"></i>`),
    '</button></div></div>',
  ].join('');
}

function neofetchView(work: Work[], path: Stage[]): string {
  const art = ['██████╗ ', '██╔══██╗', '██████╔╝', '██╔══██╗', '██████╔╝', '╚═════╝ ']
    .map((l, i) => `<span style="color:var(--${PALETTE[i]})">${l}</span>`)
    .join('\n');
  const row = (k: string, v: string) => `<dt>${k}</dt><dd>${v}</dd>`;
  return [
    `<div class="fetch neo"><pre aria-hidden="true">${art}</pre><div class="fi">`,
    '<div class="u">benny<i>@</i>bennyyen.com</div>',
    '<div class="sep" aria-hidden="true">──────────────────</div>',
    '<dl>',
    row('OS', 'bennyyen.com (Astro 7, static)'),
    row('Host', 'Cloudflare Workers'),
    row('Uptime', 'online since December 2026'),
    row('Packages', `${work.length} (${go('work/', 'ls work')})`),
    row('Shell', 'a small one, in your browser'),
    row('Editor', `${go('vim', 'vim .')} (read-only)`),
    row('Font', 'JetBrains Mono, Space Grotesk'),
    row('Theme', 'follows your system; the window stays dark'),
    row('Role', esc(role)),
    row('Path', stagesText(path)),
    row('Off hours', games.join(', ')),
    row('Contact', go(esc(email), 'mail')),
    '</dl><div class="blocks" aria-hidden="true">',
    ...[...PALETTE, 'tx'].map((c) => `<i style="background:var(--${c})"></i>`),
    '</div></div></div>',
  ].join('');
}

function logView(path: Stage[]): string {
  const commits = path.toReversed().map((p, i, all) => {
    const ref = i === 0 ? 'HEAD → main' : i === all.length - 1 ? 'origin' : '';
    const text = markdownLines(p.body ?? '').join(' ');
    return `<div><span class="g">*</span><span>${ref ? `<span class="ref">(${ref})</span> ` : ''}${esc(p.data.stage)}<small>${esc(text)}</small></span></div>`;
  });
  return `<div class="glog">${commits.join('')}</div>`;
}

const manView =
  () => `<div class="man"><b>BENNY(1)</b>                <span class="dim">User Commands</span>

<b>NAME</b>
       benny — ${esc(role.toLowerCase())}, based in ${esc(location)}

<b>SYNOPSIS</b>
       <b>benny</b> [<u>--build</u> tools] [<u>--own</u> the infrastructure underneath]

<b>DESCRIPTION</b>
       ${esc(lede)}

<b>SEE ALSO</b>
       <u>${esc(email)}</u>, <u>${esc(ghLabel)}</u>

<b>BUGS</b>
       Will start a match of Overwatch if left idle.
       The desk is not waterproof. Do not run <button type="button" class="run rain" data-run="rain"><span>rain</span></button>.</div>`;

const views = (work: Work[], path: Stage[]): TerminalData['views'] => ({
  // Its three commands run when clicked.
  curl: ansiHtml(card({ name, role, location, lede, email, website })).replace(
    /(curl \S+)(<span[^>]*>(\/\w+)<\/span>)/g,
    '<button type="button" class="fv" data-run="$1$3">$1$2</button>',
  ),
  curlWork: ansiHtml(
    workList(
      work.map((w) => w.data),
      website,
    ),
  ),
  whoami: `<span class="big">${esc(name)}<i>.</i></span>${esc(role)}, based in ${esc(location)}.\n${esc(lede)}`,
  who: `${name.toLowerCase()} · ${role.toLowerCase()}, ${location} · ${lede.split('. ')[0]}`,
  fetch: fetchView(work, path),
  neofetch: neofetchView(work, path),
  log: logView(path),
  man: manView(),
});

export async function terminalData(): Promise<TerminalData> {
  const work = await getWork();
  const path = await getPath();
  const notes = await getNotes();
  const resume = (await getResume()) !== null;

  const files: Record<string, Line[]> = {
    'README.md': readme(work, resume),
    'about.md': await about(path, notes.length > 0),
    'contact.md': contact(),
    'open-source.md': openSource(),
  };
  for (const note of notes) files[`notes/${note.id}.md`] = await noteFile(note);
  for (const entry of work) files[`work/${entry.id}.md`] = await workFile(entry);
  for (const [from, text] of Object.entries(dotfiles))
    files[from.replace('../dotfiles', '.config')] = await dotfile(from, text);

  return {
    files,
    notes: notes.map(({ id, data }) => ({
      file: `${id}.md`,
      title: data.title,
      date: isoDate(data.date),
      lang: data.lang,
    })),
    resume,
    email,
    github,
    views: views(work, path),
  };
}

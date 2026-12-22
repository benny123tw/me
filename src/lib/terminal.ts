// Builds the read-only file system the terminal homepage shows: README.md, about.md, contact.md,
// open-source.md, notes/<id>.md, work/<id>.md and my fish setup in .config/. Everything comes from
// the content it is given, src/data/ and src/dotfiles/. What commands such as `fetch` print is in
// terminal-views.ts.

import { assists, builds, bumpkin, fixes, intro, type Story } from '../data/open-source';
import {
  email,
  github,
  lede,
  location,
  name,
  outside,
  ownTalks,
  role,
  talk,
  type Item,
  type Text,
} from '../data/profile';
import type { Content, Note, Stage, Work } from './content';
import { isoDate } from './dates';
import { highlight } from './highlight';
import { esc } from './html';
import { bold, code, dim, link, markdownHtml, mk } from './markdown';
import { views } from './terminal-views';

/** One buffer line. */
export interface Line {
  /** Trusted HTML built here. Enter follows its first link: see src/scripts/terminal/links.ts. */
  h: string;
  /** Heading the line belongs to, shown in the status bar. */
  sec?: string;
  /** Heading lines, so ]] and [[ can jump between them. */
  jump?: boolean;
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

  heading(level: 1 | 2 | 3, text: string, after = '', file?: string) {
    this.sec = text;
    const marks = '#'.repeat(level) + ' ';
    const h = `<span class="h${level}">${mk(marks)}${esc(text)}</span>${after}`;
    this.line(file ? opens('file', file, h) : h, {
      jump: true,
      vt: file && `Enter → ${file}`,
    });
  }

  line(h: string, extra: Partial<Line> = {}) {
    const vt = h.includes('<a ') ? 'Enter to open' : undefined;
    this.lines.push({ h, sec: this.sec, ...extra, vt: extra.vt ?? vt });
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

/** A link to a file or a page, or one that runs a command that both the shell and vim have. */
const opens = (kind: 'file' | 'href' | 'run', target: string, html: string) =>
  `<a data-${kind}="${esc(target)}">${html}</a>`;

const ghLabel = github.replace(/^https?:\/\//, '');

const mailLine = (d: Doc) =>
  d.line(`${dim('→ ')}${opens('run', 'mail', esc(email))}`, { vt: 'Enter → :mail' });
const githubLine = (d: Doc) =>
  d.line(`${dim('→ ')}${opens('href', github, esc(ghLabel))}`, { vt: 'Enter to open GitHub' });
const backLine = (d: Doc) =>
  d.line(`${dim('← ')}${opens('file', 'README.md', 'back to README.md')}`, {
    vt: 'Enter to go back',
  });

/** Titled entries as a list. */
function listItems(d: Doc, items: Item[]) {
  for (const { title, text } of items) d.line(`${mk('- ')}${bold(title)}${dim(':')} ${rich(text)}`);
}

/** One entry of open-source.md: the story, then its links, each on a line Enter can follow. */
function story(d: Doc, { name, kind, lead, rest, quote, lesson, install, links }: Story) {
  d.heading(3, name, `  ${code(kind)}`);
  d.line(esc(lead));
  for (const text of rest) d.line(rich(text));
  if (quote) d.line(`${dim('> ')}<span class="em">“${esc(quote.text)}”</span> ${dim(quote.by)}`);
  if (lesson) d.line(`${dim('> ')}${bold('Lesson')}${dim(':')} ${rich(lesson)}`);
  if (install) d.line(`${dim('$ ')}${code(install)}`);
  for (const l of links) d.line(`${dim('→ ')}${link(l.label, l.href)}`);
  d.blank();
}

function readme(work: Work[], hasResume: boolean): Line[] {
  const d = new Doc();
  const fileLine = (file: string, what: string) =>
    d.line(`${dim('- ')}${opens('file', file, file)}  ${dim(what)}`);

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
    d.heading(3, data.title, `  ${code(data.stack.slice(0, 3).join(', '))}`, `work/${id}.md`);
    d.line(esc(data.summary));
    d.blank();
  }
  d.line(
    `${dim('<!-- ')}${esc(talk.before)}${talk.links.map((l) => link(l.label, l.href)).join(' and ')}${esc(talk.after)}${dim(' -->')}`,
    { vt: 'Enter to open the newer talk' },
  );
  d.blank();
  d.heading(2, 'More');
  fileLine('about.md', 'Path, talks, and life outside work');
  fileLine('open-source.md', 'Fixes for tools I use, and tools I built');
  if (hasResume)
    d.line(`${dim('- ')}${opens('href', '/resume', 'resume.pdf')}  ${dim('One page')}`);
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
  d.line(`${dim('→ ')}${opens('run', 'cp email', 'copy the address')}`, {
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
    d.line(`${mk('- ')}${link(project, href)}${dim(':')} ${esc(text)} ${dim(when)}`);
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

export async function terminalData(content: Content): Promise<TerminalData> {
  const { work, path, notes, hasNotes, hasResume } = content;
  const files: Record<string, Line[]> = {
    'README.md': readme(work, hasResume),
    'about.md': await about(path, hasNotes),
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
    resume: hasResume,
    email,
    github,
    views: views(content),
  };
}

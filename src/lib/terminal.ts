// Builds the read-only file system the terminal homepage shows: README.md, about.md, contact.md,
// open-source.md, notes/<id>.md, work/<id>.md and my fish setup in .config/. Everything comes from
// the content collections, src/data/ and src/dotfiles/.

import { getCollection } from 'astro:content';
import { assists, builds, bumpkin, fixes, intro, type Story, type Text } from '../data/open-source';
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
  type Item,
  website,
} from '../data/profile';
import { ansiHtml, card, workList } from './curl';
import { highlight } from './highlight';
import { esc } from './html';
import { bold, code, dim, link, markdownHtml, mk } from './markdown';
import { getNotes, isoDate } from './notes';
import { getResume } from './resume';
import { markdownLines } from './shell';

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

/** Titled entries as a list; Enter follows an entry's link. */
function listItems(d: Doc, items: Item[]) {
  for (const { title, text } of items) {
    const [before, site, after = ''] = text;
    const body = site ? `${esc(before)}${link(site.label, site.href)}${esc(after)}` : esc(before);
    d.line(
      `${mk('- ')}${bold(title)}${dim(':')} ${body}`,
      site ? { href: site.href, vt: 'Enter to open' } : {},
    );
  }
}

const rich = (text: Text) =>
  text.map((t) => (typeof t === 'string' ? esc(t) : link(t.label, t.href))).join('');

/** One entry of open-source.md: the story, then its links, each on a line Enter can follow. */
function story(d: Doc, { name, kind, lead, rest, quote, lesson, install, links }: Story) {
  d.heading(3, name, {}, `  ${code(kind)}`);
  d.line(esc(lead));
  for (const text of rest) {
    const site = text.find((t) => typeof t !== 'string');
    d.line(rich(text), site ? { href: site.href, vt: 'Enter to open' } : {});
  }
  if (quote) d.line(`${dim('> ')}<span class="em">“${esc(quote.text)}”</span> ${dim(quote.by)}`);
  if (lesson) {
    const site = lesson.find((t) => typeof t !== 'string');
    d.line(
      `${dim('> ')}${bold('Lesson')}${dim(':')} ${rich(lesson)}`,
      site ? { href: site.href, vt: 'Enter to open' } : {},
    );
  }
  if (install) d.line(`${dim('$ ')}${code(install)}`);
  for (const l of links) {
    d.line(`${dim('→ ')}${link(l.label, l.href)}`, { href: l.href, vt: 'Enter to open' });
  }
  d.blank();
}

/** The config files `pnpm dotfiles` copied, by their path from this folder. */
const dotfiles = import.meta.glob<string>('../dotfiles/**/*', {
  query: '?raw',
  import: 'default',
  eager: true,
});

export async function terminalData(): Promise<TerminalData> {
  const byOrder = (a: { data: { order: number } }, b: { data: { order: number } }) =>
    a.data.order - b.data.order;
  const work = (await getCollection('work')).sort(byOrder);
  const path = (await getCollection('path')).sort(byOrder);
  const notes = await getNotes();
  const resume = (await getResume()) !== null;
  const files: Record<string, Line[]> = {};
  const ghLabel = github.replace(/^https?:\/\//, '');

  // README.md
  const readme = new Doc();
  readme.heading(1, name);
  readme.line(`${esc(role)}, based in ${esc(location)}.`);
  readme.line(esc(lede));
  readme.blank();
  readme.line(`${dim('→ ')}<a data-href="${github}">${esc(ghLabel)}</a>`, {
    href: github,
    vt: 'Enter to open GitHub',
  });
  readme.line(`${dim('→ ')}<a data-cmd="mail">${esc(email)}</a>`, {
    cmd: 'mail',
    vt: 'Enter → :mail',
  });
  readme.line(
    '<span class="cm">&lt;!-- j/k to move · Enter to open · : for commands · Space for menu --&gt;</span>',
  );
  readme.blank();
  readme.heading(2, 'Work');
  readme.line('What I build and maintain.');
  readme.blank();
  for (const entry of work) {
    const file = `work/${entry.id}.md`;
    readme.heading(
      3,
      entry.data.title,
      { file, vt: `Enter → ${file}` },
      `  ${code(entry.data.stack.slice(0, 3).join(', '))}`,
    );
    readme.line(esc(entry.data.summary));
    readme.blank();
  }
  readme.line(
    `${dim('<!-- ')}${esc(talk.before)}${talk.links.map((l) => link(l.label, l.href)).join(' and ')}${esc(talk.after)}${dim(' -->')}`,
    { href: talk.links[0].href, vt: 'Enter to open the newer talk' },
  );
  readme.blank();
  readme.heading(2, 'More');
  readme.line(
    `${dim('- ')}<a data-file="about.md">about.md</a>  ${dim('Path, talks, and life outside work')}`,
    {
      file: 'about.md',
      vt: 'Enter to open',
    },
  );
  readme.line(
    `${dim('- ')}<a data-file="open-source.md">open-source.md</a>  ${dim('Fixes for tools I use, and tools I built')}`,
    {
      file: 'open-source.md',
      vt: 'Enter to open',
    },
  );
  if (resume)
    readme.line(`${dim('- ')}<a data-href="/resume">resume.pdf</a>  ${dim('One page')}`, {
      href: '/resume',
      vt: 'Enter to open',
    });
  readme.line(`${dim('- ')}<a data-file="contact.md">contact.md</a>  ${dim('Say hello')}`, {
    file: 'contact.md',
    vt: 'Enter to open',
  });
  files['README.md'] = readme.lines;

  // about.md
  const about = new Doc();
  about.heading(1, 'About');
  about.blank();
  about.heading(2, 'Path');
  about.line(dim('From testing software to building it.'));
  about.blank();
  for (const stage of path) {
    about.heading(3, stage.data.stage);
    await about.markdown(stage.body ?? '');
    about.blank();
  }
  about.heading(2, 'Talks');
  about.line(esc(ownTalks.intro));
  listItems(about, ownTalks.items);
  about.blank();
  about.heading(2, 'Outside work');
  listItems(about, outside(notes.length > 0));
  files['about.md'] = about.lines;

  // contact.md
  const contact = new Doc();
  contact.heading(1, 'Say hello');
  contact.blank();
  contact.line('Email is the best way to reach me.');
  contact.blank();
  contact.line(`${dim('→ ')}<a data-cmd="mail">${esc(email)}</a>`, {
    cmd: 'mail',
    vt: 'Enter → :mail',
  });
  contact.line(`${dim('→ ')}<a data-cmd="cp email">copy the address</a>`, {
    cmd: 'cp email',
    vt: 'Enter → :cp email',
  });
  contact.line(`${dim('→ ')}<a data-href="${github}">${esc(ghLabel)}</a>`, {
    href: github,
    vt: 'Enter to open GitHub',
  });
  files['contact.md'] = contact.lines;

  // open-source.md
  const open = new Doc();
  open.heading(1, 'Open source');
  open.line(esc(intro.replace(/^Open source: (.)/, (_, c: string) => c.toUpperCase())));
  open.blank();
  open.heading(2, 'Assists');
  for (const entry of assists) story(open, entry);
  for (const { name: project, text, when, href } of fixes) {
    open.line(`${mk('- ')}${link(project, href)}${dim(':')} ${esc(text)} ${dim(when)}`, {
      href,
      vt: 'Enter to open',
    });
  }
  open.blank();
  open.heading(2, 'My builds');
  for (const entry of [...builds, bumpkin]) story(open, entry);
  open.line(`${dim('← ')}<a data-file="README.md">back to README.md</a>`, {
    file: 'README.md',
    vt: 'Enter to go back',
  });
  files['open-source.md'] = open.lines;

  // notes/<id>.md and work/<id>.md, with the frontmatter left in view like real source files.
  for (const note of notes) {
    const { title, date, tags, draft } = note.data;
    const d = new Doc();
    d.line(mk('---'));
    d.line(yaml('date', isoDate(date)));
    if (tags.length) d.line(yaml('tags', `[${tags.join(', ')}]`));
    if (draft) d.line(yaml('draft', 'true'));
    d.line(mk('---'));
    d.heading(1, title);
    d.blank();
    await d.markdown(note.body ?? '');
    d.blank();
    d.line(`${dim('← ')}<a data-file="README.md">back to README.md</a>`, {
      file: 'README.md',
      vt: 'Enter to go back',
    });
    files[`notes/${note.id}.md`] = d.lines;
  }
  for (const entry of work) {
    const d = new Doc();
    const { title, role: workRole, stack, stat, summary, lesson } = entry.data;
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
    await d.markdown(entry.body ?? '');
    if (lesson) {
      d.blank();
      d.heading(2, 'Lesson');
      d.line(`${dim('> ')}<span class="em">${esc(lesson)}</span>`);
    }
    d.blank();
    d.line(`${dim('← ')}<a data-file="README.md">back to README.md</a>`, {
      file: 'README.md',
      vt: 'Enter to go back',
    });
    files[`work/${entry.id}.md`] = d.lines;
  }

  for (const [path, text] of Object.entries(dotfiles)) {
    const lines = await highlight(text.trimEnd(), path.endsWith('.fish') ? 'fish' : 'text');
    files[path.replace('../dotfiles', '.config')] = lines.map((h) => ({ h }));
  }

  const stages = path.map((p) => esc(p.data.stage)).join(' → ');
  const offHours = games.join(', ');
  const tools = ['Kubernetes', 'Playwright', 'AWS', 'Prometheus', 'Grafana'];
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
  const langs = Object.keys(LANGS)
    .map((l) => ({ l, n: work.filter((w) => w.data.stack.includes(l)).length }))
    .filter((x) => x.n > 0)
    .sort((a, b) => b.n - a.n);
  const palette = ['pink', 'org', 'yel', 'mint', 'cy', 'pur', 'lav'];

  /** The B drawn with the desk's own dots; each dot's delay makes the colour sweep left to right. */
  const dotB = () => {
    const rows = [
      '######.',
      '##..##.',
      '##..##.',
      '#####..',
      '##...##',
      '##...##',
      '##...##',
      '######.',
    ];
    const gap = 16;
    const dots = rows.flatMap((row, y) =>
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
  };
  const go = (label: string, cmd: string) =>
    `<button type="button" class="fv" data-run="${esc(cmd)}">${label}</button>`;
  const row = (k: string, v: string) =>
    `<div><dt>${k}</dt><span class="lead" aria-hidden="true"></span><dd>${v}</dd></div>`;

  const neoArt = ['██████╗ ', '██╔══██╗', '██████╔╝', '██╔══██╗', '██████╔╝', '╚═════╝ ']
    .map((l, i) => `<span style="color:var(--${palette[i]})">${l}</span>`)
    .join('\n');
  const neoRow = (k: string, v: string) => `<dt>${k}</dt><dd>${v}</dd>`;

  const views = {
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
    fetch: [
      `<div class="fetch">${dotB()}<div class="fi">`,
      '<div class="u">benny<i>@</i>bennyyen.com</div>',
      '<div class="sep" aria-hidden="true">──────────────────────────</div>',
      '<dl>',
      row('role', esc(role)),
      row('location', `${esc(location)} (${timezone})`),
      row('path', go(stages, 'git log')),
      row('work', go(`${work.length} projects`, 'ls work')),
      row('tools', tools.join(', ')),
      row('off hours', offHours),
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
      ...palette.map((c) => `<i style="background:var(--${c})"></i>`),
      '</button></div></div>',
    ].join(''),
    neofetch: [
      `<div class="fetch neo"><pre aria-hidden="true">${neoArt}</pre><div class="fi">`,
      '<div class="u">benny<i>@</i>bennyyen.com</div>',
      '<div class="sep" aria-hidden="true">──────────────────</div>',
      '<dl>',
      neoRow('OS', 'bennyyen.com (Astro 7, static)'),
      neoRow('Host', 'Cloudflare Workers'),
      neoRow('Uptime', 'online since December 2026'),
      neoRow('Packages', `${work.length} (${go('work/', 'ls work')})`),
      neoRow('Shell', 'a small one, in your browser'),
      neoRow('Editor', `${go('vim', 'vim .')} (read-only)`),
      neoRow('Font', 'JetBrains Mono, Space Grotesk'),
      neoRow('Theme', 'follows your system; the window stays dark'),
      neoRow('Role', esc(role)),
      neoRow('Path', stages),
      neoRow('Off hours', offHours),
      neoRow('Contact', go(esc(email), 'mail')),
      '</dl><div class="blocks" aria-hidden="true">',
      ...[...palette, 'tx'].map((c) => `<i style="background:var(--${c})"></i>`),
      '</div></div></div>',
    ].join(''),
    log: `<div class="glog">${[...path]
      .reverse()
      .map((p, i, all) => {
        const ref = i === 0 ? 'HEAD → main' : i === all.length - 1 ? 'origin' : '';
        const text = markdownLines(p.body ?? '').join(' ');
        return `<div><span class="g">*</span><span>${ref ? `<span class="ref">(${ref})</span> ` : ''}${esc(p.data.stage)}<small>${esc(text)}</small></span></div>`;
      })
      .join('')}</div>`,
    man: `<div class="man"><b>BENNY(1)</b>                <span class="dim">User Commands</span>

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
       The desk is not waterproof. Do not run <button type="button" class="run rain" data-run="rain"><span>rain</span></button>.</div>`,
  };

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
    views,
  };
}

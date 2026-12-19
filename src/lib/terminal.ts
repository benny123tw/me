// Builds the read-only file system the terminal homepage shows: README.md, about.md, contact.md
// and one work/<id>.md per work entry. Everything comes from the content collections and
// src/data/profile.ts, so the terminal and /about never disagree.

import { getCollection } from 'astro:content';
import { email, github, lede, location, name, outside, role, talk } from '../data/profile';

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
}

export interface TerminalData {
  files: Record<string, Line[]>;
  root: string[];
  work: string[];
  email: string;
  github: string;
  views: { whoami: string; fetch: string; log: string; man: string };
}

const esc = (s: string) =>
  s.replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] ?? c,
  );

const mk = (s: string) => `<span class="mk">${esc(s)}</span>`;
const dim = (s: string) => `<span class="q">${esc(s)}</span>`;

/** Inline Markdown: keeps the syntax visible, the way an editor shows a source file. */
function inline(text: string): string {
  return esc(text)
    .replace(/\*\*(.+?)\*\*/g, (_, t: string) => `${mk('**')}<b class="b">${t}</b>${mk('**')}`)
    .replace(/`([^`]+)`/g, (_, t: string) => `<span class="code">${t}</span>`)
    .replace(
      /\[([^\]]+)\]\(([^)]+)\)/g,
      (_, t: string, u: string) => `${mk('[')}<a data-href="${u}">${t}</a>${mk(']')}`,
    );
}

/**
 * Turns a Markdown body into logical lines: wrapped paragraphs and list items become one line
 * each (the browser wraps them), and blank lines between blocks stay.
 */
export function markdownLines(body: string): string[] {
  const out: string[] = [];
  for (const block of body.trim().split(/\n\s*\n/)) {
    if (out.length) out.push('');
    const items: string[] = [];
    for (const raw of block.split('\n')) {
      if (/^\s*(?:[-*]|\d+\.)\s/.test(raw) || !items.length) items.push(raw.trimEnd());
      else items[items.length - 1] += ' ' + raw.trim();
    }
    out.push(...items);
  }
  return out;
}

function highlight(line: string): string {
  const list = /^(\s*)([-*]|\d+\.)\s+(.*)$/.exec(line);
  if (list) return `${list[1]}${mk(list[2] + ' ')}${inline(list[3])}`;
  const quote = /^>\s?(.*)$/.exec(line);
  if (quote) return `${dim('> ')}<span class="em">${inline(quote[1])}</span>`;
  return inline(line);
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

  markdown(body: string) {
    for (const l of markdownLines(body)) this.line(highlight(l));
  }
}

const yaml = (key: string, value: string) =>
  `<span class="yk">${esc(key)}:</span> <span class="yv">${esc(value)}</span>`;

export async function terminalData(): Promise<TerminalData> {
  const byOrder = (a: { data: { order: number } }, b: { data: { order: number } }) =>
    a.data.order - b.data.order;
  const work = (await getCollection('work')).sort(byOrder);
  const path = (await getCollection('path')).sort(byOrder);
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
    `${dim('→ ')}<a data-href="/about">/about</a>  ${dim('the same, as a regular page')}`,
    {
      href: '/about',
      vt: 'Enter to open',
    },
  );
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
      `  <span class="code">${esc(entry.data.stack.slice(0, 3).join(', '))}</span>`,
    );
    readme.line(esc(entry.data.summary));
    readme.blank();
  }
  readme.line(
    `${dim('<!-- ')}${esc(talk.before)}<a data-href="${talk.href}">${esc(talk.label)}</a>${esc(talk.after)}${dim(' -->')}`,
    { href: talk.href, vt: 'Enter to open the talk' },
  );
  readme.blank();
  readme.heading(2, 'More');
  readme.line(
    `${dim('- ')}<a data-file="about.md">about.md</a>  ${dim('Path, and life outside work')}`,
    {
      file: 'about.md',
      vt: 'Enter to open',
    },
  );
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
    about.markdown(stage.body ?? '');
    about.blank();
  }
  about.heading(2, 'Outside work');
  for (const { title, text } of outside) {
    const [before, link, after = ''] = text;
    const body = link
      ? `${esc(before)}<a data-href="${link.href}">${esc(link.label)}</a>${esc(after)}`
      : esc(before);
    about.line(
      `${mk('- ')}<b class="b">${esc(title)}</b>${dim(':')} ${body}`,
      link ? { href: link.href, vt: 'Enter to open' } : {},
    );
  }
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

  // work/<id>.md, with the frontmatter left in view like a real source file.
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
    d.markdown(entry.body ?? '');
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

  const stacks = ['Go', 'TypeScript', 'Kubernetes', 'Playwright'];
  const views = {
    whoami: `<span class="big">${esc(name)}<i>.</i></span>${esc(role)}, based in ${esc(location)}.\n${esc(lede)}`,
    fetch: `<div class="fetch"><pre aria-hidden="true">██████╗
██╔══██╗
██████╔╝
██╔══██╗
██████╔╝
╚═════╝ </pre><dl>
<dt class="u">benny<i>@</i>bennyyen.com</dt><dd class="sep">────────────────────────</dd>
<dt>role</dt><dd>${esc(role)}</dd>
<dt>location</dt><dd>${esc(location)} (UTC+8)</dd>
<dt>path</dt><dd>${path.map((p) => esc(p.data.stage)).join(' → ')}</dd>
<dt>stack</dt><dd>${stacks.join(', ')}</dd>
<dt>work</dt><dd>${work.length} projects in work/</dd>
<dt>off hours</dt><dd>Overwatch, Apex Legends</dd>
<dt>contact</dt><dd>${esc(email)}</dd></dl></div>`,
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
       <u>${esc(email)}</u>, <u>${esc(ghLabel)}</u>, <u>/about</u>

<b>BUGS</b>
       Will start a match of Overwatch if left idle.</div>`,
  };

  return {
    files,
    root: ['README.md', 'about.md', 'contact.md'],
    work: work.map((e) => `${e.id}.md`),
    email,
    github,
    views,
  };
}

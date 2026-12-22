// What the terminal's commands print about me, as HTML: fetch, neofetch, git log, man, whoami and
// curl. The shell and vim show the same ones.

import {
  email,
  games,
  github,
  lede,
  location,
  name,
  role,
  timezone,
  website,
} from '../data/profile';
import type { Content, Stage, Work } from './content';
import { ansiHtml, B_DOTS, card, workList } from './curl';
import { esc } from './html';
import { markdownLines } from './shell';
import type { TerminalData } from './terminal';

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
       <u>${esc(email)}</u>, <u>${esc(github.replace(/^https?:\/\//, ''))}</u>

<b>BUGS</b>
       Will start a match of Overwatch if left idle.
       The desk is not waterproof. Do not run <button type="button" class="run rain" data-run="rain"><span>rain</span></button>.</div>`;

export const views = ({ work, path }: Content): TerminalData['views'] => ({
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

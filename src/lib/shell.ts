// The terminal homepage's small pieces of logic, kept free of the DOM and of Astro so unit tests
// can import them (src/lib/shell.test.ts). src/scripts/terminal.ts and src/lib/terminal.ts use
// them with the site's real files and commands.

// The file system is only a list of file paths from home, such as `work/oauth-sdks.md`. The
// directories are whatever those paths go through.

/** The current directory: `~`, or a path that starts with `~/`. */
export type Cwd = string;

export const HOME_DIR = '/home/benny';

/** Hidden files, as `ls` sees them: only `ls -a` lists `.config/`. */
const hidden = (path: string) => path.startsWith('.');
/** `work/oauth-sdks.md` without its directory. */
const base = (f: string) => f.slice(f.lastIndexOf('/') + 1);

/**
 * The path from home that an input means in cwd, or null outside home: `../about.md` in `~/work`
 * is `about.md`. Home itself is empty, and `cd ..` stays there.
 */
function fromHome(cwd: Cwd, input: string): string | null {
  const path = input.replace(new RegExp(`^${HOME_DIR}(?=/|$)`), '~');
  if (path.startsWith('/')) return null;
  const out: string[] = [];
  for (const part of (/^~(?:\/|$)/.test(path) ? path : `${cwd}/${path}`).split('/').slice(1)) {
    if (part === '..') out.pop();
    else if (part && part !== '.') out.push(part);
  }
  return out.join('/');
}

/**
 * Turns a Markdown body into logical lines: wrapped paragraphs and list items become one line
 * each (the browser wraps them), and blank lines between blocks stay. Fenced code is copied line
 * by line, indentation and blank lines included. Chinese joins without a space.
 */
export function markdownLines(body: string): string[] {
  const out: string[] = [];
  let fenced = false;
  // Whether the next line of text continues the last one.
  let open = false;
  for (const raw of body.trim().split('\n')) {
    const line = raw.trimEnd();
    const fence = /^\s*```/.test(line);
    if (fenced || fence) {
      out.push(line);
      if (fence) fenced = !fenced;
      open = false;
    } else if (!line) {
      if (out.at(-1) !== '') out.push('');
      open = false;
    } else if (/^(?:#{1,6}\s|\||---$)/.test(line)) {
      // Headings, table rows and rules are always lines of their own.
      out.push(line);
      open = false;
    } else if (open && !/^\s*(?:[-*]|\d+\.)\s/.test(line)) {
      const last = out[out.length - 1];
      const next = last.startsWith('>') ? line.replace(/^>\s?/, '') : line.trim();
      const glue =
        /[\p{Script=Han}，。、；：！？」）]$/u.test(last) && /^[\p{Script=Han}「（]/u.test(next);
      out[out.length - 1] = last + (glue ? '' : ' ') + next;
    } else {
      out.push(line);
      open = true;
    }
  }
  return out;
}

/**
 * Finds the file a path typed in cwd means: exact (`about.md`), without `.md` (`about`) or an
 * unambiguous prefix (`work/oauth`). A path from home works in every directory, and a file is
 * found from home without its directory (`oauth-sdks`). A hidden file needs its whole name then.
 */
export function resolveFile(files: readonly string[], input: string, cwd: Cwd = '~') {
  const path = fromHome(cwd, input);
  if (!path) return null;
  for (const p of [path, input]) {
    const f = files.find((x) => x === p || x === `${p}.md`);
    if (f) return f;
  }
  const named = files.find((x) => base(x) === path || base(x) === `${path}.md`);
  if (named) return named;
  if (path.length > 1) {
    const m = files.filter((f) => f.startsWith(path) || (!hidden(f) && base(f).startsWith(path)));
    if (m.length === 1) return m[0];
  }
  return null;
}

/** The URL hash for a file: `#readme`, `#about`, `#oauth-sdks`, `#notes/<id>`, `#.config/…`. */
export const fileToHash = (f: string) =>
  f === 'README.md' ? 'readme' : f.replace(/^work\//, '').replace(/\.md$/, '');

/** The file a URL hash opens, the reverse of fileToHash; `#vim` opens the README too. */
export function hashToFile(files: readonly string[], h: string): string | null {
  if (!h) return null;
  if (h === 'vim' || h === 'readme') return 'README.md';
  return [h, `${h}.md`, `work/${h}.md`].find((f) => files.includes(f)) ?? null;
}

/** curl options that take the next word as their value. */
const CURL_VALUES =
  /^(?:-[AHXdemou]|--(?:data|header|max-time|output|referer|request|user|user-agent))$/;

/** The host and path in `curl <args>`, or null without an address. */
export function curlTarget(args: readonly string[]): { host: string; path: string } | null {
  const url = args.find((a, i) => !a.startsWith('-') && !CURL_VALUES.test(args[i - 1] ?? ''));
  if (!url) return null;
  const [, host, path] = /^(?:https?:\/\/)?([^/?#]*)([^?#]*)/i.exec(url) ?? [];
  return host ? { host: host.toLowerCase(), path: path.replace(/\/$/, '') || '/' } : null;
}

/** Where `cd <input>` goes from cwd, or null when there is no such directory. */
export function resolveDir(cwd: Cwd, input: string, files: readonly string[]): Cwd | null {
  const path = fromHome(cwd, input);
  if (path === '') return '~';
  return path && files.some((f) => f.startsWith(`${path}/`)) ? `~/${path}` : null;
}

/** What a directory holds: its files, then its directories, each with a `/` at the end. */
export function listDir(dir: Cwd, files: readonly string[], all = false): string[] {
  const inside = files.flatMap((f) =>
    `~/${f}`.startsWith(`${dir}/`) ? [f.slice(dir.length - 1)] : [],
  );
  const names = inside.map((f) => f.replace(/\/.*$/, '/')).filter((n) => all || !hidden(n));
  return [
    ...names.filter((n) => !n.endsWith('/')),
    ...new Set(names.filter((n) => n.endsWith('/'))),
  ];
}

export interface Completable {
  names: readonly string[];
  /** What Tab offers after it. `files` includes the directories on the way to them. */
  completes?: 'files' | 'directories';
}

export interface Completion {
  commands: readonly Completable[];
  cwd: Cwd;
  files: readonly string[];
}

/**
 * Tab completion for the shell prompt: the command name while there is no space, then what is in
 * the directory typed so far for commands that take a path. Hidden names need their dot. Each
 * result is the whole line.
 */
export function completeLine(v: string, { commands, cwd, files }: Completion): string[] {
  const i = v.lastIndexOf(' ');
  if (i < 0) return commands.flatMap(({ names }) => names).filter((n) => n.startsWith(v));
  const name = v.split(' ')[0];
  const completes = commands.find(({ names }) => names.includes(name))?.completes;
  if (!completes) return [];
  const part = v.slice(Math.max(i, v.lastIndexOf('/')) + 1);
  const head = v.slice(0, v.length - part.length);
  const dir = resolveDir(cwd, head.slice(i + 1), files);
  if (!dir) return [];
  const list = listDir(dir, files, hidden(part));
  if (cwd !== '~' && head.length === i + 1) list.push('../');
  return list
    .filter((e) => e.startsWith(part) && (completes === 'files' || e.endsWith('/')))
    .map((e) => head + e);
}

/** The grey text after the cursor: the rest of the first line in pool that extends v. */
export function ghostText(v: string, pool: readonly string[]): string {
  if (!v) return '';
  const hit = pool.find((x) => x.startsWith(v) && x.length > v.length);
  return hit ? hit.slice(v.length) : '';
}

/** Candidates for vim's `:` line: file names after `:e`, `:edit` or `:open`, else commands. */
export function vimMatches(v: string, files: readonly string[], cmds: readonly string[]): string[] {
  const m = /^(e|edit|open) (.*)$/.exec(v);
  if (m) {
    return files
      .filter((f) => f.startsWith(m[2]) || base(f).startsWith(m[2]))
      .map((f) => `${m[1]} ${f}`);
  }
  return cmds.filter((n) => n.startsWith(v));
}

/**
 * Fuzzy match for the finder: every query character must appear in order. Consecutive letters
 * and letters at word starts score higher, gaps and long targets lower. `idx` holds the matched
 * positions, for highlighting. Case is ignored.
 */
export function fuzzy(query: string, s: string): { score: number; idx: number[] } | null {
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

/**
 * How long a command took, as the prompt shows it: `4s`, `1m 5s` or `1h 0m 9s`. Like Tide, it
 * stays empty below three seconds.
 */
export function took(ms: number): string {
  const s = Math.floor(ms / 1000);
  if (s < 3) return '';
  const h = Math.floor(s / 3600);
  const m = Math.floor(s / 60) % 60;
  return `${h ? `${h}h ` : ''}${h || m ? `${m}m ` : ''}${s % 60}s`;
}

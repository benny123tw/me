// The terminal homepage's small pieces of logic, kept free of the DOM and of Astro so unit tests
// can import them (src/lib/shell.test.ts). src/scripts/terminal.ts and src/lib/terminal.ts use
// them with the site's real files and commands.

export type Dir = 'notes' | 'work';
export type Cwd = '~' | `~/${Dir}`;
/** The files in each directory. A directory without files is left out. */
export type Dirs = Partial<Record<Dir, string[]>>;

const dirNames = (dirs: Dirs) => Object.keys(dirs) as Dir[];
/** `work/oauth-sdks.md` without its directory. */
const base = (f: string) => f.slice(f.indexOf('/') + 1);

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
 * Finds the file a path means: exact (`about.md`), without `.md` (`about`), without its
 * directory (`oauth-sdks`), or an unambiguous prefix (`work/oauth`). `./`, `~/` and `../` are
 * ignored, since every file is reachable from every directory.
 */
export function resolveFile(files: readonly string[], input: string): string | null {
  const path = input
    .replace(/^\.\//, '')
    .replace(/^~\//, '')
    .replace(/^\.\.\//, '');
  for (const name of [path, `${path}.md`]) {
    const f = files.includes(name) ? name : files.find((x) => base(x) === name);
    if (f) return f;
  }
  if (path.length > 1) {
    const m = files.filter((f) => f.startsWith(path) || base(f).startsWith(path));
    if (m.length === 1) return m[0];
  }
  return null;
}

/** The URL hash for a file: `#readme`, `#about`, `#oauth-sdks`, `#notes/<id>`. */
export const fileToHash = (f: string) =>
  f === 'README.md' ? 'readme' : f.replace(/^work\//, '').replace(/\.md$/, '');

/** The file a URL hash opens, the reverse of fileToHash; `#vim` opens the README too. */
export function hashToFile(files: readonly string[], h: string): string | null {
  if (!h) return null;
  if (h === 'vim' || h === 'readme') return 'README.md';
  if (files.includes(`${h}.md`)) return `${h}.md`;
  if (files.includes(`work/${h}.md`)) return `work/${h}.md`;
  return null;
}

/** Where `cd <input>` goes from cwd, or null when there is no such directory. */
export function resolveDir(cwd: Cwd, input: string, dirs: Dirs): Cwd | null {
  const d = input.replace(/\/$/, '');
  if (!d || d === '.') return cwd;
  if (d === '~' || d === '..' || d === '/home/benny') return '~';
  const dir = dirNames(dirs).find(
    (x) => (d === x && cwd === '~') || d === `~/${x}` || d === `../${x}`,
  );
  return dir ? `~/${dir}` : null;
}

/** What `ls` lists in cwd: the root files and the directories, or a directory's files and `../`. */
export const listDir = (cwd: Cwd, root: readonly string[], dirs: Dirs) =>
  cwd === '~'
    ? [...root, ...dirNames(dirs).map((d) => `${d}/`)]
    : [...(dirs[cwd.slice(2) as Dir] ?? []), '../'];

/** A path typed in cwd, seen from home: `oauth-sdks` in `~/work` is `work/oauth-sdks`. */
export const fromHome = (cwd: Cwd, path: string) =>
  cwd === '~' || !path || path.includes('/') ? path : `${cwd.slice(2)}/${path}`;

export interface Completion {
  /** Every command name. */
  names: readonly string[];
  /** Commands whose argument is a path. */
  pathCmds: readonly string[];
  /** What the current directory holds (listDir). */
  entries: readonly string[];
}

/**
 * Tab completion for the shell prompt: the command name while there is no space, then entries
 * of the current directory for commands that take a path (only directories for `cd`). Each
 * result is the whole line.
 */
export function completeLine(v: string, { names, pathCmds, entries }: Completion): string[] {
  const i = v.lastIndexOf(' ');
  if (i < 0) return names.filter((n) => n.startsWith(v));
  const c = v.split(' ')[0];
  if (!pathCmds.includes(c)) return [];
  const head = v.slice(0, i + 1);
  const part = v.slice(i + 1);
  return entries
    .filter((e) => e.startsWith(part) && (c !== 'cd' || e.endsWith('/')))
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

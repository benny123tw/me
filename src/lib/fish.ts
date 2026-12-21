// The parts of fish that the homepage shell copies: quotes, variables, `set`, `sleep` times and line
// editing.
// Like src/lib/shell.ts, this file has no DOM and no Astro, so unit tests can import it.

/** A fish variable is a list of values. */
export type Vars = Map<string, string[]>;
/** What a command prints, and its exit code. */
export interface Result {
  out: string;
  code: number;
}

/**
 * Splits a line into words as fish does. Quotes keep spaces, and `$name` becomes the variable's
 * values: one word each, or one word in all inside double quotes. A quote that is never closed is
 * an ordinary character, because this prompt has no second line to close it on.
 */
export function words(line: string, vars: Vars): string[] {
  const out: string[] = [];
  let word: string | null = null;
  let quote = '';
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    const name = quote === "'" || c !== '$' ? '' : (/^\w+/.exec(line.slice(i + 1))?.[0] ?? '');
    if (name) {
      const values = vars.get(name) ?? [];
      i += name.length;
      if (quote) word += values.join(' ');
      else if (values.length) {
        out.push(...values.slice(0, -1).map((v, n) => (n ? '' : (word ?? '')) + v));
        word = (values.length > 1 ? '' : (word ?? '')) + values[values.length - 1];
      }
    } else if (quote ? c === quote : (c === '"' || c === "'") && line.includes(c, i + 1)) {
      quote = quote ? '' : c;
      word ??= '';
    } else if (!quote && /\s/.test(c)) {
      if (word !== null) out.push(word);
      word = null;
    } else word = (word ?? '') + c;
  }
  if (word !== null) out.push(word);
  return out;
}

const show = (values: readonly string[]) =>
  values.map((v) => (values.length > 1 || !/^[\w/.:@%+=,~-]+$/.test(v) ? `'${v}'` : v)).join(' ');

/** Variables the shell itself keeps, which `set` may not change. */
const READONLY = ['PWD', 'status', 'version'];
const LONG = ['export', 'unexport', 'global', 'local', 'function', 'universal', 'erase', 'query'];

/**
 * The `set` command: lists the variables, sets one, or with -e erases and with -q looks for them.
 * There is only one scope here, so -x, -g, -l, -f, -U and -u are accepted and change nothing.
 */
export function set(args: readonly string[], vars: Vars): Result {
  const at = args.findIndex((x) => !x.startsWith('-'));
  const flags = args.slice(0, at < 0 ? args.length : at);
  const [name, ...values] = at < 0 ? [] : args.slice(at);
  const bad = flags.find((f) => !(LONG.includes(f.slice(2)) || /^-[xuglfUeq]+$/.test(f)));
  if (bad) return { out: `set: ${bad}: unknown option`, code: 2 };
  const has = (short: string, long: string) =>
    flags.some((f) => f === long || (!f.startsWith('--') && f.includes(short)));
  if (name === undefined) {
    const list = [...vars].sort(([a], [b]) => (a < b ? -1 : 1));
    return { out: list.map(([n, v]) => `${n} ${show(v)}`.trimEnd()).join('\n'), code: 0 };
  }
  const names = [name, ...values];
  if (has('q', '--query')) return { out: '', code: names.filter((n) => !vars.has(n)).length };
  const erase = has('e', '--erase');
  const targets = erase ? names : [name];
  const invalid = targets.find((n) => !/^\w+$/.test(n));
  if (invalid !== undefined) return { out: `set: ${invalid}: invalid variable name`, code: 2 };
  const fixed = targets.find((n) => READONLY.includes(n));
  if (fixed) return { out: `set: Tried to change the read-only variable '${fixed}'`, code: 1 };
  if (erase) return { out: '', code: names.map((n) => vars.delete(n)).includes(false) ? 4 : 0 };
  vars.set(name, values);
  return { out: '', code: 0 };
}

/** The milliseconds `sleep` waits for `3`, `1.5s` or `2m`, or null if that is not a time. */
export function sleepMs(time: string): number | null {
  const m = /^(\d+\.?\d*|\.\d+)([smhd]?)$/.exec(time);
  if (!m) return null;
  return Number(m[1]) * { '': 1000, s: 1000, m: 6e4, h: 36e5, d: 864e5 }[m[2] as 's']!;
}

/** The prompt's line, its selection (or the cursor, when from equals to) and the last cut text. */
export interface Edit {
  line: string;
  from: number;
  to: number;
  cut: string;
}

/**
 * fish's keys for the line, all with Ctrl: `u` cuts everything before the cursor, `k` everything
 * after it, and `y` puts the last cut back. A selection is part of what they cut or replace.
 */
export function editLine(key: 'u' | 'k' | 'y', { line, from, to, cut }: Edit): Edit {
  if (key === 'y') {
    const at = from + cut.length;
    return { line: line.slice(0, from) + cut + line.slice(to), from: at, to: at, cut };
  }
  const [start, end] = key === 'u' ? [0, to] : [from, line.length];
  return {
    line: line.slice(0, start) + line.slice(end),
    from: start,
    to: start,
    cut: line.slice(start, end) || cut,
  };
}

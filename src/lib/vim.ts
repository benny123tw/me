// The parts of the homepage's vim that don't need the page, so that they can be tested: reading
// keys, finding lines and moving between windows. src/scripts/terminal/vim/ draws the rest.

/** The start of a command: a count, then the first key of a pair. */
export interface Typed {
  count: string;
  first: string;
}
export const NOTHING: Typed = { count: '', first: '' };

export interface KeyRead {
  typed: Typed;
  /** Set once the keys make a command, such as `j`, `5j` or `gg`. */
  command?: { keys: string; count?: number };
}

const PAIRS = ['gg', ']]', '[['];

export function readKey({ count, first }: Typed, key: string): KeyRead {
  if (/^[0-9]$/.test(key) && (key !== '0' || (count && !first)))
    return { typed: { count: first ? key : count + key, first: '' } };
  const command = { count: Number(count) || undefined };
  if (first && PAIRS.includes(first + key))
    return { typed: NOTHING, command: { ...command, keys: first + key } };
  // A key that doesn't finish the pair counts on its own: g, j is j.
  if (PAIRS.some((pair) => pair.startsWith(key))) return { typed: { count, first: key } };
  return { typed: NOTHING, command: { ...command, keys: key } };
}

/** The line after or before this one, of some lines in order. Undefined past the last. */
export const nextLine = (lines: number[], from: number, step: 1 | -1): number | undefined =>
  step > 0 ? lines.find((line) => line > from) : lines.findLast((line) => line < from);

/** The match that `n` or `N` goes to. Like vim, it starts over at the other end. */
export const nextMatch = (matches: number[], from: number, step: 1 | -1): number | undefined =>
  nextLine(matches, from, step) ?? matches.at(step > 0 ? 0 : -1);

/** The lines that contain the text, in any case. None for an empty search. */
export function findLines(lines: string[], text: string): number[] {
  const wanted = text.toLowerCase();
  if (!wanted) return [];
  return lines.flatMap((line, i) => (line.toLowerCase().includes(wanted) ? [i] : []));
}

/** The position in the status line, as vim's ruler writes it. */
export function ruler(line: number, count: number): string {
  const place =
    line === 0 ? 'Top' : line === count - 1 ? 'Bot' : `${Math.round((line / (count - 1)) * 100)}%`;
  return `Ln ${line + 1}/${count} · ${place}`;
}

export type Win = 'tree' | 'buf' | 'split';

/**
 * The windows to move between, from left to right. On narrow screens a split covers the buffer,
 * so it is left out unless Escape already put the cursor there.
 */
export function openWindows(view: {
  tree: boolean;
  split: boolean;
  narrow: boolean;
  active: Win;
}): Win[] {
  const { tree, split, narrow, active } = view;
  const open: Win[] = [];
  if (tree) open.push('tree');
  if (!split || !narrow || active === 'buf') open.push('buf');
  if (split) open.push('split');
  return open;
}

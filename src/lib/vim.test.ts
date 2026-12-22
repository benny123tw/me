import { describe, expect, it } from 'vite-plus/test';
import {
  findLines,
  nextLine,
  nextMatch,
  NOTHING,
  openWindows,
  readKey,
  ruler,
  type Typed,
} from './vim';

/** The commands that some keys make, written as vim users do: 5gg. */
function commands(keys: string) {
  let typed: Typed = NOTHING;
  const made: string[] = [];
  for (const key of keys) {
    const read = readKey(typed, key);
    typed = read.typed;
    if (read.command) made.push(`${read.command.count ?? ''}${read.command.keys}`);
  }
  return { made, left: typed.count + typed.first };
}

describe('readKey', () => {
  it.each([
    ['j', ['j']],
    ['5j', ['5j']],
    ['10G', ['10G']],
    ['5gg', ['5gg']],
    [']][[', [']]', '[[']],
    ['gjg', ['j']],
    ['ggg', ['gg']],
    ['][[', ['[[']],
    ['5gj', ['5j']],
    ['g5j', ['5j']],
    ['5jj', ['5j', 'j']],
    ['0', ['0']],
  ])('reads %s', (keys, made) => {
    expect(commands(keys).made).toEqual(made);
  });

  it('keeps an unfinished command', () => {
    expect(commands('12')).toEqual({ made: [], left: '12' });
    expect(commands('5g')).toEqual({ made: [], left: '5g' });
  });
});

describe('search', () => {
  const lines = ['The first', 'nothing', 'another', 'nothing', 'the last', 'nothing'];
  const matches = findLines(lines, 'THE');

  it('finds lines in any case', () => {
    expect(matches).toEqual([0, 2, 4]);
    expect(findLines(lines, '')).toEqual([]);
  });

  it.each([
    ['on a match', 2, 4, 0],
    ['between two matches', 3, 4, 2],
    ['below the last match', 5, 0, 4],
    ['on the first match', 0, 2, 4],
  ])('goes to the next and the previous match %s', (_, from, next, previous) => {
    expect(nextMatch(matches, from, 1)).toBe(next);
    expect(nextMatch(matches, from, -1)).toBe(previous);
  });

  it('has nowhere to go without a match', () => {
    expect(nextMatch([], 3, 1)).toBeUndefined();
  });
});

it('stops at the first and the last heading', () => {
  expect(nextLine([2, 8], 2, 1)).toBe(8);
  expect(nextLine([2, 8], 8, 1)).toBeUndefined();
  expect(nextLine([2, 8], 2, -1)).toBeUndefined();
});

it.each([
  [0, 'Ln 1/9 · Top'],
  [4, 'Ln 5/9 · 50%'],
  [8, 'Ln 9/9 · Bot'],
])('writes the position of line %i', (line, text) => {
  expect(ruler(line, 9)).toBe(text);
});

describe('openWindows', () => {
  const view = { tree: true, split: true, narrow: false, active: 'split' } as const;

  it('lists them from left to right', () => {
    expect(openWindows(view)).toEqual(['tree', 'buf', 'split']);
    expect(openWindows({ ...view, tree: false, split: false })).toEqual(['buf']);
  });

  it('leaves out a buffer that the split covers', () => {
    expect(openWindows({ ...view, narrow: true })).toEqual(['tree', 'split']);
    expect(openWindows({ ...view, narrow: true, active: 'buf' })).toEqual(['tree', 'buf', 'split']);
  });
});

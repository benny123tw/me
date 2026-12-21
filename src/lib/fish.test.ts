import { describe, expect, it } from 'vite-plus/test';
import { editLine, set, sleepMs, words, type Vars } from './fish';

const vars = (): Vars =>
  new Map([
    ['EDITOR', ['nvim']],
    ['PWD', ['/home/benny']],
    ['path', ['/bin', '/usr/bin']],
    ['none', []],
  ]);

describe('words', () => {
  it.each([
    ['  ls   work ', ['ls', 'work']],
    ['echo "a  b" \'c d\'', ['echo', 'a  b', 'c d']],
    ['echo a"b c"d ""', ['echo', 'ab cd', '']],
    ["echo I'm here", ['echo', "I'm", 'here']],
    ['$EDITOR about.md', ['nvim', 'about.md']],
    ['echo $EDITOR.x x$EDITOR', ['echo', 'nvim.x', 'xnvim']],
    ['echo $path', ['echo', '/bin', '/usr/bin']],
    ['echo "$path"', ['echo', '/bin /usr/bin']],
    ["echo '$path'", ['echo', '$path']],
    ['echo $nope $none "$nope"', ['echo', '']],
    ['echo $ 5$', ['echo', '$', '5$']],
    ['', []],
  ])('splits %s', (line, out) => {
    expect(words(line, vars())).toEqual(out);
  });
});

describe('set', () => {
  it('sets a variable to one value, several or none', () => {
    const v = vars();
    expect(set(['-gx', 'pet', 'red', 'big fish'], v)).toEqual({ out: '', code: 0 });
    expect(v.get('pet')).toEqual(['red', 'big fish']);
    set(['--export', 'pet'], v);
    expect(v.get('pet')).toEqual([]);
  });

  it('lists the variables by name, with quotes where fish has them', () => {
    const v = vars();
    set(['a', 'x y'], v);
    expect(set([], v).out).toBe(
      "EDITOR nvim\nPWD /home/benny\na 'x y'\nnone\npath '/bin' '/usr/bin'",
    );
  });

  it('erases and looks up', () => {
    const v = vars();
    expect(set(['-q', 'EDITOR', 'nope'], v).code).toBe(1);
    expect(set(['-e', 'EDITOR'], v).code).toBe(0);
    expect(set(['-e', 'EDITOR'], v).code).toBe(4);
    expect(set(['-q', 'EDITOR'], v).code).toBe(1);
  });

  it('refuses unknown options, bad names and read-only variables', () => {
    const v = vars();
    expect(set(['-z', 'a'], v)).toEqual({ out: 'set: -z: unknown option', code: 2 });
    expect(set(['--nope', 'a'], v).code).toBe(2);
    expect(set(['a-b', 'c'], v)).toEqual({ out: 'set: a-b: invalid variable name', code: 2 });
    expect(set(['PWD', '/'], v).code).toBe(1);
    expect(set(['-e', 'EDITOR', 'status'], v).code).toBe(1);
    expect(v).toEqual(vars());
  });
});

describe('sleepMs', () => {
  it.each([
    ['3', 3000],
    ['1.5s', 1500],
    ['.5', 500],
    ['2m', 120_000],
    ['0', 0],
    ['', null],
    ['-1', null],
    ['abc', null],
  ])('reads %s', (time, ms) => {
    expect(sleepMs(time)).toBe(ms);
  });
});

describe('editLine', () => {
  // `|` marks the cursor, and two of them a selection.
  const edit = (key: 'u' | 'k' | 'y', marked: string, cut = 'old') => {
    const [a, b, c] = marked.split('|');
    const [from, to] = [a.length, c === undefined ? a.length : a.length + b.length];
    const out = editLine(key, { line: a + b + (c ?? ''), from, to, cut });
    expect(out.from).toBe(out.to);
    return [`${out.line.slice(0, out.from)}|${out.line.slice(out.from)}`, out.cut];
  };

  it.each([
    ['u', 'cat about.md|', '|', 'cat about.md'],
    ['u', 'cat |about.md', '|about.md', 'cat '],
    ['u', '|ls', '|ls', 'old'],
    ['u', 'a|b|c', '|c', 'ab'],
    ['k', 'cat |about.md', 'cat |', 'about.md'],
    ['k', 'ls|', 'ls|', 'old'],
    ['k', 'a|b|c', 'a|', 'bc'],
    ['y', 'cat |.md', 'cat old|.md', 'old'],
    ['y', 'a|b|c', 'aold|c', 'old'],
  ] as const)('%s on %s', (key, before, after, cut) => {
    expect(edit(key, before)).toEqual([after, cut]);
  });

  it('puts nothing back before the first cut', () => {
    expect(edit('y', 'ls|', '')).toEqual(['ls|', '']);
  });
});

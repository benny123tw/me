import { describe, expect, it } from 'vite-plus/test';
import { set, sleepMs, words, type Vars } from './fish';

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

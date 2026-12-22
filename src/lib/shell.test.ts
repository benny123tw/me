import { describe, expect, it } from 'vite-plus/test';
import {
  completeLine,
  curlTarget,
  fileToHash,
  fuzzy,
  ghostText,
  hashToFile,
  listDir,
  markdownLines,
  resolveDir,
  resolveFile,
  took,
  vimMatches,
  type Completable,
} from './shell';

// The same shape as the site's file system (src/lib/terminal.ts).
const ROOT = ['README.md', 'about.md', 'contact.md', 'open-source.md'];
const WORK = [
  'agent-installer-cli.md',
  'ci-quality-gates.md',
  'oauth-sdks.md',
  'model-gateway.md',
  'testing-framework.md',
  'kubernetes-operations.md',
];
const NOTES = ['second-note.md', 'first-note.md'];
const FISH = ['conf.d/git.fish', 'conf.d/go.fish', 'config.fish', 'fish_plugins'];
const FILES = [
  ...ROOT,
  ...NOTES.map((f) => `notes/${f}`),
  ...WORK.map((f) => `work/${f}`),
  ...FISH.map((f) => `.config/fish/${f}`),
];

describe('markdownLines', () => {
  it('joins a wrapped paragraph into one line', () => {
    expect(markdownLines('One sentence\nthat wraps\nacross lines.')).toEqual([
      'One sentence that wraps across lines.',
    ]);
  });

  it('keeps one blank line between blocks', () => {
    expect(markdownLines('First.\n\n\nSecond.')).toEqual(['First.', '', 'Second.']);
  });

  it('gives each list item its own line and folds continuations into it', () => {
    expect(markdownLines('Intro:\n- one\n  still one\n* two\n1. three')).toEqual([
      'Intro:',
      '- one still one',
      '* two',
      '1. three',
    ]);
  });

  it('trims the body and the end of each line', () => {
    expect(markdownLines('\n\n  Text.   \n\n')).toEqual(['Text.']);
    expect(markdownLines('- one   \n- two')).toEqual(['- one', '- two']);
  });

  it('copies fenced code line by line, with its indentation and blank lines', () => {
    expect(markdownLines('Run:\n```ts\nif (a) {\n  b();\n\n\n  c();\n}\n```\nThen\nstop.')).toEqual(
      ['Run:', '```ts', 'if (a) {', '  b();', '', '', '  c();', '}', '```', 'Then stop.'],
    );
  });
});

describe('markdownLines on the blocks a note adds', () => {
  it('keeps headings, table rows and rules on their own lines', () => {
    expect(markdownLines('Text.\n## Title\nMore\ntext.\n| a | b |\n| - | - |\n---')).toEqual([
      'Text.',
      '## Title',
      'More text.',
      '| a | b |',
      '| - | - |',
      '---',
    ]);
  });

  it('folds a wrapped quote into one line', () => {
    expect(markdownLines('> One\n> quote.')).toEqual(['> One quote.']);
  });

  it('joins wrapped Chinese without a space', () => {
    expect(markdownLines('第一行，\n第二行\nVim 很好用')).toEqual(['第一行，第二行 Vim 很好用']);
  });
});

describe('resolveFile', () => {
  it.each([
    ['about.md', 'about.md'],
    ['about', 'about.md'],
    ['README', 'README.md'],
    ['oauth-sdks', 'work/oauth-sdks.md'],
    ['work/oauth-sdks.md', 'work/oauth-sdks.md'],
    ['work/oauth', 'work/oauth-sdks.md'],
    ['ag', 'work/agent-installer-cli.md'],
    ['first-note', 'notes/first-note.md'],
    ['notes/sec', 'notes/second-note.md'],
    ['./about.md', 'about.md'],
    ['~/contact', 'contact.md'],
    ['../about', 'about.md'],
    ['co', 'contact.md'],
    ['~/.config/fish/conf.d/git.fish', '.config/fish/conf.d/git.fish'],
    ['config.fish', '.config/fish/config.fish'],
  ])('resolves %s to %s', (input, file) => {
    expect(resolveFile(FILES, input)).toBe(file);
  });

  it.each([
    ['an unknown name', 'nope'],
    ['a one-letter prefix', 'a'],
    ['a prefix shared by several files', 'work/'],
    ['an empty path', ''],
    ['a path outside home', '/etc/about.md'],
    ['a hidden file without its whole name', 'fish_pl'],
  ])('returns null for %s', (_, input) => {
    expect(resolveFile(FILES, input)).toBeNull();
  });

  it.each([
    ['~/work', 'oauth-sdks', 'work/oauth-sdks.md'],
    ['~/work', '../about.md', 'about.md'],
    ['~/work', 'work/oauth-sdks.md', 'work/oauth-sdks.md'],
    ['~/.config/fish', 'conf.d/git.fish', '.config/fish/conf.d/git.fish'],
    ['~/.config/fish/conf.d', '../config.fish', '.config/fish/config.fish'],
    ['~/.config/fish/conf.d', '../../../README.md', 'README.md'],
    ['~/.config/fish', 'nope', null],
  ])('from %s, resolves %s to %s', (cwd, input, file) => {
    expect(resolveFile(FILES, input, cwd)).toBe(file);
  });
});

describe('fileToHash and hashToFile', () => {
  it('round-trips every file', () => {
    for (const f of FILES) expect(hashToFile(FILES, fileToHash(f))).toBe(f);
  });

  it('uses short hashes', () => {
    expect(fileToHash('README.md')).toBe('readme');
    expect(fileToHash('work/oauth-sdks.md')).toBe('oauth-sdks');
    expect(fileToHash('notes/first-note.md')).toBe('notes/first-note');
  });

  it('opens the README for #vim and nothing for unknown hashes', () => {
    expect(hashToFile(FILES, 'vim')).toBe('README.md');
    expect(hashToFile(FILES, '')).toBeNull();
    expect(hashToFile(FILES, 'nope')).toBeNull();
  });
});

describe('resolveDir', () => {
  it.each([
    ['~', '', '~'],
    ['~/work', '.', '~/work'],
    ['~', 'work', '~/work'],
    ['~', 'work/', '~/work'],
    ['~/work', '..', '~'],
    ['~/work', '~', '~'],
    ['~/work', '/home/benny', '~'],
    ['~/work', '../work', '~/work'],
    ['~', '~/work', '~/work'],
    ['~', 'notes/', '~/notes'],
    ['~/work', '../notes', '~/notes'],
    ['~', '..', '~'],
    ['~', '.config/fish/', '~/.config/fish'],
    ['~', '/home/benny/.config', '~/.config'],
    ['~/.config/fish', 'conf.d', '~/.config/fish/conf.d'],
    ['~/.config/fish/conf.d', '..', '~/.config/fish'],
    ['~/.config/fish/conf.d', '../../../work', '~/work'],
  ])('from %s, cd %s goes to %s', (cwd, input, to) => {
    expect(resolveDir(cwd, input, FILES)).toBe(to);
  });

  it('returns null for directories that do not exist', () => {
    expect(resolveDir('~/work', 'work', FILES)).toBeNull();
    expect(resolveDir('~', 'about.md', FILES)).toBeNull();
    expect(resolveDir('~', 'wor', FILES)).toBeNull();
    expect(resolveDir('~', '/etc', FILES)).toBeNull();
    expect(resolveDir('~', '/home/bennyyen', FILES)).toBeNull();
  });
});

describe('listDir', () => {
  it('lists the files, then the directories', () => {
    expect(listDir('~', FILES)).toEqual([...ROOT, 'notes/', 'work/']);
    expect(listDir('~/work', FILES)).toEqual(WORK);
    expect(listDir('~/.config/fish', FILES)).toEqual(['config.fish', 'fish_plugins', 'conf.d/']);
  });

  it('lists hidden names only when asked', () => {
    expect(listDir('~', FILES, true)).toEqual([...ROOT, 'notes/', 'work/', '.config/']);
  });

  it('leaves notes/ out while there are no notes', () => {
    const files = FILES.filter((f) => !f.startsWith('notes/'));
    expect(listDir('~', files)).toEqual([...ROOT, 'work/']);
  });
});

describe('completeLine', () => {
  const commands: Completable[] = [
    { names: ['cat'], completes: 'files' },
    { names: ['cd'], completes: 'directories' },
    { names: ['clear'] },
    { names: ['echo'] },
    { names: ['vim'], completes: 'files' },
  ];
  const home = { commands, cwd: '~', files: FILES };
  const work = { commands, cwd: '~/work', files: FILES };
  const fish = { commands, cwd: '~/.config/fish', files: FILES };

  it('completes command names before the first space', () => {
    expect(completeLine('c', home)).toEqual(['cat', 'cd', 'clear']);
    expect(completeLine('vi', home)).toEqual(['vim']);
    expect(completeLine('x', home)).toEqual([]);
  });

  it('completes paths for commands that take one', () => {
    expect(completeLine('cat a', home)).toEqual(['cat about.md']);
    expect(completeLine('vim o', work)).toEqual(['vim oauth-sdks.md']);
  });

  it('offers only directories to commands that take one', () => {
    expect(completeLine('cd ', home)).toEqual(['cd notes/', 'cd work/']);
    expect(completeLine('cd ', work)).toEqual(['cd ../']);
  });

  it('completes inside the directory typed so far', () => {
    expect(completeLine('cat work/o', home)).toEqual(['cat work/oauth-sdks.md']);
    expect(completeLine('cd ../w', work)).toEqual(['cd ../work/']);
    expect(completeLine('cat conf.d/gi', fish)).toEqual(['cat conf.d/git.fish']);
    expect(completeLine('cat nope/x', home)).toEqual([]);
  });

  it('offers a hidden name once its dot is typed', () => {
    expect(completeLine('cd .', home)).toEqual(['cd .config/']);
    expect(completeLine('cd ~/.config/', home)).toEqual(['cd ~/.config/fish/']);
  });

  it('completes nothing for commands without a path', () => {
    expect(completeLine('echo a', home)).toEqual([]);
  });
});

describe('ghostText', () => {
  const pool = ['cat about.md', 'cat contact.md', 'vim .'];

  it('shows the rest of the first line that extends the input', () => {
    expect(ghostText('cat ', pool)).toBe('about.md');
    expect(ghostText('cat c', pool)).toBe('ontact.md');
  });

  it('shows nothing for empty input, a full match or no match', () => {
    expect(ghostText('', pool)).toBe('');
    expect(ghostText('vim .', pool)).toBe('');
    expect(ghostText('ls', pool)).toBe('');
  });
});

describe('vimMatches', () => {
  const cmds = ['whoami', 'e', 'Ex', 'man benny', 'mail', 'q'];

  it('lists commands that start with the input', () => {
    expect(vimMatches('m', FILES, cmds)).toEqual(['man benny', 'mail']);
    expect(vimMatches('', FILES, cmds)).toEqual(cmds);
  });

  it('lists files after :e, :edit and :open, with or without work/', () => {
    expect(vimMatches('e ab', FILES, cmds)).toEqual(['e about.md']);
    expect(vimMatches('edit oauth', FILES, cmds)).toEqual(['edit work/oauth-sdks.md']);
    expect(vimMatches('open work/m', FILES, cmds)).toEqual(['open work/model-gateway.md']);
  });
});

describe('fuzzy', () => {
  const rank = (query: string, items: string[]) =>
    items
      .map((s) => ({ s, m: fuzzy(query, s) }))
      .filter((x) => x.m)
      .sort((a, b) => (b.m?.score ?? 0) - (a.m?.score ?? 0))
      .map((x) => x.s);

  it('needs every character, in order, ignoring case', () => {
    expect(fuzzy('ABT', 'about.md')?.idx).toEqual([0, 1, 4]);
    expect(fuzzy('tba', 'about.md')).toBeNull();
    expect(fuzzy('xyz', 'about.md')).toBeNull();
  });

  it('ranks consecutive letters at a word start first', () => {
    expect(rank('ci', FILES)[0]).toBe('work/ci-quality-gates.md');
    expect(rank('oauth', FILES)[0]).toBe('work/oauth-sdks.md');
    expect(rank('kube', FILES)[0]).toBe('work/kubernetes-operations.md');
  });

  it('prefers a match at a word start over one inside a word', () => {
    expect(rank('gate', ['work/delegate.md', 'work/gate-keeper.md'])[0]).toBe(
      'work/gate-keeper.md',
    );
  });

  it('prefers the shorter target when the letters match the same way', () => {
    expect(rank('about', ['about-me.md', 'about.md'])).toEqual(['about.md', 'about-me.md']);
  });
});

describe('curlTarget', () => {
  it.each([
    ['bennyyen.com', 'bennyyen.com', '/'],
    ['https://BennyYen.com/', 'bennyyen.com', '/'],
    ['bennyyen.com/fish/', 'bennyyen.com', '/fish'],
    ['-sL http://www.bennyyen.com/work?x=1', 'www.bennyyen.com', '/work'],
    ['-o config.fish bennyyen.com/fish', 'bennyyen.com', '/fish'],
    ['--output x -s wttr.in/Taipei', 'wttr.in', '/Taipei'],
  ])('reads %s', (args, host, path) => {
    expect(curlTarget(args.split(' '))).toEqual({ host, path });
  });

  it.each(['', '-s', '-o file', 'https://'])('finds no address in "%s"', (args) => {
    expect(curlTarget(args.split(' ').filter(Boolean))).toBeNull();
  });
});

describe('took', () => {
  it.each([
    [0, ''],
    [2999, ''],
    [3000, '3s'],
    [59_999, '59s'],
    [65_000, '1m 5s'],
    [3_609_000, '1h 0m 9s'],
  ])('shows %i ms as "%s"', (ms, text) => {
    expect(took(ms)).toBe(text);
  });
});

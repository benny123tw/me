import { describe, expect, it } from 'vite-plus/test';
import { runCommand, shellCommands, type PageCommands } from './commands';
import { words, type Vars } from './fish';
import { completeLine } from './shell';
import type { TerminalData } from './terminal';

const SITE: TerminalData = {
  files: {
    'README.md': [{ h: 'Hello' }],
    'about.md': [{ h: 'About me' }],
    'notes/first-note.md': [{ h: 'A note' }],
    'work/oauth-sdks.md': [{ h: 'SDKs' }],
    '.config/fish/config.fish': [{ h: 'set -g fish_greeting' }],
  },
  notes: [{ file: 'first-note.md', title: 'First <note>', date: '2026-12-01', lang: 'en' }],
  resume: true,
  email: 'me@example.com',
  github: 'https://github.com/example',
  views: {
    whoami: 'WHOAMI',
    who: 'WHO',
    fetch: 'FETCH',
    neofetch: 'NEOFETCH',
    log: 'LOG',
    man: 'MAN',
    curl: 'CARD',
    curlWork: 'WORK',
  },
};

const PAGE: PageCommands = {
  vim: () => undefined,
  open: () => undefined,
  copy: () => undefined,
  sleep: () => undefined,
  clear: () => undefined,
  cd: () => undefined,
  startx: () => undefined,
  rain: () => ({ html: 'RAIN' }),
  snow: () => ({ html: 'SNOW' }),
};

function output(line: string, { cwd = '~', site = SITE, history = [] as string[] } = {}) {
  const vars: Vars = new Map();
  const [name = '', ...args] = words(line, vars);
  const commands = shellCommands(site, PAGE);
  return runCommand({ line, name, args, site, cwd, vars, history, commands });
}

function run(...args: Parameters<typeof output>) {
  const { html = '', code = 0 } = output(...args) ?? {};
  return { text: html.replace(/<[^>]*>/g, ''), code };
}

describe('the command table', () => {
  const commands = shellCommands(SITE, PAGE);
  const names = commands.flatMap((c) => c.names);

  it('gives each name to one command', () => {
    expect(names).toEqual([...new Set(names)]);
  });

  const complete = (line: string) =>
    completeLine(line, { commands, cwd: '~', files: Object.keys(SITE.files) });

  it.each(['cat', 'less', 'bat', 'vim', 'nvim', 'vi', 'open'])(
    'completes a file after %s',
    (name) => {
      expect(complete(`${name} ab`)).toEqual([`${name} about.md`]);
      expect(complete(`${name} wo`)).toEqual([`${name} work/`]);
    },
  );

  it.each(['ls', 'll', 'tree', 'cd'])('completes only a directory after %s', (name) => {
    expect(complete(`${name} ab`)).toEqual([]);
    expect(complete(`${name} wo`)).toEqual([`${name} work/`]);
  });
});

describe('errors', () => {
  it.each([
    ['cat nope', 'cat: nope: No such file or directory', 1],
    ['less nope', 'less: nope: No such file or directory', 1],
    ['bat work', 'bat: work: Is a directory', 1],
    ['ls nope', 'ls: nope: No such file or directory', 1],
    ['ll nope', 'ls: nope: No such file or directory', 1],
    ['tree nope', 'tree: nope: No such file or directory', 1],
    ['git push', "git: 'push' is not available here. Try git log", 1],
    ['man ls', 'No manual entry for ls', 1],
    ['type nope', "type: Could not find 'nope'", 1],
    ['which nope', '', 1],
    ['false', '', 1],
    ['curl', 'curl: (2) no URL specified  curl bennyyen.com', 2],
    [
      'curl bennyyen.com/nope',
      'curl: (22) The requested URL returned error: 404  curl bennyyen.com',
      22,
    ],
    ['$nope', 'fish: The expanded command was empty.', 123],
    ['nope', 'fish: Unknown command: nope  help', 127],
  ])('%s', (line, text, code) => {
    expect(run(line)).toEqual({ text, code });
  });

  it('reaches only my own site with curl', () => {
    expect(run('curl example.com')).toMatchObject({
      text: expect.stringContaining('Could not resolve host: example.com'),
      code: 6,
    });
  });

  it.each(['cat', 'ls', 'git', 'man', 'type', 'curl', 'echo'])(
    'escapes what %s repeats',
    (name) => {
      const html = output(`${name} <img>`)?.html;
      expect(html).toContain('&lt;img&gt;');
      expect(html).not.toContain('<img>');
    },
  );
});

describe('files', () => {
  it('lists a directory, with hidden files only when asked', () => {
    expect(run('ls').text).toBe('README.mdabout.mdresume.pdfnotes/work/');
    expect(run('ls -a').text).toBe('README.mdabout.mdresume.pdfnotes/work/.config/');
    expect(run('ls', { cwd: '~/work' }).text).toBe('oauth-sdks.md');
  });

  it('lists the notes with their dates and titles', () => {
    expect(run('ls notes').text).toBe('2026-12-01first-note.mdFirst &lt;note&gt;1 note');
  });

  it('prints a file from the current directory', () => {
    expect(run('cat oauth-sdks', { cwd: '~/work' }).text).toContain('SDKs');
  });

  it('prints my fish config for curl bennyyen.com/fish', () => {
    expect(run('curl bennyyen.com/fish').text).toContain('fish_greeting');
  });

  it('offers the résumé instead of printing the PDF', () => {
    expect(run('less resume.pdf')).toMatchObject({
      text: expect.stringContaining('less: resume.pdf is a PDF, not text.'),
      code: 1,
    });
  });

  it('knows nothing of the résumé while it is a draft', () => {
    const site = { ...SITE, resume: false };
    expect(run('resume', { site }).code).toBe(127);
    expect(run('cat resume.pdf', { site }).text).toBe('cat: resume.pdf: No such file or directory');
    expect(run('ls', { site }).text).not.toContain('resume');
    expect(run('help', { site }).text).not.toContain('resume');
  });
});

describe('the shell itself', () => {
  it('tells builtins from programs', () => {
    expect(run('type cd').text).toBe('cd is a builtin');
    expect(run('type vim').text).toBe('vim is /usr/bin/vim');
    expect(run('which less').text).toBe('/usr/bin/less');
  });

  it('prints the full path of the current directory', () => {
    expect(run('pwd', { cwd: '~/work' }).text).toBe('/home/benny/work');
  });

  it('numbers the history', () => {
    expect(run('history', { history: ['ls', 'pwd'] }).text).toBe('   1  ls\n   2  pwd');
    expect(run('history').text).toBe('(empty)');
  });

  it('rains for curl bennyyen.com/rain', () => {
    expect(run('curl bennyyen.com/rain').text).toBe('RAIN');
  });
});

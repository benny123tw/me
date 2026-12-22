import { describe, expect, it } from 'vite-plus/test';
import type { TerminalData } from './terminal';
import { completeVim, runVimCommand, vimCommands } from './vim-commands';

const SITE: TerminalData = {
  files: { 'README.md': [], 'about.md': [], 'work/oauth-sdks.md': [], 'work/model-gateway.md': [] },
  notes: [],
  resume: false,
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

const ran: string[] = [];
const page = (name: string) => (arg: string) => void ran.push(`${name} ${arg}`.trim());
const commands = vimCommands(SITE, () => [['j k', 'Down, up']], {
  edit: page('edit'),
  find: page('find'),
  tree: page('tree'),
  only: page('only'),
  copy: page('copy'),
  marks: page('marks'),
  quit: page('quit'),
  quitAll: page('quitAll'),
});
const run = (line: string) => runVimCommand(commands, line);

it('gives each name to one command', () => {
  const names = commands.flatMap((c) => c.names);
  expect(names).toEqual([...new Set(names)]);
});

it('lists only names that work', () => {
  for (const { names, help } of commands) if (help) expect(names).toContain(help[0].split(' ')[0]);
});

describe('running a command', () => {
  it.each([
    ['whoami', { echo: 'WHO', kind: 'ok' }],
    ['fetch', { split: 'fetch', html: 'FETCH' }],
    ['log', { split: 'git log', html: 'LOG' }],
    ['man  benny ', { split: 'man benny(1)', html: 'MAN' }],
    ['w', { echo: "E45: 'readonly' option is set. Only Benny can write here.", kind: 'err' }],
    ['nope  x', { echo: 'E492: Not an editor command: nope x', kind: 'err' }],
    ['sudo rm', { echo: 'benny is not in the sudoers file.', kind: 'err' }],
  ])('answers :%s', (line, reply) => {
    expect(run(line)).toEqual(reply);
  });

  it('shows the mail view for :mail, :contact and :sudo hire benny', () => {
    expect(run('contact')).toEqual(run('mail'));
    expect(run('sudo hire benny')).toMatchObject({ split: 'mail' });
  });

  it('leaves the page to the script', () => {
    for (const line of ['e about.md', 'edit x', 'Ex', 'qa!', 'q', 'cp email']) run(line);
    expect(ran).toEqual(['edit about.md', 'edit x', 'tree', 'quitAll', 'quit', 'copy email']);
  });

  it('explains keys and commands in help', () => {
    const reply = run('help');
    if (!reply || !('html' in reply)) throw new Error('help opened no window');
    expect(reply.html).toContain('<dt>j k</dt><dd>Down, up</dd>');
    expect(reply.html).toContain('<dt>:man benny</dt><dd>The manual</dd>');
    expect(reply.html).not.toContain('neofetch');
  });
});

describe('Tab', () => {
  const complete = (line: string) => completeVim(line, commands, Object.keys(SITE.files));

  it('offers the commands that help lists', () => {
    expect(complete('m')).toEqual(['man benny', 'mail']);
    expect(complete('neo')).toEqual([]);
    expect(complete('')).toHaveLength(12);
  });

  it('offers files after :e, :edit and :open, with or without work/', () => {
    expect(complete('e ab')).toEqual(['e about.md']);
    expect(complete('edit oauth')).toEqual(['edit work/oauth-sdks.md']);
    expect(complete('open work/m')).toEqual(['open work/model-gateway.md']);
    expect(complete('fetch ab')).toEqual([]);
  });
});

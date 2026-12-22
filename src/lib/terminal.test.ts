import { describe, expect, it } from 'vite-plus/test';
import { shellCommands, type PageCommands } from './commands';
import type { Content, Note, Stage, Work } from './content';
import { terminalData, type TerminalData } from './terminal';
import { findVimCommand, vimCommands, type VimPageCommands } from './vim-commands';

const work = {
  id: 'some-tool',
  data: {
    order: 1,
    title: 'Some <tool>',
    role: 'Maintainer',
    stack: ['Go', 'Rust', 'AWS', 'Helm'],
    summary: 'A tool.',
    lesson: 'Start small.',
  },
  body: 'I built **it**. See [the docs](https://example.com/docs).',
} as Work;
const stage = {
  id: 'first',
  data: { order: 1, stage: 'Tester' },
  body: 'I tested *software*.',
} as Stage;
const note = {
  id: 'hello',
  data: { title: 'Hello', date: new Date('2026-05-04'), tags: ['tech'], lang: 'en', draft: true },
  body: '## Why\n\nBecause.',
} as Note;

const content: Content = {
  work: [work],
  path: [stage],
  notes: [note],
  hasNotes: true,
  hasResume: true,
};
const full = await terminalData(content);
const bare = await terminalData({ ...content, notes: [], hasNotes: false, hasResume: false });

const html = ({ files, views }: TerminalData) =>
  [...Object.values(files).flatMap((lines) => lines.map((l) => l.h)), ...Object.values(views)].join(
    '\n',
  );
const targets = (data: TerminalData, kind: 'file' | 'run') =>
  [...html(data).matchAll(new RegExp(`data-${kind}="([^"]*)"`, 'g'))].map(([, target]) => target);
const text = (data: TerminalData, file: string) =>
  data.files[file].map((l) => l.h.replace(/<[^>]*>/g, ''));

describe('the files', () => {
  it('come from the content', () => {
    expect(Object.keys(full.files).filter((f) => !f.startsWith('.config/'))).toEqual([
      'README.md',
      'about.md',
      'contact.md',
      'open-source.md',
      'notes/hello.md',
      'work/some-tool.md',
    ]);
    expect(Object.keys(full.files)).toContain('.config/fish/config.fish');
  });

  it('link only to files that exist', () => {
    for (const data of [full, bare])
      for (const file of targets(data, 'file')) expect(Object.keys(data.files)).toContain(file);
  });

  it('mention the résumé and the notes only when they exist', () => {
    expect(text(full, 'README.md').join()).toContain('resume.pdf');
    expect(text(bare, 'README.md').join()).not.toContain('resume.pdf');
    expect(html(full)).toContain('data-href="/notes"');
    expect(html(bare)).not.toContain('data-href="/notes"');
    expect(full.notes).toEqual([
      { file: 'hello.md', title: 'Hello', date: '2026-05-04', lang: 'en' },
    ]);
  });

  it('show the front matter of notes and work', () => {
    expect(text(full, 'notes/hello.md').slice(0, 6)).toEqual([
      '---',
      'date: 2026-05-04',
      'tags: [tech]',
      'draft: true',
      '---',
      '# Hello',
    ]);
    expect(text(full, 'work/some-tool.md').slice(0, 5)).toEqual([
      '---',
      'role: Maintainer',
      'stack: [Go, Rust, AWS, Helm]',
      '---',
      '# Some &lt;tool&gt;',
    ]);
  });

  it('say what Enter does on every line with a link, and on no other', () => {
    for (const lines of Object.values(full.files))
      for (const { h, vt } of lines) expect(Boolean(vt), h).toBe(h.includes('<a '));
    const title = full.files['README.md'].find((l) => l.h.includes('data-file="work/'));
    expect(title).toMatchObject({ vt: 'Enter → work/some-tool.md', jump: true });
  });

  it('name the heading that each line is under', () => {
    const lines = full.files['work/some-tool.md'];
    expect(lines.filter((l) => l.jump).map((l) => l.sec)).toEqual([
      'Some <tool>',
      'What I did',
      'Lesson',
    ]);
    expect(lines.find((l) => l.h.includes('Start small.'))?.sec).toBe('Lesson');
  });
});

describe('the commands behind links', () => {
  const none = () => undefined;
  const names = shellCommands(full, new Proxy({} as PageCommands, { get: () => none })).flatMap(
    (c) => c.names,
  );
  const vim = vimCommands(full, [], new Proxy({} as VimPageCommands, { get: () => none }));

  it('exist in the shell', () => {
    for (const run of targets(full, 'run')) expect(names).toContain(run.split(' ')[0]);
  });

  it('exist in vim when a line in a file runs them', () => {
    const lines = Object.values(full.files).flat();
    const runs = lines.flatMap((l) => /data-run="([^"]*)"/.exec(l.h)?.[1] ?? []);
    expect(runs).toEqual(expect.arrayContaining(['mail', 'cp email']));
    for (const run of runs) expect(findVimCommand(vim, run), run).toBeDefined();
  });
});

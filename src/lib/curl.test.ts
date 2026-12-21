import { describe, expect, it } from 'vite-plus/test';
import { ansiHtml, card, rain, workList } from './curl';

// oxlint-disable-next-line no-control-regex
const plain = (text: string) => text.replace(/\x1b\[[\d;]*[mA]/g, '');
const widest = (text: string) =>
  Math.max(
    ...plain(text)
      .split('\n')
      .map((l) => l.length),
  );
const SITE = 'https://example.com';
const ME = {
  name: 'Benny Yen',
  role: 'Software Engineer',
  location: 'Taiwan',
  lede: 'I build tools that meet real needs, for my team. I like infrastructure: the builds, releases.',
  email: 'me@example.com',
  website: SITE,
};

describe('card', () => {
  it('fits in 80 columns and says who and what else', () => {
    const text = card(ME);
    expect(widest(text)).toBeLessThanOrEqual(80);
    expect(plain(text)).toContain('Benny Yen.');
    expect(plain(text)).toContain('infrastructure.\n');
    expect(plain(text)).not.toContain('releases');
    for (const path of ['fish', 'work', 'rain'])
      expect(plain(text)).toContain(`$ curl example.com/${path}`);
  });

  it('keeps an introduction that is taller than the B', () => {
    const lede = `${'word '.repeat(120)}end`;
    expect(plain(card({ ...ME, lede }))).toContain('end\n');
  });
});

describe('workList', () => {
  it('fits in 80 columns by leaving out the tools that do not', () => {
    const stack = Array.from({ length: 20 }, (_, i) => `Tool number ${i}`);
    const text = workList([{ title: 'End-to-end testing framework', stack }], SITE);
    expect(widest(text)).toBeLessThanOrEqual(80);
    expect(plain(text)).toMatch(/framework {2}Tool number 0, .*\d\n/);
  });
});

describe('rain', () => {
  // How worker/rain.ts splits it.
  // oxlint-disable-next-line no-control-regex
  const frames = rain(SITE).split(/(?=\x1b\[\d+A)/);

  it('draws every frame over the last one', () => {
    expect(frames.length).toBeGreaterThan(100);
    const up = frames.slice(1).map((f) => /^\x1b\[(\d+)A/.exec(f)?.[1]); // oxlint-disable-line no-control-regex
    const lines = frames.slice(1, -1).map((f) => String(f.split('\n').length - 1));
    expect(new Set([...up, ...lines]).size).toBe(1);
  });

  it('ends as the B on a calm desk', () => {
    const last = plain(frames[frames.length - 1]);
    const dots = last.split('\n').slice(1, 9);
    expect(dots.map((l) => l.slice(28, 42).trim().replace(/ /g, ''))).toEqual([
      '●●●●●●·',
      '●●··●●·',
      '●●··●●·',
      '●●●●●··',
      '●●···●●',
      '●●···●●',
      '●●···●●',
      '●●●●●●·',
    ]);
    expect(last.match(/●/g)).toHaveLength(37);
    expect(last).not.toContain('•');
  });
});

describe('ansiHtml', () => {
  it('drops the margins and keeps the columns', () => {
    expect(ansiHtml('\n  ab c\n    d\n\n')).toBe('ab c\n  d');
  });

  it('turns colours into spans and escapes the rest', () => {
    expect(ansiHtml('\x1b[38;2;1;2;3m<b>\x1b[0m & \x1b[2m$\x1b[0m')).toBe(
      '<span style="color:rgb(1 2 3)">&lt;b&gt;</span> &amp; <span style="color:var(--dim)" aria-hidden="true">$</span>',
    );
  });
});

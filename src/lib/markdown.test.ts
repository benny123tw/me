import { describe, expect, it } from 'vite-plus/test';
import { inline, markdownHtml } from './markdown';

/** What vim shows away from the cursor line: concealed marks and tags removed. */
const rendered = (h: string) =>
  h.replace(/<span class="mk con">[^<]*<\/span>/g, '').replace(/<[^>]+>/g, '');
/** What the cursor line and `cat` show: every character of the source. */
const source = (h: string) => h.replace(/<[^>]+>/g, '');

describe('inline', () => {
  it.each([
    ['**Bold** words', 'Bold words'],
    ['Run `pnpm check` first', 'Run pnpm check first'],
    ['See [the docs](https://example.com/a_b).', 'See the docs.'],
    ['**Bold with `code` inside**', 'Bold with code inside'],
    ['[**bold** link](/notes)', 'bold link'],
  ])('conceals the marks of %j and keeps its source', (text, shown) => {
    expect(rendered(inline(text))).toBe(shown);
    expect(source(inline(text))).toBe(text);
  });

  it.each(['`**not bold**`', '`[not](a-link)`'])(
    'leaves the marks inside code alone: %j',
    (text) => {
      expect(rendered(inline(text))).toBe(text.slice(1, -1));
      expect(inline(text)).not.toMatch(/<b |<a /);
    },
  );

  it.each(['2 ** 3', '[brackets] only', '![a picture](cat.png)', 'one ` backtick'])(
    'leaves %j as it is',
    (text) => expect(inline(text)).toBe(text),
  );

  it('escapes HTML in text, code and link targets', () => {
    expect(inline('a < b `<i>` [x](/?a="b"&c)')).toBe(
      'a &lt; b <span class="mk con">`</span><span class="code">&lt;i&gt;</span><span class="mk con">`</span> ' +
        '<span class="mk con">[</span><a data-href="/?a=&quot;b&quot;&amp;c">x</a><span class="mk con">](/?a=&quot;b&quot;&amp;c)</span>',
    );
  });
});

describe('markdownHtml', () => {
  it('keeps list and quote marks in view', () => {
    const lines = markdownHtml('- one\n1. **two**\n\n> a quote');
    expect(lines.map((l) => rendered(l.h))).toEqual(['- one', '1. two', '', '&gt; a quote']);
    expect(lines.some((l) => l.code)).toBe(false);
  });

  it('marks a fenced block, conceals its fences and leaves its text alone', () => {
    const lines = markdownHtml(
      'Before:\n\n```bash\n# **not bold**\n- not a list\n```\n\nAfter `x`',
    );
    expect(lines.map((l) => rendered(l.h))).toEqual([
      'Before:',
      '',
      'bash',
      '# **not bold**',
      '- not a list',
      '',
      '',
      'After x',
    ]);
    expect(lines.map((l) => Boolean(l.code))).toEqual([
      false,
      false,
      true,
      true,
      true,
      true,
      false,
      false,
    ]);
    expect(source(lines[2].h)).toBe('```bash');
    expect(source(lines[5].h)).toBe('```');
  });
});

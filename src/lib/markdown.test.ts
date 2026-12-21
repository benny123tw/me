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
  const shown = async (body: string) =>
    (await markdownHtml(body)).map((l) => ({ ...l, h: rendered(l.h) }));

  it('keeps list and quote marks in view', async () => {
    expect(await shown('- one\n1. **two**\n\n> a quote')).toEqual([
      { h: '- one' },
      { h: '1. two' },
      { h: '' },
      { h: '&gt; a quote' },
    ]);
  });

  it('keeps heading marks in view and reports the plain heading', async () => {
    expect(await shown('## Using `vim` **well**\nText.')).toEqual([
      { h: '## Using vim well', heading: 'Using vim well' },
      { h: 'Text.' },
    ]);
  });

  it('marks a fenced block, conceals its fences and leaves its text alone', async () => {
    const body = 'Before:\n\n```bash\n# **not bold**\n\n- not a list\n```\n\nAfter `x`';
    expect(await shown(body)).toEqual([
      { h: 'Before:' },
      { h: '' },
      { h: 'bash', code: true },
      { h: '# **not bold**', code: true },
      { h: '', code: true },
      { h: '- not a list', code: true },
      { h: '', code: true },
      { h: '' },
      { h: 'After x' },
    ]);
    const lines = await markdownHtml(body);
    expect(lines.map((l) => source(l.h)).join('\n')).toBe(body);
  });

  it('colours known languages and keeps unknown ones plain', async () => {
    const [, known] = await markdownHtml('```ts\nconst a = "<b>";\n```');
    expect(known.h).toContain('<span style="color:#');
    expect(source(known.h)).toBe('const a = &quot;&lt;b&gt;&quot;;');
    const [, unknown] = await markdownHtml('```nope\nconst a = 1;\n```');
    expect(unknown.h).toBe('const a = 1;');
  });

  it('copes with an empty block and one that never closes', async () => {
    expect(await shown('```\n```')).toEqual([
      { h: '', code: true },
      { h: '', code: true },
    ]);
    expect(await shown('```\nx')).toEqual([
      { h: '', code: true },
      { h: 'x', code: true },
    ]);
  });
});

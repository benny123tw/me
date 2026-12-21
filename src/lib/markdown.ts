// Turns Markdown source into the terminal's HTML, one string per line. Every character of the
// source stays in the output. The marks around bold, code and links carry the `con` class, which
// vim hides on every line but the cursor's (src/styles/terminal.css).

import { highlight } from './highlight';
import { esc } from './html';
import { markdownLines } from './shell';

/** Markdown syntax that is always in view, such as `# ` and `- `. */
export const mk = (s: string) => `<span class="mk">${esc(s)}</span>`;
export const dim = (s: string) => `<span class="q">${esc(s)}</span>`;
/** Markdown syntax that vim conceals. */
const con = (s: string) => `<span class="mk con">${esc(s)}</span>`;

const boldHtml = (html: string) => `${con('**')}<b class="b">${html}</b>${con('**')}`;
export const bold = (text: string) => boldHtml(esc(text));
export const code = (text: string) =>
  `${con('`')}<span class="code">${esc(text)}</span>${con('`')}`;
const linkHtml = (html: string, href: string) =>
  `${con('[')}<a data-href="${esc(href)}">${html}</a>${con(`](${href})`)}`;
export const link = (label: string, href: string) => linkHtml(esc(label), href);

/** Inline code comes first, so marks inside it stay as they are. */
const INLINE = /`([^`]+)`|\*\*(.+?)\*\*|(?<!!)\[([^\]]+)\]\(([^)\s]+)\)/g;

export function inline(text: string): string {
  let out = '';
  let from = 0;
  for (const m of text.matchAll(INLINE)) {
    const [all, codeText, boldText, label, href] = m;
    out += esc(text.slice(from, m.index));
    if (codeText) out += code(codeText);
    else if (boldText) out += boldHtml(inline(boldText));
    else out += linkHtml(inline(label), href);
    from = m.index + all.length;
  }
  return out + esc(text.slice(from));
}

function block(line: string): string {
  const list = /^(\s*)([-*]|\d+\.)\s+(.*)$/.exec(line);
  if (list) return `${list[1]}${mk(list[2] + ' ')}${inline(list[3])}`;
  const quote = /^>\s?(.*)$/.exec(line);
  if (quote) return `${dim('> ')}<span class="em">${inline(quote[1])}</span>`;
  return inline(line);
}

export interface MarkdownLine {
  h: string;
  /** Part of a fenced code block, its fences included. */
  code?: boolean;
  /** Set on a heading: its text, without Markdown. */
  heading?: string;
}

export async function markdownHtml(body: string): Promise<MarkdownLine[]> {
  const lines = markdownLines(body);
  const out: MarkdownLine[] = [];
  for (let i = 0; i < lines.length; i++) {
    const heading = /^(#{1,6})\s+(.*)$/.exec(lines[i]);
    const fence = /^(\s*```)(.*)$/.exec(lines[i]);
    if (heading) {
      const [, marks, text] = heading;
      out.push({
        h: `<span class="h${Math.min(marks.length, 3)}">${mk(`${marks} `)}${inline(text)}</span>`,
        heading: text.replace(INLINE, (_, code, bold, label) => code ?? bold ?? label),
      });
    } else if (fence) {
      const [, marks, lang] = fence;
      let end = lines.findIndex((l, k) => k > i && /^\s*```/.test(l));
      if (end < 0) end = lines.length;
      const text = await highlight(lines.slice(i + 1, end).join('\n'), lang.trim());
      out.push({ h: con(marks) + (lang && `<span class="lang">${esc(lang)}</span>`), code: true });
      if (end > i + 1) out.push(...text.map((h) => ({ h, code: true })));
      if (end < lines.length) out.push({ h: con(lines[end]), code: true });
      i = end;
    } else out.push({ h: block(lines[i]) });
  }
  return out;
}

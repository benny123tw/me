// Turns Markdown source into the terminal's HTML, one string per line. Every character of the
// source stays in the output. The marks around bold, code and links carry the `con` class, which
// vim hides on every line but the cursor's (src/styles/terminal.css).

import { markdownLines } from './shell';

export const esc = (s: string) =>
  s.replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] ?? c,
  );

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
}

export function markdownHtml(body: string): MarkdownLine[] {
  let fenced = false;
  return markdownLines(body).map((line) => {
    const fence = /^(\s*```)(.*)$/.exec(line);
    if (fence) {
      fenced = !fenced;
      const lang = fence[2] && `<span class="lang">${esc(fence[2])}</span>`;
      return { h: con(fence[1]) + lang, code: true };
    }
    return fenced ? { h: esc(line), code: true } : { h: block(line) };
  });
}

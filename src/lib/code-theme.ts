// Syntax colours for code blocks, from the terminal's palette (src/styles/terminal.css). Used by
// Astro for the note pages (astro.config.ts) and by src/lib/highlight.ts for the terminal.

import type { ThemeRegistration } from 'shiki';

const TX = '#e6e2f2';
const token = (foreground: string, ...scope: string[]) => ({ scope, settings: { foreground } });

export const codeTheme: ThemeRegistration = {
  name: 'bennyyen',
  type: 'dark',
  bg: '#14121c',
  fg: TX,
  settings: [
    { settings: { foreground: TX, background: '#14121c' } },
    token('#8f89a8', 'comment', 'punctuation.definition.comment'),
    token('#ff5f87', 'keyword', 'storage', 'keyword.operator.expression'),
    token(TX, 'keyword.operator', 'punctuation', 'meta.brace'),
    token('#ffd866', 'string', 'punctuation.definition.string'),
    token('#b9a5ff', 'constant', 'support.constant', 'constant.numeric', 'constant.language'),
    token('#3ddc97', 'entity.name.function', 'entity.name.command', 'support.function'),
    token('#78dcff', 'entity.name.type', 'entity.name.class', 'support.type', 'support.class'),
    token('#78dcff', 'entity.name.tag', 'support.type.property-name', 'variable.other.property'),
    token('#ff9e64', 'entity.other.attribute-name', 'variable.parameter'),
    token('#3ddc97', 'markup.inserted'),
    token('#ff5f87', 'markup.deleted'),
  ],
};

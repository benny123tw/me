// Syntax colours for code blocks, from the terminal's palette (palette.ts). Used by Astro for
// the note pages (astro.config.ts) and by src/lib/highlight.ts for the terminal.

import type { ThemeRegistration } from 'shiki';
import { palette } from './palette';

const token = (foreground: string, ...scope: string[]) => ({ scope, settings: { foreground } });

export const codeTheme: ThemeRegistration = {
  name: 'bennyyen',
  type: 'dark',
  bg: palette.bg,
  fg: palette.tx,
  settings: [
    { settings: { foreground: palette.tx, background: palette.bg } },
    token(palette.dim, 'comment', 'punctuation.definition.comment'),
    token(palette.pink, 'keyword', 'storage', 'keyword.operator.expression'),
    token(palette.tx, 'keyword.operator', 'punctuation', 'meta.brace'),
    token(palette.yel, 'string', 'punctuation.definition.string'),
    token(palette.lav, 'constant', 'support.constant', 'constant.numeric', 'constant.language'),
    token(palette.mint, 'entity.name.function', 'entity.name.command', 'support.function'),
    token(palette.cy, 'entity.name.type', 'entity.name.class', 'support.type', 'support.class'),
    token(palette.cy, 'entity.name.tag', 'support.type.property-name', 'variable.other.property'),
    token(palette.org, 'entity.other.attribute-name', 'variable.parameter'),
    token(palette.mint, 'markup.inserted'),
    token(palette.pink, 'markup.deleted'),
  ],
};

import { bundledLanguages, codeToTokens, type BundledLanguage } from 'shiki';
import { codeTheme } from './code-theme';
import { esc } from './html';

const known = (lang: string): lang is BundledLanguage => lang in bundledLanguages;

/** Colours a code block and returns one HTML string per line. An unknown language stays plain. */
export async function highlight(code: string, lang: string): Promise<string[]> {
  const { tokens } = await codeToTokens(code, {
    lang: known(lang) ? lang : 'text',
    theme: codeTheme,
  });
  return tokens.map((line) =>
    line
      .map(({ content, color }) =>
        color && color.toLowerCase() !== codeTheme.fg
          ? `<span style="color:${color}">${esc(content)}</span>`
          : esc(content),
      )
      .join(''),
  );
}

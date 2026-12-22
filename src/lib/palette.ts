// Colours for code that can't read them from the stylesheets. palette.test.ts keeps the two in step.

/** The terminal's colours, under their names in src/styles/base.css. */
export const palette = {
  bg: '#14121c',
  tx: '#e6e2f2',
  dim: '#8f89a8',
  pink: '#ff5f87',
  org: '#ff9e64',
  yel: '#ffd866',
  mint: '#3ddc97',
  cy: '#78dcff',
  pur: '#8b6cf7',
  lav: '#b9a5ff',
};

/** The background of a page in light and dark mode, which browsers also give their own bars. */
export interface ThemeColor {
  light: string;
  dark: string;
}
/** --desk in src/styles/base.css. */
export const deskColor: ThemeColor = { light: '#e4dcff', dark: '#0e0b18' };
/** --bg in src/styles/profile.css. */
export const profileColor: ThemeColor = { light: '#e6e6e0', dark: '#0f0f0f' };

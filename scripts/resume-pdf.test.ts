import { expect, it } from 'vite-plus/test';
import { problem } from './resume-pdf.ts';

const page = '<< /Type /Page /Parent 1 0 R >>';
const fonts = '/BaseFont /AAAAAA+HankenGrotesk-Regular /BaseFont /BAAAAA+SpaceGrotesk-SemiBold';
const pdf = (...parts: string[]) => Buffer.from(['<< /Type /Pages >>', ...parts].join('\n'));

it('accepts one page with the fonts of the site', () => {
  expect(problem(pdf(page, fonts))).toBeNull();
});

it('says what is wrong with any other file', () => {
  expect(problem(pdf(fonts))).toBe('Chrome printed no page.');
  expect(problem(pdf(page, page, fonts))).toContain('takes 2 pages');
  expect(problem(pdf(page, '/BaseFont /AAAAAA+HankenGrotesk-Regular'))).toContain(
    'without SpaceGrotesk',
  );
});

import { describe, expect, it } from 'vite-plus/test';
import { readingMinutes } from './reading';

describe('readingMinutes', () => {
  it('is never less than a minute', () => {
    expect(readingMinutes('')).toBe(1);
    expect(readingMinutes('A few words.')).toBe(1);
  });

  it('counts English by the word and Chinese by the character', () => {
    expect(readingMinutes('word '.repeat(660))).toBe(3);
    expect(readingMinutes('字'.repeat(1200))).toBe(3);
    expect(readingMinutes('word '.repeat(440) + '字'.repeat(400))).toBe(3);
  });
});

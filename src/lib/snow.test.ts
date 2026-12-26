import { describe, expect, it } from 'vite-plus/test';
import { createSnow, DEEPEST, flakesFor, isOver, isSnowSeason, stepSnow } from './snow';

const LEDGE = { left: 40, right: 1240, top: 80 };
const SKY = { width: 1280, height: 800, count: 100, ledge: LEDGE };

/* The same numbers on every run. */
function seeded() {
  let n = 7;
  return () => (n = (n * 16807) % 2147483647) / 2147483647;
}

function snowFor(seconds: number, sky = SKY, snow = createSnow()) {
  const random = seeded();
  for (let t = 0; t < seconds; t += 0.05) stepSnow(snow, sky, 0.05, t, random);
  return snow;
}

const deepest = (bank: Float32Array) => Math.max(...bank);

describe('isSnowSeason', () => {
  it.each([
    [2026, 11, 19, false],
    [2026, 11, 20, true],
    [2026, 11, 31, true],
    [2027, 0, 1, true],
    [2027, 0, 3, true],
    [2027, 0, 4, false],
    [2027, 6, 25, false],
  ])('%i-%i-%i: %s', (year, month, day, season) => {
    expect(isSnowSeason(new Date(year, month, day, 23, 59))).toBe(season);
  });
});

describe('stepSnow', () => {
  it('keeps the asked number of flakes in the air', () => {
    expect(snowFor(60).flakes).toHaveLength(SKY.count);
  });

  it('banks up on the window, never deeper than the gap above it', () => {
    const early = deepest(snowFor(10).bank);
    const later = deepest(snowFor(120).bank);
    expect(early).toBeGreaterThan(0);
    expect(later).toBeGreaterThan(early);
    expect(deepest(snowFor(1200).bank)).toBeLessThanOrEqual(DEEPEST);
  });

  it('leaves the round corners of the window bare', () => {
    const { bank } = snowFor(600);
    expect(bank[0]).toBeLessThan(1);
    expect(bank[bank.length - 1]).toBeLessThan(1);
  });

  it('drops no flake behind the window', () => {
    const behind = snowFor(60).flakes.filter(
      (f) => f.x > LEDGE.left + 20 && f.x < LEDGE.right - 20 && f.y > LEDGE.top + 5,
    );
    // Only those that the first sky put there, or the wind blew in from the side.
    expect(behind.length).toBeLessThan(SKY.count / 10);
  });

  it('stops and melts away', () => {
    const snow = snowFor(120);
    expect(isOver(snow)).toBe(false);
    expect(isOver(snowFor(90, { ...SKY, count: 0 }, snow))).toBe(true);
  });

  it('keeps the bank when the window is resized', () => {
    const snow = snowFor(120);
    const before = deepest(snow.bank);
    stepSnow(snow, { ...SKY, ledge: { left: 10, right: 380, top: 100 } }, 0.05, 0, seeded());
    expect(snow.bank).toHaveLength(62);
    expect(deepest(snow.bank)).toBeGreaterThan(before / 2);
  });
});

it('has fewer flakes on a phone', () => {
  expect(flakesFor(390, 780)).toBeLessThan(flakesFor(1280, 800) / 2);
});

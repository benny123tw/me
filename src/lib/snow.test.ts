import { describe, expect, it } from 'vite-plus/test';
import { createSnow, flakesFor, isOver, isSnowSeason, stepSnow, type Snow } from './snow';
import { TALLEST } from './snowbank';

const WIN = { left: 40, right: 1240, top: 80, bottom: 730 };
const SKY = { width: 1280, height: 800, count: 100, win: WIN, scrolled: { x: 0, y: 0 } };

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
    expect(deepest(snowFor(1200).bank)).toBeLessThanOrEqual(TALLEST);
  });

  it('leaves the round corners of the window bare', () => {
    const { bank } = snowFor(600);
    expect(bank[0]).toBeLessThan(1);
    expect(bank[bank.length - 1]).toBeLessThan(1);
  });

  it('drops no flake behind the window', () => {
    const behind = snowFor(60).flakes.filter(
      (f) => f.x > WIN.left + 20 && f.x < WIN.right - 20 && f.y > WIN.top + 5,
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
    stepSnow(
      snow,
      { ...SKY, win: { left: 10, right: 380, top: 100, bottom: 600 } },
      0.05,
      0,
      seeded(),
    );
    expect(snow.bank).toHaveLength(62);
    expect(deepest(snow.bank)).toBeGreaterThan(before / 2);
  });
});

describe('moving the window', () => {
  const FRAME = 1 / 60;
  const total = ({ bank }: Snow) => bank.reduce((sum, deep) => sum + deep, 0);

  /* Drags the window by (x, y) px in `seconds`, speeding up and slowing down like a hand, then
     waits. No new snow falls. Returns the share of the bank that stayed on, and the most in the air. */
  function drag(x: number, y: number, seconds: number, { scroll = false, from = 240 } = {}) {
    const random = seeded();
    const start = { ...WIN, top: from, bottom: from + 650 };
    const snow = snowFor(120, { ...SKY, win: start });
    snow.flakes.length = 0;
    const before = total(snow);
    let air = 0;
    let first: Snow['loose'] = [];
    for (let t = 0; t < seconds + 0.25; t += FRAME) {
      const part = (1 - Math.cos(Math.PI * Math.min(1, t / seconds))) / 2;
      const [dx, dy] = [x * part, y * part];
      const win = {
        left: start.left + dx,
        right: start.right + dx,
        top: start.top + dy,
        bottom: start.bottom + dy,
      };
      const scrolled = scroll ? { x: -dx, y: -dy } : SKY.scrolled;
      stepSnow(snow, { ...SKY, count: 0, win, scrolled }, FRAME, t, random);
      if (snow.loose.length && !first.length) first = snow.loose.map((f) => ({ ...f }));
      air = Math.max(air, snow.loose.length);
    }
    return { kept: total(snow) / before, air, first };
  }

  it('takes the snow along when it is slow', () => {
    expect(drag(200, 80, 2)).toMatchObject({ air: 0 });
    expect(drag(200, 80, 2).kept).toBeGreaterThan(0.85);
  });

  it('shakes snow off when it is jerked, more the harder it is', () => {
    const firm = drag(300, 0, 0.4);
    const hard = drag(500, 0, 0.25);
    expect(firm.air).toBeGreaterThan(5);
    expect(firm.kept).toBeLessThan(0.95);
    expect(hard.air).toBeGreaterThan(firm.air);
    expect(hard.kept).toBeLessThan(firm.kept);
  });

  it('drops away under the snow', () => {
    expect(drag(0, 300, 0.25).air).toBeGreaterThan(20);
  });

  it('is not shaken by scrolling the page', () => {
    expect(drag(0, -300, 0.2, { scroll: true, from: 400 }).air).toBe(0);
  });

  it('never throws more than a phone or an old laptop can draw', () => {
    expect(drag(1000, 200, 0.12).air).toBeLessThanOrEqual(450);
  });
});

it('has fewer flakes on a phone', () => {
  expect(flakesFor(390, 780)).toBeLessThan(flakesFor(1280, 800) / 2);
});

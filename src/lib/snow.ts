/*
 * Snow on the desk (src/scripts/snow.ts draws it). Flakes drift down behind the window. Those that
 * meet its top edge land there and slowly build up a bank, kept as heights along the edge.
 */

/** px between two heights of the bank. */
export const STEP = 6;
/** The deepest the bank gets, in px. It has to fit between the window and the header. */
export const DEEPEST = 9;

const EDGE = 14; // px from each end over which the bank thins out: the window's round corner
const REST = 0.5; // the steepest the bank stays, in px of height per px along the edge
const SETTLE = 1.2; // how much bank a flake makes for its size
const MELT = 0.35; // px of height the bank loses each second once the snow has stopped

export interface Flake {
  x: number;
  y: number;
  radius: number;
  /** px per second. */
  speed: number;
  /** Where the flake is in its sway from side to side. */
  phase: number;
  /** 0 to 1: a new flake fades in. */
  shown: number;
}

export interface Snow {
  flakes: Flake[];
  bank: Float32Array;
}

/** The top edge of the window, in the same coordinates as the flakes. */
export interface Ledge {
  left: number;
  right: number;
  top: number;
}

interface Sky {
  width: number;
  height: number;
  /** How many flakes to keep in the air. */
  count: number;
  ledge: Ledge;
}

type Random = () => number;

export const createSnow = (): Snow => ({ flakes: [], bank: new Float32Array(0) });

/** It snows by itself from 20 December to 3 January, by the visitor's own clock. */
export function isSnowSeason(date: Date): boolean {
  const day = date.getDate();
  return date.getMonth() === 11 ? day >= 20 : date.getMonth() === 0 && day <= 3;
}

/** Fewer flakes on a small screen, so a phone has less to draw. */
export const flakesFor = (width: number, height: number) =>
  Math.round(Math.min(130, (width * height) / 9000));

function flake({ width, height }: Sky, random: Random, anywhere: boolean): Flake {
  // Big flakes are the near ones, so they fall faster.
  const near = random() ** 2;
  return {
    x: random() * width,
    y: anywhere ? random() * height : -4,
    radius: 1.1 + near * 1.7,
    speed: 26 + near * 34 + random() * 8,
    phase: random() * Math.PI * 2,
    shown: 0,
  };
}

/** The bank's limit at a point: uneven like real snow, and nothing at the two corners. */
function limit(i: number, length: number) {
  const x = i * STEP;
  const end = Math.min(x, (length - 1) * STEP - x);
  const uneven = 0.68 + 0.2 * Math.sin(x * 0.019 + 1) + 0.12 * Math.sin(x * 0.047);
  return DEEPEST * uneven * Math.min(1, end / EDGE);
}

function land(bank: Float32Array, x: number, radius: number) {
  const at = Math.round(x / STEP);
  const grown = (Math.PI * radius * radius * SETTLE) / (STEP * 4);
  for (const [offset, part] of [
    [-1, 1],
    [0, 2],
    [1, 1],
  ]) {
    const i = at + offset;
    if (i < 0 || i >= bank.length) continue;
    const most = limit(i, bank.length);
    // The deeper it is, the less each flake adds.
    if (most > bank[i]) bank[i] += Math.min(most - bank[i], grown * part * (1 - bank[i] / most));
  }
}

/** Snow that is too steep slides to the lower side. */
function slide(bank: Float32Array) {
  for (let i = 1; i < bank.length; i++) {
    const extra = Math.abs(bank[i] - bank[i - 1]) - REST * STEP;
    if (extra <= 0) continue;
    const down = bank[i] > bank[i - 1] ? 1 : -1;
    bank[i] -= (down * extra) / 2;
    bank[i - 1] += (down * extra) / 2;
  }
  // What slides onto a corner falls off.
  for (const [i, deep] of bank.entries()) bank[i] = Math.min(deep, limit(i, bank.length));
}

/** The bank for a window of another width: stretched, so resizing does not clear it. */
function fit(bank: Float32Array, length: number) {
  if (bank.length === length) return bank;
  if (!bank.length) return new Float32Array(length);
  return Float32Array.from({ length }, (_, i) =>
    Math.min(bank[Math.floor((i / length) * bank.length)], limit(i, length)),
  );
}

/** Moves the snow on by `dt` seconds. `time` is the seconds since it started, for the wind. */
export function stepSnow(snow: Snow, sky: Sky, dt: number, time: number, random = Math.random) {
  const { flakes } = snow;
  const { width, height, count, ledge } = sky;
  snow.bank = fit(snow.bank, Math.max(0, Math.floor((ledge.right - ledge.left) / STEP) + 1));

  // A sky that has just begun fills at every height; each flake fades in where it is.
  while (flakes.length < count) flakes.push(flake(sky, random, true));

  const wind = Math.sin(time * 0.17) * 9 + Math.sin(time * 0.43 + 2) * 5;
  for (let i = flakes.length - 1; i >= 0; i--) {
    const f = flakes[i];
    const from = f.y;
    f.phase += dt * 1.1;
    f.x += (wind * (f.speed / 40) + Math.sin(f.phase) * 9) * dt;
    f.y += f.speed * dt;
    f.shown = Math.min(1, f.shown + dt / 1.5);
    if (f.x < -4) f.x += width + 8;
    else if (f.x > width + 4) f.x -= width + 8;

    const over = f.x > ledge.left && f.x < ledge.right;
    const landed = over && from <= ledge.top && f.y > ledge.top;
    if (landed) land(snow.bank, f.x - ledge.left, f.radius);
    if (!landed && f.y < height + 4) continue;
    // Too many in the air, after a flurry or at the end of the snow: this one is not replaced.
    if (flakes.length > count) flakes.splice(i, 1);
    else flakes[i] = flake(sky, random, false);
  }

  slide(snow.bank);
  if (!count)
    for (const [i, deep] of snow.bank.entries()) snow.bank[i] = Math.max(0, deep - MELT * dt);
}

/** Whether there is anything left to draw. */
export const isOver = ({ flakes, bank }: Snow) =>
  !flakes.length && bank.every((deep) => deep === 0);

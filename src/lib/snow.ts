/*
 * Snow on the desk (src/scripts/snow.ts draws it). Flakes drift down behind the window. Those that
 * meet its top edge land there and slowly build up a bank (src/lib/snowbank.ts). Moving the window
 * shakes clumps off it, which fall like heavier flakes and can land again.
 */

import { createGrip, fit, land, settle, shake, type Grip, type Sides } from './snowbank';

const MELT = 0.35; // px of height the bank loses each second once the snow has stopped
const MOST_LOOSE = 450; // clumps in the air at once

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

/** A clump that was shaken off the window. */
export interface Loose {
  x: number;
  y: number;
  radius: number;
  /** px per second, now… */
  vx: number;
  vy: number;
  /** …and when the air has slowed it down. */
  speed: number;
}

export interface Snow {
  flakes: Flake[];
  loose: Loose[];
  bank: Float32Array;
  grip: Grip;
  /** Where the top of the window was a step ago. */
  top?: number;
}

interface Sky {
  width: number;
  height: number;
  /** How many flakes to keep in the air. */
  count: number;
  /** The window, in the same coordinates as the flakes. */
  win: Sides;
  /** How far the page is scrolled. That moves the window too, but does not shake it. */
  scrolled: { x: number; y: number };
}

type Random = () => number;

export const createSnow = (): Snow => ({
  flakes: [],
  loose: [],
  bank: new Float32Array(0),
  grip: createGrip(),
});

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

/** Shakes the bank as the window moves. `elapsed` is the whole time since the last step. */
function shakeOff(snow: Snow, { win, scrolled }: Sky, elapsed: number, random: Random) {
  const onPage = {
    left: win.left + scrolled.x,
    top: win.top + scrolled.y,
    right: win.right + scrolled.x,
    bottom: win.bottom + scrolled.y,
  };
  for (const { x, y, vx, vy, radius } of shake(snow.bank, snow.grip, onPage, elapsed, random)) {
    if (snow.loose.length >= MOST_LOOSE) return;
    const speed = 70 + radius * 35 + random() * 110;
    snow.loose.push({ x: win.left + x, y: win.top - y, radius, vx, vy, speed });
  }
}

/**
 * Moves the snow on by `elapsed` seconds. `time` is the seconds since it started, for the wind. After
 * a pause the flakes go on from where they were, instead of jumping ahead.
 */
export function stepSnow(
  snow: Snow,
  sky: Sky,
  elapsed: number,
  time: number,
  random: Random = Math.random,
) {
  const { flakes, loose } = snow;
  const { width, height, count, win } = sky;
  const dt = Math.min(0.05, elapsed);
  snow.bank = fit(snow.bank, win.right - win.left);
  shakeOff(snow, sky, elapsed, random);

  // The window meets the snow from below as well, when it moves up.
  const top = snow.top ?? win.top;
  snow.top = win.top;
  /** Whether snow that was at height `from` has come down on the window. */
  const lands = (x: number, from: number, y: number, radius: number) => {
    if (x <= win.left || x >= win.right || from > top || y <= win.top) return false;
    land(snow.bank, x - win.left, radius);
    return true;
  };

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

    if (!lands(f.x, from, f.y, f.radius) && f.y < height + 4) continue;
    // Too many in the air, after a flurry or at the end of the snow: this one is not replaced.
    if (flakes.length > count) flakes.splice(i, 1);
    else flakes[i] = flake(sky, random, false);
  }

  for (let i = loose.length - 1; i >= 0; i--) {
    const f = loose[i];
    const from = f.y;
    f.vx += (wind - f.vx) * (1 - Math.exp(-dt * 1.8));
    f.vy += (f.speed - f.vy) * (1 - Math.exp(-dt * 3.5));
    f.x += f.vx * dt;
    f.y += f.vy * dt;
    if (lands(f.x, from, f.y, f.radius) || f.y > height + 4) loose.splice(i, 1);
  }

  settle(snow.bank, dt);
  if (!count)
    for (const [i, deep] of snow.bank.entries()) snow.bank[i] = Math.max(0, deep - MELT * dt);
}

/** The window was laid out again, which does not shake it. */
export function rest(snow: Snow) {
  snow.grip = createGrip();
  snow.top = undefined;
}

/** Whether there is anything left to draw. */
export const isOver = ({ flakes, loose, bank }: Snow) =>
  !flakes.length && !loose.length && bank.every((deep) => deep === 0);

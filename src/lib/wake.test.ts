import { describe, expect, it } from 'vite-plus/test';
import {
  createField,
  createHull,
  expire,
  extendStroke,
  LIFE,
  MAX_POINTS,
  sampleWake,
  STEP,
  type Sides,
  type WakePoint,
} from './wake';

const GAP = 20;
const COLS = 40;
const ROWS = 21; // the middle row (10) sits at y = 210
const at = (col: number, row: number) => row * COLS + col;
const START = 1000;

/* A straight stroke to the right along y = 210, at 1 px/ms. */
function stroke() {
  const points: WakePoint[] = [];
  extendStroke(points, { x: 10, y: 210, t: START }, 710, 210, START + 700);
  return points;
}
function sample(points: WakePoint[], now: number) {
  const field = createField(COLS, ROWS);
  sampleWake(field, points, now, GAP);
  return field;
}
/* The row above the path whose dots are lifted most, in rows from the path. */
function ridge(field: ReturnType<typeof sample>, col: number) {
  let best = 0;
  for (let d = 1; d <= 10; d++)
    if (field.lift[at(col, 10 - d)] > field.lift[at(col, 10 - best)]) best = d;
  return best;
}

describe('extendStroke', () => {
  it('waits until the pointer has moved a full step', () => {
    const points: WakePoint[] = [];
    const pen = { x: 0, y: 0, t: 0 };
    expect(extendStroke(points, pen, STEP - 1, 0, 10)).toBe(pen);
    expect(points).toEqual([]);
  });

  it('fills the gap of a fast move with evenly spaced points', () => {
    const points: WakePoint[] = [];
    const pen = extendStroke(points, { x: 0, y: 0, t: 0 }, 0, STEP * 4 + 5, 100);
    expect(points.map((p) => Math.round(p.y))).toEqual([1, 2, 3, 4].map((n) => n * STEP));
    expect(points[0]).toMatchObject({ dx: 0, dy: 1 });
    expect(pen.y).toBeCloseTo(STEP * 4);
    expect(points[0].t).toBeLessThan(points[3].t);
  });

  it('keeps at most MAX_POINTS, dropping the oldest', () => {
    const points: WakePoint[] = [];
    extendStroke(points, { x: 0, y: 0, t: 0 }, STEP * (MAX_POINTS + 10) + 1, 0, 1000);
    expect(points).toHaveLength(MAX_POINTS);
    expect(points[0].x).toBeCloseTo(STEP * 11);
  });
});

describe('sampleWake', () => {
  it('pushes the dots on either side away from the path, equally', () => {
    const field = sample(stroke(), START + 700);
    expect(field.pushY[at(30, 9)]).toBeLessThan(-1);
    expect(field.pushY[at(30, 11)]).toBeGreaterThan(1);
    expect(field.pushY[at(30, 9)]).toBeCloseTo(-field.pushY[at(30, 11)]);
    expect(field.pushY[at(30, 10)]).toBeCloseTo(0);
  });

  it('spreads into a V: the ridge is further out where the pointer passed earlier', () => {
    const field = sample(stroke(), START + 700);
    expect(ridge(field, 10)).toBeGreaterThan(ridge(field, 32));
  });

  it('leaves the dots alone once the stroke has faded, within 2 seconds', () => {
    expect(LIFE).toBeLessThanOrEqual(2);
    const field = sample(stroke(), START + 700 + LIFE * 1000);
    expect(field.lift.every((v) => v === 0)).toBe(true);
    expect(field.pushX.every((v) => v === 0)).toBe(true);
    expect(field.pushY.every((v) => v === 0)).toBe(true);
  });

  it('handles a stroke that runs off the grid', () => {
    const points: WakePoint[] = [];
    extendStroke(points, { x: 700, y: 400, t: 0 }, 1500, 900, 300);
    expect(sample(points, 300).lift.some(Number.isNaN)).toBe(false);
  });
});

describe('expire', () => {
  it('drops only the points that have faded', () => {
    const points = stroke();
    const count = points.length;
    expire(points, START + 350 + LIFE * 1000);
    expect(points.length).toBeGreaterThan(0);
    expect(points.length).toBeLessThan(count);
    expire(points, START + 700 + LIFE * 1000);
    expect(points).toEqual([]);
  });
});

describe('createHull', () => {
  const BOX: Sides = { left: 200, top: 100, right: 500, bottom: 300 };
  const by = (x: number, y: number): Sides => ({
    left: BOX.left + x,
    top: BOX.top + y,
    right: BOX.right + x,
    bottom: BOX.bottom + y,
  });
  /* Moves the box for ten frames, at `x` px a frame to the right. */
  function pushed(x: number) {
    const hull = createHull();
    for (let i = 0; i <= 10; i++) hull.follow(by(i * x, 0), START + i * 16);
    const field = createField(COLS, ROWS);
    const box = by(10 * x, 0);
    hull.sample(field, box, GAP);
    return { hull, field, box };
  }

  it('pushes the dots in front of the window, and draws in those behind it', () => {
    const { field, box } = pushed(10);
    const front = at(Math.ceil(box.right / GAP), 10);
    const behind = at(Math.floor(box.left / GAP) - 1, 10);
    expect(field.pushX[front]).toBeGreaterThan(1);
    expect(field.lift[front]).toBeGreaterThan(0);
    expect(field.pushX[behind]).toBeGreaterThan(1);
    expect(field.lift[behind]).toBeLessThan(0);
  });

  it('leaves the dots alone that are behind the window or far from it', () => {
    const { field, box } = pushed(10);
    expect(field.lift[at(Math.round((box.left + box.right) / 2 / GAP), 10)]).toBe(0);
    expect(field.lift[at(0, 0)]).toBe(0);
  });

  it('pushes all around when the window grows', () => {
    const hull = createHull();
    const grown = (d: number): Sides => ({
      left: BOX.left - d,
      top: BOX.top - d,
      right: BOX.right + d,
      bottom: BOX.bottom + d,
    });
    for (let i = 0; i <= 5; i++) hull.follow(grown(i * 4), START + i * 16);
    const field = createField(COLS, ROWS);
    hull.sample(field, grown(20), GAP);
    expect(field.pushX[at(8, 10)]).toBeLessThan(0);
    expect(field.pushX[at(26, 10)]).toBeGreaterThan(0);
    expect(field.pushY[at(17, 3)]).toBeLessThan(0);
    expect(field.pushY[at(17, 16)]).toBeGreaterThan(0);
  });

  it('comes to rest soon after the window stops', () => {
    const { hull, box } = pushed(10);
    expect(hull.follow(box, START + 176)).toBe(true);
    let moving = true;
    for (let t = 192; t < 1200; t += 16) moving = hull.follow(box, START + t);
    expect(moving).toBe(false);
  });

  it('does not take a new layout for a move', () => {
    const hull = createHull();
    hull.follow(BOX, START);
    hull.rest();
    expect(hull.follow(by(400, 0), START + 16)).toBe(false);
  });

  it('leaves a wake behind each corner', () => {
    const hull = createHull();
    const points: WakePoint[] = [];
    hull.trail(points, BOX, START);
    expect(points).toEqual([]);
    hull.trail(points, by(STEP + 1, 0), START + 16);
    expect(points.map(({ y }) => y).sort((a, b) => a - b)).toEqual([100, 100, 300, 300]);
  });
});

import { describe, expect, it } from 'vite-plus/test';
import {
  createField,
  expire,
  extendStroke,
  LIFE,
  MAX_POINTS,
  sampleWake,
  STEP,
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

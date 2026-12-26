import { describe, expect, it } from 'vite-plus/test';
import { boxOf, GRIP, HOME, insetOf, MARGIN, pickUp, within, type Box } from './window';

const VIEW: Box = { left: 0, top: 0, right: 1400, bottom: 900 };
const SLOT: Box = { left: 100, top: 80, right: 1300, bottom: 830 };
const BAR = 44;

describe('boxOf', () => {
  it('starts in the slot', () => {
    const box = boxOf(HOME, SLOT, VIEW, BAR);
    expect(box).toEqual(SLOT);
    expect(insetOf(box, SLOT)).toBe('0px 0px 0px 0px');
  });

  it('moves without changing size', () => {
    const box = boxOf({ ...HOME, x: 30, y: -20 }, SLOT, VIEW, BAR);
    expect(insetOf(box, SLOT)).toBe('-20px -30px 20px 30px');
  });

  it('fills the desk below the header, from wherever it was', () => {
    const box = boxOf({ x: 300, y: 200, zoomed: true, rolled: false }, SLOT, VIEW, BAR);
    expect(box).toEqual({
      left: MARGIN,
      top: SLOT.top,
      right: VIEW.right - MARGIN,
      bottom: VIEW.bottom - MARGIN,
    });
  });

  it('rolls up to its title bar, where it is', () => {
    const box = boxOf({ x: 30, y: 40, zoomed: false, rolled: true }, SLOT, VIEW, BAR);
    expect(box).toMatchObject({ left: 130, top: 120, bottom: 120 + BAR });
  });
});

describe('within', () => {
  const put = (x: number, y: number) =>
    boxOf(within({ ...HOME, x, y }, SLOT, VIEW, BAR), SLOT, VIEW, BAR);

  it('leaves a window alone that can be reached', () => {
    expect(within({ ...HOME, x: 200, y: -50 }, SLOT, VIEW, BAR)).toMatchObject({ x: 200, y: -50 });
  });

  it('keeps part of the title bar in view on every side', () => {
    expect(put(-9999, 0).right).toBe(GRIP);
    expect(put(9999, 0).left).toBe(VIEW.right - GRIP);
    expect(put(0, -9999).top).toBe(0);
    expect(put(0, 9999).top).toBe(VIEW.bottom - BAR);
  });
});

describe('pickUp', () => {
  it('takes the window from where it is on the screen, not from where it is going', () => {
    const halfway = { left: 150, top: 100, right: 1350, bottom: 850 };
    expect(pickUp({ ...HOME, x: 90, y: 90 }, halfway, SLOT, 700)).toMatchObject({ x: 50, y: 20 });
  });

  it('gives a window that fills the desk its own size back, under the pointer', () => {
    const zoomed = { ...HOME, zoomed: true };
    const box = boxOf(zoomed, SLOT, VIEW, BAR);
    const pointer = box.left + (box.right - box.left) * 0.75;
    const place = pickUp(zoomed, box, SLOT, pointer);
    expect(place.zoomed).toBe(false);
    const after = boxOf(place, SLOT, VIEW, BAR);
    expect((pointer - after.left) / (after.right - after.left)).toBeCloseTo(0.75);
    expect(after.top).toBe(box.top);
  });
});

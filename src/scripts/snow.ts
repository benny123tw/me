/*
 * Draws the snow of src/lib/snow.ts: the flakes on the desk's own canvas, behind the window, and
 * the bank on a small canvas that sits on top of the window and scrolls with it. Dragging the window
 * shakes snow off it.
 *
 * It snows by itself around New Year. The hidden `snow` command in the terminal starts a flurry
 * at any time through the `desk:snow` window event.
 */

import { createSnow, flakesFor, isOver, isSnowSeason, rest, stepSnow } from '../lib/snow';
import { STEP, TALLEST } from '../lib/snowbank';

const FLURRY_S = 25;
const CORNER = 14; // the window's border-radius
const ROOM = Math.ceil(TALLEST) + 2; // px of canvas above the window's edge

export interface SnowInk {
  /** The flakes and the bank, as `r,g,b`. Clumps have the colour of both. */
  flake: string;
  bank: string;
}

/** How far the window's edge has dropped `x` px from its end, where the corner is round. */
const drop = (x: number) =>
  x >= CORNER ? 0 : CORNER - Math.sqrt(CORNER ** 2 - (CORNER - Math.max(0, x)) ** 2);

export function createSnowfall(win: HTMLElement) {
  const snow = createSnow();
  const season = isSnowSeason(new Date());
  let flurry = 0; // seconds of it left
  let time = 0;

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  canvas.className = 'snowbank';
  canvas.hidden = true;
  canvas.setAttribute('aria-hidden', 'true');
  win.before(canvas);
  addEventListener('desk:snow', () => (flurry = FLURRY_S));

  function drawBank(width: number, ink: string) {
    if (!ctx) return;
    const { bank } = snow;
    const dpr = Math.min(devicePixelRatio || 1, 2);
    const height = ROOM + CORNER;
    if (canvas.width !== Math.round(width * dpr)) {
      canvas.width = Math.round(width * dpr);
      canvas.height = height * dpr;
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
    }
    canvas.style.left = `${win.offsetLeft}px`;
    canvas.style.top = `${win.offsetTop - ROOM}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);

    const edge = (i: number) => ROOM + drop(Math.min(i * STEP, width - i * STEP));
    ctx.beginPath();
    ctx.moveTo(0, edge(0));
    for (let i = 1; i < bank.length; i++) {
      // A curve through the middle of each step keeps the top round.
      const y = edge(i - 1) - bank[i - 1];
      ctx.quadraticCurveTo((i - 1) * STEP, y, (i - 0.5) * STEP, (y + edge(i) - bank[i]) / 2);
    }
    // Back along the edge, a little behind the window so that no gap shows.
    for (let i = bank.length - 1; i >= 0; i--) ctx.lineTo(i * STEP, edge(i) + 1);
    ctx.fillStyle = `rgb(${ink})`;
    ctx.fill();
  }

  return {
    /** Moves the snow on and draws it. `desk` is the canvas of the dots, `w` × `h` px. */
    draw(desk: CanvasRenderingContext2D, w: number, h: number, elapsed: number, ink: SnowInk) {
      flurry = Math.max(0, flurry - elapsed);
      const usual = flakesFor(w, h);
      const count = flurry ? usual * 2 : season ? usual : 0;
      canvas.hidden = !count && isOver(snow);
      if (canvas.hidden) {
        rest(snow);
        return;
      }

      time += elapsed;
      const box = win.getBoundingClientRect();
      const scrolled = { x: scrollX, y: scrollY };
      stepSnow(snow, { width: w, height: h, count, win: box, scrolled }, elapsed, time);
      const behind = (x: number, y: number) =>
        x > box.left && x < box.right && y > box.top && y < box.bottom;
      const dot = (x: number, y: number, radius: number, color: string) => {
        desk.fillStyle = color;
        desk.beginPath();
        desk.arc(x, y, radius, 0, Math.PI * 2);
        desk.fill();
      };
      for (const f of snow.flakes) {
        if (behind(f.x, f.y)) continue;
        const alpha = (f.shown * (0.35 + f.radius * 0.2)).toFixed(2);
        dot(f.x, f.y, f.radius, `rgba(${ink.flake},${alpha})`);
      }
      for (const { x, y, radius } of snow.loose) {
        if (behind(x, y)) continue;
        // A rim, or the white ones would not show on the lilac desk.
        dot(x, y + 0.4, radius + 0.7, `rgba(${ink.flake},0.6)`);
        dot(x, y, radius, `rgb(${ink.bank})`);
      }
      drawBank(box.width, ink.bank);
    },
    /** The page was laid out again, which is not a move. */
    rest: () => rest(snow),
    /** Motion was switched off: take all of it away. */
    clear() {
      flurry = 0;
      snow.flakes.length = snow.loose.length = 0;
      rest(snow);
      snow.bank.fill(0);
      canvas.hidden = true;
    },
  };
}

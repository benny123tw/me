/*
 * The desk behind the terminal: the dot grid swells like a sea, and a soft light
 * follows the pointer (or drifts on its own when the pointer is still). Moving the
 * pointer over the desk leaves a faint wake, any click drops a ripple, and dragging
 * parts the dots like a finger through water (src/lib/wake.ts). The terminal's window
 * pushes them too as it moves across the desk. Without JavaScript,
 * or with reduced motion (also when it is switched on later), the static CSS dot
 * grid stays as it is.
 *
 * The hidden `rain` command in the terminal starts a shower through the
 * `desk:rain` window event. Around New Year it snows (snow.ts).
 */

import {
  createField,
  createHull,
  expire,
  extendStroke,
  sampleWake,
  type Pen,
  type WakePoint,
} from '../lib/wake';
import { createSnowfall, type SnowInk } from './snow';

const GAP = 20;
const IDLE_MS = 3500;
const RIPPLE_MS = 3500;
const MAX_RIPPLES = 60;
const WAKE_STEP = 22; // px of pointer travel between wake drops
// The bare desk: a drag that starts on the window, text, a link or a button is not a stroke.
const BARE = 'html, body, .desk, .slot, .top, footer';

/* A ripple spreads from a point at `speed` px/s, fading by `decay` per second. */
interface Ripple {
  x: number;
  y: number;
  t: number;
  amp: number;
  speed: number;
  decay: number;
}

interface Rgb {
  r: number;
  g: number;
  b: number;
}
interface Palette {
  base: Rgb;
  alpha: number;
  crest: Rgb;
  light: Rgb;
  snow: SnowInk;
}

// Base dots match --dots in base.css for each colour scheme.
const DARK: Palette = {
  base: { r: 255, g: 255, b: 255 },
  alpha: 0.07,
  crest: { r: 185, g: 165, b: 255 },
  light: { r: 255, g: 165, b: 195 },
  snow: { flake: '226,218,255', bank: '226,218,255' },
};
const LIGHT: Palette = {
  base: { r: 70, g: 40, b: 170 },
  alpha: 0.16,
  crest: { r: 110, g: 70, b: 240 },
  light: { r: 220, g: 60, b: 130 },
  // White would not show on the lilac desk.
  snow: { flake: '139,112,236', bank: '250,248,255' },
};

/* Height of the sea at (x, y): three travelling waves with different directions
   and wavelengths, so the pattern never visibly repeats. Roughly -1..1. */
function swell(x: number, y: number, t: number) {
  const a = Math.sin(x * 0.0062 + y * 0.0031 - t * 0.55);
  const b = Math.sin(x * -0.0024 + y * 0.0071 - t * 0.38 + 1.7);
  const c = Math.sin(x * 0.0113 - y * 0.0045 - t * 0.9 + 4.1) * 0.35;
  return (a * 0.55 + b * 0.45 + c) / 1.35;
}

export function startDesk() {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const glow = document.createElement('div');
  canvas.className = 'desk-bg';
  glow.className = 'desk-glow';
  canvas.setAttribute('aria-hidden', 'true');
  glow.setAttribute('aria-hidden', 'true');
  document.body.prepend(canvas, glow);
  // Reduced motion can be switched on or off while the page is open.
  const calm = matchMedia('(prefers-reduced-motion: reduce)');

  const win = document.querySelector<HTMLElement>('.win');
  // It snows only where there is a window for it to land on, not behind the notes or the résumé.
  const snowfall = win && createSnowfall(win);
  const dark = matchMedia('(prefers-color-scheme: dark)');
  let palette = dark.matches ? DARK : LIGHT;
  dark.addEventListener('change', () => (palette = dark.matches ? DARK : LIGHT));

  let w = 0;
  let h = 0;
  let field = createField(0, 0);
  const hull = createHull();
  const light = { x: 0, y: 0, tx: 0, ty: 0, moved: -Infinity };
  const ripples: Ripple[] = [];
  function drop(r: Partial<Ripple> & { x: number; y: number }, delay = 0) {
    if (calm.matches) return;
    const ripple = {
      amp: 1.4,
      speed: 260,
      decay: 1.1,
      ...r,
      t: performance.now() + delay,
    };
    ripples.push(ripple);
    ripples.sort((a, b) => a.t - b.t);
    if (ripples.length > MAX_RIPPLES) ripples.shift();
  }

  function resize() {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    w = innerWidth;
    h = innerHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx?.setTransform(dpr, 0, 0, dpr, 0, 0);
    field = createField(Math.ceil(w / GAP + 0.5), Math.ceil(h / GAP + 0.5));
    hull.rest();
    snowfall?.rest();
  }
  resize();
  light.x = light.tx = w * 0.72;
  light.y = light.ty = h * 0.2;
  addEventListener('resize', resize);

  const inWindow = (x: number, y: number) => {
    const box = win?.getBoundingClientRect();
    return !!box && x > box.left && x < box.right && y > box.top && y < box.bottom;
  };

  // Dragging across the desk draws a stroke. On touch screens a vertical drag still
  // scrolls the page: the browser then takes the pointer over and cancels it.
  const stroke: WakePoint[] = [];
  let pen: Pen | null = null;
  let penId = -1;
  addEventListener(
    'pointerdown',
    (e) => {
      const target = e.target as Element;
      if (pen || calm.matches || !e.isPrimary || e.button !== 0 || !target.matches(BARE)) return;
      pen = { x: e.clientX, y: e.clientY, t: performance.now() };
      penId = e.pointerId;
      // Keep following the pointer when it leaves the page.
      target.setPointerCapture(penId);
      // A click on the desk still clears a selection; blocking selectstart below stops
      // the browser from doing it.
      getSelection()?.removeAllRanges();
    },
    { passive: true },
  );
  const lift = (e: PointerEvent) => {
    if (e.pointerId === penId) pen = null;
  };
  addEventListener('pointerup', lift);
  addEventListener('pointercancel', lift);
  // A stroke that crosses the page must not select its text.
  document.addEventListener('selectstart', (e) => {
    if (pen) e.preventDefault();
  });

  // A faint wake trails the pointer across the desk: the faster it moves, the
  // stronger the wake. This is how visitors find out the desk reacts to them.
  const wake = { x: NaN, y: NaN, t: 0 };
  addEventListener(
    'pointermove',
    (e) => {
      const drawing = pen !== null && e.pointerId === penId;
      if (e.pointerType === 'touch' && !drawing) return;
      const now = performance.now();
      light.tx = e.clientX;
      light.ty = e.clientY;
      light.moved = now;
      if (pen && drawing) {
        pen = extendStroke(stroke, pen, e.clientX, e.clientY, now);
        return;
      }
      const dist = Math.hypot(e.clientX - wake.x, e.clientY - wake.y);
      if (!(dist < WAKE_STEP * 4)) {
        // First move, or the pointer jumped (it left and re-entered the page).
        Object.assign(wake, { x: e.clientX, y: e.clientY, t: now });
        return;
      }
      if (dist < WAKE_STEP || now - wake.t < 40) return;
      const pace = dist / (now - wake.t); // px per ms
      Object.assign(wake, { x: e.clientX, y: e.clientY, t: now });
      if (inWindow(e.clientX, e.clientY)) return;
      drop({
        x: e.clientX,
        y: e.clientY,
        amp: Math.min(0.55, 0.08 + pace * 0.18),
        speed: 190,
        decay: 2.2,
      });
    },
    { passive: true },
  );
  // Clicks inside the window ripple too. The ring travels hidden until it leaves the
  // window, so it fades more slowly to still be seen when it does.
  addEventListener(
    'pointerdown',
    (e) => {
      const inside = inWindow(e.clientX, e.clientY);
      drop({ x: e.clientX, y: e.clientY, amp: inside ? 1.2 : 1.4, decay: inside ? 0.6 : 1.1 });
    },
    { passive: true },
  );

  // `rain`: a shower of small drops on the visible desk for a few seconds.
  addEventListener('desk:rain', () => {
    const box = win?.getBoundingClientRect();
    for (let i = 0; i < 46; i++) {
      let x = 0;
      let y = 0;
      for (let tries = 0; tries < 8; tries++) {
        x = Math.random() * w;
        y = Math.random() * h;
        if (!box || x < box.left || x > box.right || y < box.top || y > box.bottom) break;
      }
      drop(
        { x, y, amp: 0.6 + Math.random() * 0.6, speed: 170, decay: 1.7 },
        i * 110 + Math.random() * 90,
      );
    }
  });

  function rippleHeight(x: number, y: number, now: number) {
    let sum = 0;
    for (const r of ripples) {
      if (r.t > now) break;
      const age = (now - r.t) / 1000;
      const off = Math.hypot(x - r.x, y - r.y) - age * r.speed;
      if (off > 60 || off < -220) continue;
      sum +=
        Math.cos(off * 0.06) * Math.exp(-(off * off) / 5000) * Math.exp(-age * r.decay) * r.amp;
    }
    return sum;
  }

  let last = performance.now();
  let time = 0;
  let frame = 0;

  function draw(now: number) {
    if (!ctx) return;
    // The first frame can be stamped a little before `last`: time must not run backwards.
    const elapsed = Math.max(0, now - last) / 1000;
    const dt = Math.min(0.05, elapsed);
    last = now;
    time += dt;
    // Drop ripples that have faded out or grown old.
    for (let i = ripples.length - 1; i >= 0; i--) {
      const r = ripples[i];
      const age = (now - r.t) / 1000;
      if (age > RIPPLE_MS / 1000 || (age > 0 && r.amp * Math.exp(-age * r.decay) < 0.03))
        ripples.splice(i, 1);
    }

    expire(stroke, now);
    const box = win?.getBoundingClientRect();
    const pushed =
      !!box &&
      hull.follow(
        {
          left: box.left + scrollX,
          top: box.top + scrollY,
          right: box.right + scrollX,
          bottom: box.bottom + scrollY,
        },
        now,
      );
    if (pushed) hull.trail(stroke, box, now);
    const parted = stroke.length > 0 || pushed;
    if (parted) sampleWake(field, stroke, now, GAP);
    if (pushed) hull.sample(field, box, GAP);

    // The light eases toward the pointer, and wanders once the pointer has been still.
    if (now - light.moved > IDLE_MS) {
      light.tx = w * (0.5 + 0.38 * Math.sin(time * 0.21));
      light.ty = h * (0.42 + 0.3 * Math.sin(time * 0.29 + 1));
    }
    const ease = 1 - Math.pow(0.0015, dt);
    light.x += (light.tx - light.x) * ease;
    light.y += (light.ty - light.y) * ease;
    glow.style.setProperty('--lx', `${light.x}px`);
    glow.style.setProperty('--ly', `${light.y}px`);

    // The window is opaque, so skip the dots behind it, and light its rim.
    if (win && box) {
      win.style.setProperty('--rx', `${light.x - box.left}px`);
      win.style.setProperty('--ry', `${light.y - box.top}px`);
    }

    const { base, alpha, crest: cc, light: lc } = palette;
    const radius = 300;
    ctx.clearRect(0, 0, w, h);
    for (let row = 0; row < field.rows; row++) {
      for (let col = 0; col < field.cols; col++) {
        const x = (col + 0.5) * GAP;
        const y = (row + 0.5) * GAP;
        if (box && x > box.left + 4 && x < box.right - 4 && y > box.top + 4 && y < box.bottom - 4)
          continue;
        const k = row * field.cols + col;
        const height = swell(x, y, time) + rippleHeight(x, y, now) + (parted ? field.lift[k] : 0);
        const px = parted ? x + field.pushX[k] : x;
        const py = parted ? y + field.pushY[k] : y;
        const crest = Math.max(0, height);
        const dx = x - light.x;
        const dy = y - light.y;
        const lit = Math.exp(-(dx * dx + dy * dy) / (radius * radius));

        // Crests and the light brighten the dot; crests under the light glint.
        let a = alpha + crest * crest * 0.3 + lit * 0.32 + crest * lit * 0.35;
        if (height < 0) a *= 1 + height * 0.45;
        a = Math.min(0.9, Math.max(0.02, a));
        const c = Math.min(1, crest);
        const r = base.r + (cc.r - base.r) * c * 0.6 + (lc.r - base.r) * lit * 0.5;
        const g = base.g + (cc.g - base.g) * c * 0.6 + (lc.g - base.g) * lit * 0.5;
        const b = base.b + (cc.b - base.b) * c * 0.6 + (lc.b - base.b) * lit * 0.5;

        ctx.fillStyle = `rgba(${r | 0},${g | 0},${b | 0},${a.toFixed(3)})`;
        ctx.beginPath();
        // The surface heaves: crests rise, troughs sink.
        ctx.arc(px, py - height * 4, 1.2 + crest * 0.9 + lit * 0.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    snowfall?.draw(ctx, w, h, elapsed, palette.snow);
    frame = requestAnimationFrame(draw);
  }

  // Runs only while the tab is visible and motion is allowed. Otherwise the canvas
  // and glow are hidden and the static CSS dot grid shows again.
  function update() {
    cancelAnimationFrame(frame);
    const live = !calm.matches;
    document.documentElement.classList.toggle('live-desk', live);
    canvas.hidden = glow.hidden = !live;
    if (!live) {
      ripples.length = stroke.length = 0;
      hull.rest();
      snowfall?.clear();
      pen = null;
      return;
    }
    if (document.hidden) return;
    last = performance.now();
    frame = requestAnimationFrame(draw);
  }
  calm.addEventListener('change', update);
  document.addEventListener('visibilitychange', update);
  update();
}

/*
 * The wake behind a drag across the desk (src/scripts/desk.ts). A stroke is kept as
 * points along its path. Each one opens a channel in the dots and sends a ridge out to
 * both sides; older points have ridges further out, so together they form a V.
 */

/** px between the points of a stroke. */
export const STEP = 18;
/** Seconds until a point has faded out. */
export const LIFE = 1.8;
/** The most points alive at once; the oldest fade early to make room. */
export const MAX_POINTS = 160;

const TAIL = 24; // points that fade early when the stroke is at MAX_POINTS
const PUSH = 13; // px a dot beside the path moves aside
const FRONT = 12; // px from the path to the ridge at first…
const SPREAD = 75; // …and how fast it moves out, in px/s
const RIDGE = 17; // width of the ridge
const REACH = STEP * 2.5; // how far along the path a point has any effect

export interface WakePoint {
  x: number;
  y: number;
  /** Unit direction of travel. */
  dx: number;
  dy: number;
  /** When the pointer passed, in ms. */
  t: number;
  amp: number;
}

/** What the wake does to each dot of a `cols` × `rows` grid. */
export interface WakeField {
  cols: number;
  rows: number;
  lift: Float32Array;
  pushX: Float32Array;
  pushY: Float32Array;
}

export function createField(cols: number, rows: number): WakeField {
  const n = cols * rows;
  return {
    cols,
    rows,
    lift: new Float32Array(n),
    pushX: new Float32Array(n),
    pushY: new Float32Array(n),
  };
}

export interface Pen {
  x: number;
  y: number;
  t: number;
}

/**
 * Adds points every STEP px from the pen to (x, y), however far the pointer jumped
 * between two events, and returns the pen's new position: the last point added.
 */
export function extendStroke(points: WakePoint[], pen: Pen, x: number, y: number, t: number): Pen {
  const dist = Math.hypot(x - pen.x, y - pen.y);
  const n = Math.floor(dist / STEP);
  if (!n) return pen;
  const dx = (x - pen.x) / dist;
  const dy = (y - pen.y) / dist;
  // Faster strokes cut deeper.
  const amp = Math.min(1, 0.6 + (dist / Math.max(1, t - pen.t)) * 0.3);
  let end = pen;
  for (let i = 1; i <= n; i++) {
    const d = i * STEP;
    end = { x: pen.x + dx * d, y: pen.y + dy * d, t: pen.t + ((t - pen.t) * d) / dist };
    points.push({ ...end, dx, dy, amp });
  }
  if (points.length > MAX_POINTS) points.splice(0, points.length - MAX_POINTS);
  return end;
}

/** Drops the points that have faded out. */
export function expire(points: WakePoint[], now: number) {
  let n = 0;
  while (n < points.length && now - points[n].t >= LIFE * 1000) n++;
  if (n) points.splice(0, n);
}

/** Fills the field for this moment. Dot (col, row) sits at gap / 2 + col * gap, and so on. */
export function sampleWake(
  field: WakeField,
  points: readonly WakePoint[],
  now: number,
  gap: number,
) {
  const { cols, rows, lift, pushX, pushY } = field;
  lift.fill(0);
  pushX.fill(0);
  pushY.fill(0);
  points.forEach((p, i) => {
    const age = (now - p.t) / 1000;
    if (age < 0 || age >= LIFE) return;
    const early = Math.min(1, (i + MAX_POINTS - points.length) / TAIL);
    const amp = p.amp * early * (1 - age / LIFE) ** 2;
    const front = FRONT + SPREAD * age;
    const across = front + RIDGE * 2.5;
    // Only visit the dots this point can reach.
    const rx = Math.abs(p.dx) * REACH + Math.abs(p.dy) * across;
    const ry = Math.abs(p.dy) * REACH + Math.abs(p.dx) * across;
    const c0 = Math.max(0, Math.ceil((p.x - rx) / gap - 0.5));
    const c1 = Math.min(cols - 1, Math.floor((p.x + rx) / gap - 0.5));
    const r0 = Math.max(0, Math.ceil((p.y - ry) / gap - 0.5));
    const r1 = Math.min(rows - 1, Math.floor((p.y + ry) / gap - 0.5));
    for (let r = r0; r <= r1; r++) {
      for (let c = c0; c <= c1; c++) {
        const ox = (c + 0.5) * gap - p.x;
        const oy = (r + 0.5) * gap - p.y;
        const along = ox * p.dx + oy * p.dy;
        const side = oy * p.dx - ox * p.dy;
        if (Math.abs(along) > REACH || Math.abs(side) > across) continue;
        // Neighbouring points overlap; 0.4 makes their weights add up to 1.
        const w = 0.4 * Math.exp(-(along * along) / (2 * STEP * STEP)) * amp;
        const off = (Math.abs(side) - front) / RIDGE;
        const inner = side / front;
        const k = r * cols + c;
        lift[k] += w * (1.7 * Math.exp(-off * off) - 0.9 * Math.exp(-2 * inner * inner));
        // Away from the path, strongest just beside it.
        const push = w * PUSH * Math.tanh(side / 6) * Math.exp(-inner * inner * 0.5);
        pushX[k] -= p.dy * push;
        pushY[k] += p.dx * push;
      }
    }
  });
}

const BOW = 70; // px from a side of the window to where its push has faded
const SHOVE = 9; // px a dot beside it moves for each px/ms of the side…
const SWELL = 0.8; // …and how much it rises
const FASTEST = 2.2; // px/ms; a faster side pushes no harder
const DRAG_MS = 90; // how long the water takes to follow the window

/** The sides of a box, in the coordinates of the page: scrolling moves no window. */
export interface Sides {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/**
 * The window as a hull in the water: each side pushes the dots in front of it as it moves out, and
 * draws them in as it moves back. So a drag has a bow wave, and a window that grows pushes all around.
 * Behind it, each corner leaves the wake of a stroke.
 */
export function createHull() {
  let last: (Sides & { t: number }) | undefined;
  /** How fast each side moves outward, in px/ms, a little behind the window. */
  const out: Sides = { left: 0, top: 0, right: 0, bottom: 0 };
  let pens: Pen[] = [];

  return {
    /** Follows the window, and says whether the water beside it is moving. */
    follow({ left, top, right, bottom }: Sides, now: number): boolean {
      const dt = last ? now - last.t : 0;
      if (last && dt > 0) {
        const catchUp = 1 - Math.exp(-dt / DRAG_MS);
        const ease = (side: keyof Sides, moved: number) => {
          const speed = Math.max(-FASTEST, Math.min(FASTEST, moved / dt));
          out[side] += (speed - out[side]) * catchUp;
        };
        ease('left', last.left - left);
        ease('top', last.top - top);
        ease('right', right - last.right);
        ease('bottom', bottom - last.bottom);
      }
      last = { left, top, right, bottom, t: now };
      const moving = Object.values(out).some((speed) => Math.abs(speed) > 0.01);
      if (!moving) pens = [];
      return moving;
    },
    /** The page was laid out again, which is not a move. */
    rest() {
      last = undefined;
      pens = [];
      out.left = out.top = out.right = out.bottom = 0;
    },
    /** Adds the wake of the corners to a stroke. `box` is the window in the stroke's coordinates. */
    trail(points: WakePoint[], { left, top, right, bottom }: Sides, now: number) {
      const corners = [left, right].flatMap((x) => [top, bottom].map((y) => ({ x, y, t: now })));
      pens = corners.map((at, i) => {
        const pen = pens.at(i);
        return pen ? extendStroke(points, pen, at.x, at.y, now) : at;
      });
    },
    /** Adds the push to the field. `box` is the window in the same coordinates as the dots. */
    sample({ cols, rows, lift, pushX, pushY }: WakeField, box: Sides, gap: number) {
      const c0 = Math.max(0, Math.ceil((box.left - BOW) / gap - 0.5));
      const c1 = Math.min(cols - 1, Math.floor((box.right + BOW) / gap - 0.5));
      const r0 = Math.max(0, Math.ceil((box.top - BOW) / gap - 0.5));
      const r1 = Math.min(rows - 1, Math.floor((box.bottom + BOW) / gap - 0.5));
      for (let r = r0; r <= r1; r++) {
        const y = (r + 0.5) * gap;
        const oy = y < box.top ? y - box.top : Math.max(0, y - box.bottom);
        for (let c = c0; c <= c1; c++) {
          const x = (c + 0.5) * gap;
          const ox = x < box.left ? x - box.left : Math.max(0, x - box.right);
          const away = Math.hypot(ox, oy);
          // Behind the window, or out of reach.
          if (!away || away >= BOW) continue;
          const nx = ox / away;
          const ny = oy / away;
          const speed =
            Math.abs(nx) * (nx < 0 ? out.left : out.right) +
            Math.abs(ny) * (ny < 0 ? out.top : out.bottom);
          const push = speed * (1 - away / BOW) ** 2;
          const k = r * cols + c;
          lift[k] += push * SWELL;
          pushX[k] += nx * push * SHOVE;
          pushY[k] += ny * push * SHOVE;
        }
      }
    },
  };
}

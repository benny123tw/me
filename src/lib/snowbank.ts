/*
 * The snow that has landed on the window (src/lib/snow.ts lets it fall), kept as heights along the
 * window's top edge. It lies loose: when the window moves, only friction takes the snow along. After
 * a sudden start or stop it slides over the edge, a hard pull tears clumps off its top, and when the
 * window drops away it hangs in the air for a moment.
 */

/** px between two heights of the bank. */
export const STEP = 6;
/** The deepest the bank gets by itself, in px… */
const DEEPEST = 9;
const HEAP = 1.5; // …and how much deeper where it has slid together
/** The most room it takes above the window, in px: less than the gap to the header. */
export const TALLEST = DEEPEST * HEAP;

const EDGE = 14; // px from each end over which the bank thins out: the window's round corner
const REST = 0.5; // the steepest the bank stays, in px of height per px along the edge
const SETTLE = 1.2; // how much bank a flake makes for its size
const SINK = 2; // px per second that a heap sinks back to the usual depth

const SMOOTH = 0.03; // seconds over which the window's speed is evened out
const FASTEST = 5000; // px/s
const FRICTION = 2400; // px/s² the snow can follow sideways
const GRAVITY = 2600; // px/s² the snow can follow downwards
const CLUMP = 13; // px² of bank in one clump

/** From this speed on, in px/s, the bank comes apart, and how fast it does for each px/s more. */
const TEAR = {
  /** Sliding along the window. */
  slip: { from: 200, rate: 0.006 },
  /** The window falling away under it. */
  lift: { from: 120, rate: 0.012 },
  /** The window growing or shrinking. */
  jolt: { from: 500, rate: 0.0006 },
};

export interface Sides {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** Snow that has come off. `x` is measured from the window's left side, `y` up from its top edge. */
export interface Clump {
  x: number;
  y: number;
  /** px per second. */
  vx: number;
  vy: number;
  radius: number;
}

/** How the window moves, and how the snow on it does. All speeds are in px/s. */
export interface Grip {
  last?: Sides;
  vx: number;
  vy: number;
  snowX: number;
  snowY: number;
}

export const createGrip = (): Grip => ({ vx: 0, vy: 0, snowX: 0, snowY: 0 });

const clamp = (value: number, most: number) => Math.max(-most, Math.min(most, value));

/** The bank's usual depth at a point: uneven like real snow, and nothing at the two corners. */
function limit(i: number, length: number) {
  const x = i * STEP;
  const end = Math.min(x, (length - 1) * STEP - x);
  const uneven = 0.68 + 0.2 * Math.sin(x * 0.019 + 1) + 0.12 * Math.sin(x * 0.047);
  return DEEPEST * uneven * Math.min(1, end / EDGE);
}

export function land(bank: Float32Array, x: number, radius: number) {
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

/** Snow that is too steep slides to the lower side, and heaps sink. */
export function settle(bank: Float32Array, dt: number) {
  for (let i = 1; i < bank.length; i++) {
    const extra = Math.abs(bank[i] - bank[i - 1]) - REST * STEP;
    if (extra <= 0) continue;
    const down = bank[i] > bank[i - 1] ? 1 : -1;
    bank[i] -= (down * extra) / 2;
    bank[i - 1] += (down * extra) / 2;
  }
  for (const [i, deep] of bank.entries()) {
    const usual = limit(i, bank.length);
    if (deep > usual) bank[i] = Math.max(usual, Math.min(deep, usual * HEAP) - SINK * dt);
  }
}

/** The bank for a window of another width: stretched, so resizing does not clear it. */
export function fit(bank: Float32Array, width: number) {
  const length = Math.max(0, Math.floor(width / STEP) + 1);
  if (bank.length === length) return bank;
  if (!bank.length) return new Float32Array(length);
  return Float32Array.from({ length }, (_, i) =>
    Math.min(bank[Math.floor((i / length) * bank.length)], limit(i, length)),
  );
}

/** Follows the window to `box`, and works out how the snow on it moves. */
function follow(grip: Grip, box: Sides, dt: number) {
  const last = grip.last ?? box;
  grip.last = { left: box.left, top: box.top, right: box.right, bottom: box.bottom };
  const left = box.left - last.left;
  const right = box.right - last.right;
  const top = box.top - last.top;
  const ease = 1 - Math.exp(-dt / SMOOTH);
  grip.vx += (clamp((left + right) / 2 / dt, FASTEST) - grip.vx) * ease;
  grip.vy += (clamp(top / dt, FASTEST) - grip.vy) * ease;

  grip.snowX += clamp(grip.vx - grip.snowX, FRICTION * dt);
  // The window pushes the snow up at once, but it only falls as fast as gravity takes it.
  grip.snowY = Math.min(grip.vy, grip.snowY + GRAVITY * dt);
  return {
    slip: grip.snowX - grip.vx,
    lift: grip.vy - grip.snowY,
    jolt: (Math.abs(right - left) + Math.abs(box.bottom - last.bottom - top)) / dt,
  };
}

/** Slides the bank along by `slip` px, a little unevenly so that it heaps up. Returns what fell off. */
function slideAlong(bank: Float32Array, slip: number) {
  const from = bank.slice();
  const ends = { left: 0, right: 0 };
  bank.fill(0);
  for (const [i, deep] of from.entries()) {
    const to = i + (slip / STEP) * (0.8 + 0.2 * Math.sin(i * 0.23) * Math.cos(i * 0.071));
    const at = Math.floor(to);
    // The last px before a side are the round corner, which holds nothing.
    if (at < 1) ends.left += deep;
    else if (at > bank.length - 3) ends.right += deep;
    else {
      bank[at] += deep * (at + 1 - to);
      bank[at + 1] += deep * (to - at);
    }
  }
  return ends;
}

/** Moves the bank with its window, which is now at `box`, and returns the clumps that came off. */
export function shake(
  bank: Float32Array,
  grip: Grip,
  box: Sides,
  dt: number,
  random: () => number,
): Clump[] {
  const clumps: Clump[] = [];
  if (dt <= 0) return clumps;
  const speeds = follow(grip, box, dt);

  const loosen = (x: number, y: number, area: number) => {
    // What is left over makes one more clump now and then, so that no snow goes missing.
    const count = Math.floor(area / CLUMP + random());
    for (let n = 0; n < count; n++) {
      // They came off at any time during this step, or each step would leave a row of its own.
      const ago = random() * dt;
      clumps.push({
        x: x + (random() - 0.5) * STEP + speeds.slip * ago,
        y: y * random() + Math.max(0, speeds.lift) * ago,
        vx: grip.snowX * (0.75 + random() * 0.3) + (random() - 0.5) * 120,
        vy: Math.min(grip.snowY, 0) * 0.6 - random() * 90,
        radius: Math.sqrt(CLUMP / Math.PI) * (0.7 + random() * 0.6),
      });
    }
  };

  const pull = (['slip', 'lift', 'jolt'] as const).reduce(
    (sum, kind) => sum + Math.max(0, Math.abs(speeds[kind]) - TEAR[kind].from) * TEAR[kind].rate,
    0,
  );
  if (pull > 0) {
    const torn = 1 - Math.exp(-pull * dt);
    for (const [i, deep] of bank.entries()) {
      const off = deep * Math.min(1, torn * random() * 2);
      bank[i] = deep - off;
      loosen(i * STEP, deep, off * STEP);
    }
  }
  if (Math.abs(speeds.slip) > 1) {
    const ends = slideAlong(bank, speeds.slip * dt);
    loosen(-3, 2, ends.left * STEP);
    loosen(box.right - box.left + 3, 2, ends.right * STEP);
  }
  return clumps;
}

// What `curl bennyyen.com` prints: text with terminal colours, made at build time. The files go to
// /curl/*.txt (src/pages/curl/), and the terminal homepage shows the same text for its own curl.

import { esc } from './html';

/** The terminal's palette (src/styles/terminal.css), in the order the B sweeps through it. */
const SWEEP = ['#ff5f87', '#ff9e64', '#ffd866', '#3ddc97', '#78dcff', '#8b6cf7', '#b9a5ff'];
const [PINK, , , , , PURPLE] = SWEEP;

const ESC = '\x1b';
const RESET = `${ESC}[0m`;
const bold = (text: string) => `${ESC}[1m${text}${RESET}`;
const dim = (text: string) => `${ESC}[2m${text}${RESET}`;
const color = (hex: string, text: string) => {
  const rgb = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  return `${ESC}[38;2;${rgb.join(';')}m${text}${RESET}`;
};

/** The B of the desk's dots, which `fetch` draws too (src/lib/terminal-views.ts). */
export const B_DOTS = [
  '######.',
  '##..##.',
  '##..##.',
  '#####..',
  '##...##',
  '##...##',
  '##...##',
  '######.',
];
const sweep = (x: number, y: number) => SWEEP[Math.min(6, Math.floor((x + y * 0.4) * 0.72))];

function wrap(text: string, width: number): string[] {
  const lines = [''];
  for (const word of text.split(' ')) {
    const line = `${lines[lines.length - 1]} ${word}`.trim();
    if (line.length > width) lines.push(word);
    else lines[lines.length - 1] = line;
  }
  return lines;
}

/** As many items as fit in the width, separated by commas. */
function fit(items: readonly string[], width: number): string {
  let out = '';
  for (const item of items) {
    const next = out ? `${out}, ${item}` : item;
    if (next.length > width) break;
    out = next;
  }
  return out;
}

export interface Card {
  name: string;
  role: string;
  location: string;
  lede: string;
  email: string;
  website: string;
}

export function card({ name, role, location, lede, email, website }: Card): string {
  const host = new URL(website).host;
  const text = [
    bold(name) + color(PINK, '.'),
    `${role}, based in ${location}.`,
    '',
    // The introduction up to its list of examples, which is too long for a card.
    ...wrap(lede.replace(/:.*$/s, '.'), 54),
  ];
  const rows = Array.from({ length: Math.max(B_DOTS.length, text.length) }, (_, y) => {
    const dots = (B_DOTS[y] ?? '.......')
      .split('')
      .map((c, x) => (c === '#' ? color(sweep(x, y), '●') : ' '));
    return `  ${dots.join(' ')}   ${text[y] ?? ''}`.trimEnd();
  });
  const more = (path: string, what: string) =>
    `  ${dim('$')} curl ${host}${color(PINK, path)}    ${what}`;
  return [
    '',
    ...rows,
    '',
    more('/fish', 'my real fish config, as a plain file'),
    more('/work', 'what I have built'),
    more('/rain', 'make it rain'),
    '',
    `  ${dim('Everything else')}  ${color(PURPLE, website)}`,
    `  ${dim('Say hello')}        ${email}`,
    '',
    '',
  ].join('\n');
}

export function workList(
  work: readonly { title: string; stack: readonly string[] }[],
  website: string,
): string {
  const width = Math.max(...work.map((w) => w.title.length)) + 2;
  return [
    '',
    `  ${bold('What I have built')}`,
    '',
    ...work.map(
      ({ title, stack }, i) =>
        `  ${color(SWEEP[i % SWEEP.length], '●')} ${title.padEnd(width)}${dim(fit(stack, 74 - width))}`,
    ),
    '',
    `  ${dim('Details')}  ${color(PURPLE, `${website}/profile`)}`,
    '',
    '',
  ].join('\n');
}

/* ================= rain ================= */

const WIDTH = 34;
const HEIGHT = 10;
const FRAMES = 112;
/** The last drop falls before this frame, and the dots of the B start to land. */
const B_FROM = 78;
const B_X = 13;

/** The same shower every time, so that a build changes only when its content does. */
function random(seed: number) {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

/**
 * Drops on the desk's dots, which settle into the B. It is one text: each frame after the first
 * starts by moving the cursor back up. worker/rain.ts splits it there and sends a frame at a time.
 */
export function rain(website: string): string {
  const next = random(20261222);
  const drops = Array.from({ length: 21 }, (_, i) => ({
    x: next() * WIDTH,
    y: next() * HEIGHT,
    t: i * 3.2 + next() * 3,
    hex: SWEEP[Math.floor(next() * SWEEP.length)],
  }));

  const dotAt = (x: number, y: number, t: number): [style: string, dot: string] => {
    const [bx, by] = [x - B_X, y - 1];
    if (B_DOTS[by]?.[bx] === '#' && t >= B_FROM + (bx + by) * 1.6) return [sweep(bx, by), '●'];
    for (const d of drops) {
      const age = t - d.t;
      if (age < 0 || age > 13) continue;
      if (Math.abs(Math.hypot(x - d.x, (y - d.y) * 1.1) - age * 0.55) < 0.55)
        return [d.hex, age < 8 ? '●' : '•'];
    }
    return ['', '·'];
  };

  const frames = Array.from({ length: FRAMES }, (_, t) => {
    const rows = Array.from({ length: HEIGHT }, (__, y) => {
      // Dots of one colour share its escape codes, which makes the file several times smaller.
      const runs: [style: string, dots: string[]][] = [];
      for (let x = 0; x < WIDTH; x++) {
        const [style, dot] = dotAt(x, y, t);
        const run = runs.at(-1);
        if (run?.[0] === style) run[1].push(dot);
        else runs.push([style, [dot]]);
      }
      return `  ${runs.map(([hex, dots]) => (hex ? color(hex, dots.join(' ')) : dim(dots.join(' ')))).join(' ')}\n`;
    });
    return `${t ? `${ESC}[${HEIGHT}A` : '\n'}${rows.join('')}`;
  });
  return `${frames.join('')}\n  ${dim('The desk is not waterproof.')}  ${color(PURPLE, website)}\n\n`;
}

/* ================= on the homepage ================= */

const COLORED = new RegExp(`(${ESC}\\[[\\d;]+m[^${ESC}]*${ESC}\\[0m)`);
const PARTS = new RegExp(`^${ESC}\\[([\\d;]+)m([^${ESC}]*)`);

/** The same text for a page, without its margins. Screen readers skip the dots, a decoration. */
export const ansiHtml = (text: string) =>
  text
    .replace(/^\n+|\s+$/g, '')
    .replace(/^ {2}/gm, '')
    .split(COLORED)
    .map((part) => {
      const [, code, inner] = PARTS.exec(part) ?? [];
      if (inner === undefined) return esc(part);
      const style =
        code === '1'
          ? 'font-weight:700'
          : code === '2'
            ? 'color:var(--dim)'
            : `color:rgb(${code.split(';').slice(2).join(' ')})`;
      const hidden = /^[●•·$ ]+$/.test(inner) ? ' aria-hidden="true"' : '';
      return `<span style="${style}"${hidden}>${esc(inner)}</span>`;
    })
    .join('');

import { describe, it } from 'vite-plus/test';
import { RuleTester } from 'vite-plus/lint/plugins-dev';
import plugin from './lint-rules.ts';

RuleTester.describe = describe;
RuleTester.it = it;
const tester = new RuleTester();
const failing = (...code: string[]) => code.map((x) => ({ code: x, errors: 1 }));

tester.run('no-colour', plugin.rules['no-colour'], {
  valid: ["see('benny123tw/me#104')", "open('/#about')", "byId('#fed-up')", 'paint(palette.bg)'],
  invalid: failing("paint('#14121c')", "paint('#FFF')", 'draw(`<path fill="#e2ff1f"/>`)'),
});

tester.run('no-media-query', plugin.rules['no-media-query'], {
  valid: [
    "matchMedia('(prefers-reduced-motion: reduce)')",
    'matchMedia(ONE_WINDOW)',
    "say('a line (the full width)')",
  ],
  invalid: failing(
    "matchMedia('(max-width: 760px)')",
    "matchMedia('( width < 900px)')",
    "matchMedia('(900px > width)')",
    "matchMedia('(400px <= width <= 899px)')",
  ),
});

tester.run('no-width-check', plugin.rules['no-width-check'], {
  valid: ['w = innerWidth', 'x = innerWidth / 2', 'w < 900', 'pane.innerWidth < 900'],
  invalid: failing('innerWidth < 900', '900 >= window.innerWidth'),
});

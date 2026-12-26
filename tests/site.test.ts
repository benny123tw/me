// Opens the built site in Chrome, so build it first: `pnpm build && pnpm test:browser`.

import { preview } from 'astro';
import { chromium, type Browser, type BrowserContextOptions, type Page } from 'playwright-core';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vite-plus/test';
import { findChrome } from '../scripts/chrome.ts';
import { website } from '../src/data/profile';

let server: Awaited<ReturnType<typeof preview>>;
let browser: Browser;
/** What went wrong on the pages a test opened: script errors, and files that failed to load. */
let problems: string[] = [];

beforeAll(async () => {
  server = await preview({ logLevel: 'error', server: { host: '127.0.0.1', port: 4387 } });
  browser = await chromium.launch({ executablePath: findChrome() });
});

afterAll(async () => {
  await browser?.close();
  await server?.stop();
});

afterEach(async () => {
  await Promise.all(browser.contexts().map((context) => context.close()));
  const found = problems;
  problems = [];
  expect(found).toEqual([]);
});

async function open(path: string, options: BrowserContextOptions = {}): Promise<Page> {
  const page = await browser.newPage({
    baseURL: `http://127.0.0.1:${server.port}`,
    // Skips the typed intro and the page's animations.
    reducedMotion: 'reduce',
    ...options,
  });
  page.setDefaultTimeout(5000);
  page.on('pageerror', (error) => problems.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') problems.push(message.text());
  });
  await page.goto(path);
  return page;
}

async function press(page: Page, ...keys: string[]) {
  for (const key of keys) await page.keyboard.press(key);
}

const prompt = (page: Page) => page.getByLabel('Shell command');
const editor = (page: Page) => page.getByRole('region', { name: 'Editor' });

describe('the terminal', () => {
  it('types its intro, then runs a command', async () => {
    const page = await open('/', { reducedMotion: 'no-preference' });
    await page.getByText('New here?').waitFor();
    await prompt(page).fill('ls work');
    await press(page, 'Enter');
    await page.getByText('oauth-sdks.md').waitFor();
  });

  it('opens vim and comes back to the shell', async () => {
    const page = await open('/');
    // The prompt has the focus from the start.
    await page.keyboard.type('vim .');
    await press(page, 'Enter');
    await editor(page).getByText('README.md').waitFor();
    expect(await page.locator('#buf').evaluate((el) => el.scrollTop)).toBe(0);
    await press(page, ':', 'q', 'Enter');
    await prompt(page).waitFor();
    expect(await editor(page).isVisible()).toBe(false);
  });

  it('opens the file a link names, and searches it', async () => {
    const page = await open('/#about');
    await editor(page).getByText('about.md').waitFor();
    await press(page, '/');
    await page.keyboard.type('talks');
    await press(page, 'Enter');
    await page.getByText(/^\/talks {2}\[1\//).waitFor();
  });

  it('follows the link on a line with Enter or a click', async () => {
    const page = await open('/#contact');
    const lines = page.locator('#lines');
    await lines.getByText('copy the address').click();
    await page.getByText(/yanked to clipboard|copy is unavailable/).waitFor();
    await press(page, 'k', 'Enter');
    await page.getByRole('heading', { name: 'Say hello' }).waitFor();
    await press(page, ':', 'q', 'Enter', ':');
    await page.keyboard.type('e README.md');
    await press(page, 'Enter', ']', ']', ']', ']', 'Enter');
    await editor(page)
      .getByText(/^work\/.*\.md$/)
      .waitFor();
  });

  it('opens a work entry from anywhere on its line', async () => {
    const page = await open('/');
    await page.keyboard.type('vim README.md');
    await press(page, 'Enter');
    const line = page.locator('.ln:has(a[data-file^="work/"])').first();
    await line.click({ position: { x: 5, y: 5 } });
    await editor(page)
      .getByText(/^work\/.*\.md$/)
      .waitFor();
  });

  it('opens a file from a line that cat shows', async () => {
    const page = await open('/');
    await page.keyboard.type('cat README.md');
    await press(page, 'Enter');
    await page.locator('.cat').getByText('about.md', { exact: true }).click();
    await editor(page).getByText('about.md').waitFor();
  });

  it('copies the address without losing what is typed', async () => {
    const page = await open('/');
    await page.keyboard.type('mail');
    await press(page, 'Enter');
    await page.keyboard.type('ls wo');
    await page.getByRole('button', { name: 'Copy address' }).click();
    await page.getByText(/copied to clipboard|Copy is unavailable/).waitFor();
    expect(await prompt(page).inputValue()).toBe('ls wo');
  });

  it('keeps the count while Shift is pressed for G', async () => {
    const page = await open('/#about');
    await press(page, '5', 'Shift+G');
    await page.getByText('Ln 5/').waitFor();
  });

  it('forgets an unfinished command when another file opens', async () => {
    const page = await open('/#about');
    await press(page, '5', 'g');
    await page.getByRole('button', { name: 'files' }).click();
    await page.getByRole('button', { name: 'contact.md' }).click();
    await press(page, 'j');
    await page.getByText('Ln 2/').waitFor();
  });

  it('moves through the file tree', async () => {
    const page = await open('/#about');
    const entries = page.locator('#trl button');
    await press(page, '-', 'Shift+G');
    expect(await entries.last().getAttribute('class')).toContain('tc');
    await press(page, 'g', 'g');
    expect(await entries.first().getAttribute('class')).toContain('tc');
  });

  it('scrolls a split with gg, G and counts', async () => {
    const page = await open('/#about');
    await press(page, '?');
    const split = page.locator('#split');
    await split.getByText('normal mode').waitFor();
    const scrolled = () => split.evaluate((el) => Math.round(el.scrollTop));
    const bottom = await split.evaluate((el) => el.scrollHeight - el.clientHeight);
    expect(bottom).toBeGreaterThan(50);
    await press(page, 'Shift+G');
    await expect.poll(scrolled).toBeCloseTo(bottom, -1);
    await press(page, 'g', 'g');
    await expect.poll(scrolled).toBe(0);
    await press(page, '9', '9', '9', 'Shift+G');
    await expect.poll(scrolled).toBeCloseTo(bottom, -1);
  });

  it('finds a file by name', async () => {
    const page = await open('/#about');
    await press(page, 'Space', 'Space');
    await page.getByLabel('Find files and headings').last().fill('gateway');
    await press(page, 'Enter');
    await editor(page).getByText('work/model-gateway.md').waitFor();
  });

  it('shows a plain summary without JavaScript', async () => {
    const page = await open('/', { javaScriptEnabled: false });
    await page.getByRole('heading', { name: 'Work' }).waitFor();
  });
});

describe('the window', () => {
  const box = async (page: Page, id: string) => {
    const found = await page.locator(id).boundingBox();
    if (!found) throw new Error(`${id} is not on the page`);
    return found;
  };
  const drag = async (page: Page, x: number, y: number) => {
    const bar = await box(page, '#chrome');
    const from = { x: bar.x + bar.width / 2, y: bar.y + bar.height / 2 };
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(from.x + x, from.y + y, { steps: 5 });
    await page.mouse.up();
  };
  const pageHeight = (page: Page) => page.evaluate(() => document.documentElement.scrollHeight);

  it('follows its title bar, and keeps what is typed', async () => {
    const page = await open('/');
    const slot = await box(page, '#slot');
    expect(await box(page, '#win')).toEqual(slot);
    const height = await pageHeight(page);
    await page.keyboard.type('ls wo');
    await drag(page, 120, 90);
    const { x, y, width } = await box(page, '#win');
    expect([x - slot.x, y - slot.y, width]).toEqual([120, 90, slot.width]);
    await page.keyboard.type('rk');
    expect(await prompt(page).inputValue()).toBe('ls work');
    // Dragged past the bottom, it can still be reached and the page is no longer.
    await drag(page, 0, 2000);
    expect((await box(page, '#chrome')).y).toBeLessThan(page.viewportSize()!.height - 30);
    expect(await pageHeight(page)).toBe(height);
  });

  it('keeps the page in place while a long line runs off the screen', async () => {
    const page = await open('/');
    await drag(page, 500, 60);
    await prompt(page).pressSequentially(`echo ${'far '.repeat(30)}`);
    expect(await page.evaluate(() => scrollX)).toBe(0);
    expect((await box(page, '.top')).x).toBeGreaterThan(0);
  });

  it('fills the desk below the header, and goes back to where it was', async () => {
    const page = await open('/');
    await drag(page, 60, 40);
    const before = await box(page, '#win');
    const zoom = page.getByRole('button', { name: 'Fill the desk' });
    await zoom.click();
    const { x, y, width } = await box(page, '#win');
    const header = await box(page, '.top');
    expect(y).toBeGreaterThanOrEqual(header.y + header.height);
    expect(x + width + x).toBeCloseTo(page.viewportSize()!.width);
    await zoom.click();
    expect(await box(page, '#win')).toEqual(before);
    await page.locator('#title').dblclick();
    expect(await zoom.getAttribute('aria-pressed')).toBe('true');
  });

  it('rolls up, and typing opens it again', async () => {
    const page = await open('/');
    const full = await box(page, '#win');
    const roll = page.getByRole('button', { name: 'Roll up the window' });
    await roll.focus();
    await press(page, 'Space');
    expect((await box(page, '#win')).height).toBeLessThan(60);
    // Nothing that is out of sight takes the focus.
    await press(page, 'Tab', 'Tab');
    expect(await page.evaluate(() => !!document.activeElement?.closest('#screen'))).toBe(false);
    await page.keyboard.type('pwd');
    expect(await box(page, '#win')).toEqual(full);
    expect(await prompt(page).inputValue()).toBe('pwd');
  });

  it('closes vim, but not the shell', async () => {
    const page = await open('/#about');
    const close = page.getByRole('button', { name: 'Close', exact: true });
    await close.click();
    await prompt(page).waitFor();
    expect(await editor(page).isVisible()).toBe(false);
    await close.click();
    await page.getByText('no leaving').waitFor();
  });

  it('stays in its slot on a phone', async () => {
    const page = await open('/', {
      viewport: { width: 390, height: 800 },
      hasTouch: true,
      isMobile: true,
    });
    expect(await page.locator('#lights').getAttribute('inert')).not.toBeNull();
    await drag(page, 40, 90);
    expect(await box(page, '#win')).toEqual(await box(page, '#slot'));
  });
});

describe('the profile', () => {
  it('shows the work entry whose key is pressed', async () => {
    const page = await open('/profile');
    const tabs = page.getByRole('tab');
    expect(await tabs.nth(0).getAttribute('aria-selected')).toBe('true');
    await press(page, 'e');
    expect(await tabs.nth(1).getAttribute('aria-selected')).toBe('true');
    const panels = page.getByRole('tabpanel');
    expect(await panels.count()).toBe(1);
    expect(await panels.getAttribute('id')).toBe(await tabs.nth(1).getAttribute('aria-controls'));
    await page.locator('#toast.on').getByText('First pick').waitFor();
  });
});

// They once loaded all of the terminal's styles, three to four times what they need.
it.for(['/notes', '/resume'])('%s loads few styles', async (path, { skip }) => {
  const { status } = await fetch(`http://127.0.0.1:${server.port}${path}`);
  skip(status === 404, 'A draft, so this build leaves it out');
  const page = await open(path);
  const size = await page.evaluate(() =>
    [...document.styleSheets]
      .flatMap((sheet) => [...sheet.cssRules])
      .filter((rule) => !(rule instanceof CSSFontFaceRule))
      .reduce((sum, rule) => sum + rule.cssText.length, 0),
  );
  expect(size).toBeGreaterThan(0);
  expect(size).toBeLessThan(15_000);
});

it('has no broken page or link', { timeout: 60_000 }, async () => {
  const { origin } = new URL(`http://127.0.0.1:${server.port}`);
  const urls = new Set(['/', '/profile', '/sitemap.xml']);
  // A Set also visits what is added to it on the way.
  for (const url of urls) {
    const response = await fetch(new URL(url, origin));
    expect(response.status, url).toBe(200);
    if (!response.headers.get('content-type')?.includes('text/html')) continue;
    const page = await open(url);
    expect(await page.getByRole('heading', { level: 1 }).count(), url).toBe(1);
    const { pathname, hash } = new URL(url, origin);
    // On the homepage a fragment names a file, which opens in vim.
    if (hash && pathname === '/') expect(await editor(page).isVisible(), url).toBe(true);
    else if (hash) {
      const id = decodeURIComponent(hash.slice(1));
      expect(await page.evaluate((x) => !!document.getElementById(x), id), url).toBe(true);
    }
    const links = await page
      .locator('a[href]')
      .evaluateAll((all) => all.map((a) => (a as HTMLAnchorElement).href));
    for (const link of links) {
      const to = new URL(link);
      if (to.origin === origin || to.origin === website) urls.add(to.pathname + to.hash);
    }
    await page.close();
  }
});

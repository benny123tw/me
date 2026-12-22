// Opens the built site in Chrome, so build it first: `pnpm build && pnpm test:browser`.

import { preview } from 'astro';
import { chromium, type Browser, type BrowserContextOptions, type Page } from 'playwright-core';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vite-plus/test';
import { findChrome } from '../scripts/chrome.ts';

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

describe('the terminal', () => {
  const prompt = (page: Page) => page.getByLabel('Shell command');
  const editor = (page: Page) => page.getByRole('region', { name: 'Editor' });

  it('types its intro, then runs a command', async () => {
    const page = await open('/', { reducedMotion: 'no-preference' });
    await page.getByText('New here?').waitFor();
    await prompt(page).fill('ls work');
    await press(page, 'Enter');
    await page.getByText('oauth-sdks.md').waitFor();
  });

  it('opens vim and comes back to the shell', async () => {
    const page = await open('/');
    await prompt(page).fill('vim .');
    await press(page, 'Enter');
    await editor(page).getByText('README.md').waitFor();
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

describe('the profile', () => {
  it('shows the work entry whose key is pressed', async () => {
    const page = await open('/profile');
    const tabs = page.getByRole('tab');
    expect(await tabs.nth(0).getAttribute('aria-selected')).toBe('true');
    await press(page, 'e');
    expect(await tabs.nth(1).getAttribute('aria-selected')).toBe('true');
    expect(await page.getByRole('tabpanel').count()).toBe(1);
    await page.getByText('Achievement unlocked').waitFor();
  });
});

it('has no broken page or link', async () => {
  const paths = new Set(['/', '/profile', '/sitemap.xml']);
  // A Set also visits what is added to it on the way.
  for (const path of paths) {
    const response = await fetch(`http://127.0.0.1:${server.port}${path}`);
    expect(response.status, path).toBe(200);
    if (!response.headers.get('content-type')?.includes('text/html')) continue;
    const page = await open(path);
    expect(await page.getByRole('heading', { level: 1 }).count(), path).toBe(1);
    const links = await page
      .locator('a[href^="/"]')
      .evaluateAll((all) => all.map((a) => (a as HTMLAnchorElement).pathname));
    for (const link of links) paths.add(link);
  }
});

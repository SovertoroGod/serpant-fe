import { existsSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import puppeteer, { type Browser } from 'puppeteer-core';
import { createServer, type ViteDevServer } from 'vite';

/** Narrowest phone width we support; Burmese cards and headings must wrap here. */
const VIEWPORT_WIDTH = 320;

/** Minimal API payload so the species carousel (and its decorations) actually renders. */
const SPECIES_RESPONSE = {
  cards: ['banded_krait', 'burmese_python', 'cobra', 'oriental_rat_snake', 'reticulated_python', 'russell_viper'].map(
    (label) => ({
      label,
      common_name: 'Burmese python',
      scientific_name: 'Python bivittatus',
      description: 'A constrictor that lives near water and farmland.',
      habitat: 'Wetlands, rice fields and forest edges.',
      coexistence: 'Keep a respectful distance and never handle it.',
      updated_at: 1_700_000_000,
    }),
  ),
  total: 6,
  page: 1,
  per_page: 6,
  total_pages: 1,
};

/** puppeteer-core drives an installed Chrome, so no browser is downloaded. */
function findChrome(): string | undefined {
  return [
    process.env.CHROME_PATH,
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/usr/bin/google-chrome',
    '/usr/bin/google-chrome-stable',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  ].find((path): path is string => Boolean(path && existsSync(path)));
}

const chromePath = findChrome();
if (!chromePath) {
  console.warn('[mobile-layout] Chrome not found; set CHROME_PATH to run this test.');
}

describe.skipIf(!chromePath)('mobile layout', () => {
  let server: ViteDevServer;
  let browser: Browser;
  let origin: string;

  beforeAll(async () => {
    server = await createServer({
      logLevel: 'silent',
      server: { host: '127.0.0.1', port: 40000 + Math.floor(Math.random() * 10000) },
    });
    await server.listen();
    origin = server.resolvedUrls?.local[0]?.replace(/\/$/, '') ?? '';

    browser = await puppeteer.launch({
      executablePath: chromePath,
      headless: true,
      args: ['--no-sandbox', '--disable-gpu', '--hide-scrollbars'],
    });
  }, 120_000);

  afterAll(async () => {
    await browser?.close();
    await server?.close();
  }, 120_000);

  it('does not scroll horizontally on the home page in Burmese at 320px', async () => {
    const page = await browser.newPage();
    await page.setViewport({ width: VIEWPORT_WIDTH, height: 800 });
    await page.evaluateOnNewDocument(() => {
      localStorage.setItem('serpent-snap-language', 'my');
    });

    // Serve species cards locally so the carousel renders even without a backend.
    await page.setRequestInterception(true);
    page.on('request', (request) => {
      if (new URL(request.url()).pathname.endsWith('/species-cards') && request.method() === 'GET') {
        void request.respond({
          status: 200,
          contentType: 'application/json',
          headers: { 'Access-Control-Allow-Origin': '*' },
          body: JSON.stringify(SPECIES_RESPONSE),
        });
        return;
      }
      void request.continue();
    });

    await page.goto(origin, { waitUntil: 'load' });
    await page.waitForSelector('#hero-title');
    await page.waitForSelector('#species-results article', { timeout: 10_000 });

    const layout = await page.evaluate(() => ({
      lang: document.documentElement.lang,
      viewport: window.innerWidth,
      scrollWidth: document.documentElement.scrollWidth,
    }));

    // Guard the premise: the page really is rendering Burmese at 320px.
    expect(layout.lang).toBe('my');
    expect(layout.viewport).toBe(VIEWPORT_WIDTH);
    expect(layout.scrollWidth).toBeLessThanOrEqual(layout.viewport + 1);

    await page.close();
  }, 120_000);
});

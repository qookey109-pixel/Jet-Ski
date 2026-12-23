'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const { once } = require('node:events');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { startStaticServer } = require('./static-server');

const ROOT = path.resolve(__dirname, '..');
const CACHE_KEY = 'swimRing.osm.waikikiCoast.v1';
const WAIKIKI = 'waikiki-offshore';
const OVERPASS = /^https:\/\/(overpass-api\.de|overpass\.kumi\.systems)\//;
const bundledAsset = /\/assets\/coast\/waikiki-osm-v1\.js(?:\?.*)?$/;

async function main() {
  const { chromium } = require(process.env.JETSKI_PLAYWRIGHT_ENTRY || 'playwright');
  const chromiumAdapter = process.env.JETSKI_CHROMIUM_ADAPTER;
  const adapter = chromiumAdapter ? (await import(pathToFileURL(chromiumAdapter))).default : null;
  const launch = adapter ? { executablePath: await adapter.executablePath(), args: adapter.args } : {};
  const server = startStaticServer(path.join(ROOT, 'dist'), 0);
  let browser;
  try {
    await once(server, 'listening');
    const base = 'http://127.0.0.1:' + server.address().port;
    browser = await chromium.launch({ headless: true, ...launch });
    const context = await browser.newContext({ viewport: { width: 1200, height: 760 } });
    const stale = JSON.stringify({ savedAt: Date.UTC(2020, 0, 1), json: { elements: [] } });
    await context.addInitScript(({ cacheKey, stale, event }) => {
      localStorage.setItem('swimRing.onboarding.v01112', JSON.stringify({ version: 1, seen: true, opens: 0 }));
      localStorage.setItem('swimRing.graphics.v0114', JSON.stringify({ mode: 'low', resolutionScale: 0.7 }));
      localStorage.setItem('swimRing.progression.v0115', JSON.stringify({ unlocked: ['open-sea-circuit', event] }));
      localStorage.setItem(cacheKey, stale);
    }, { cacheKey: CACHE_KEY, stale, event: WAIKIKI });
    let overpass = 0;
    await context.route('**/*', route => {
      const url = route.request().url();
      if (url.startsWith(base + '/')) return route.continue();
      if (OVERPASS.test(url)) overpass++;
      return route.abort();
    });
    if (process.env.JETSKI_QA_DROP_BUNDLED_ASSET === '1') {
      await context.route(bundledAsset, route => route.fulfill({ body: ';', contentType: 'text/javascript' }));
    }
    const page = await context.newPage();
    const pageErrors = [];
    page.on('pageerror', error => pageErrors.push(error.name));
    await page.goto(base + '/', { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.locator('button[data-event-id="' + WAIKIKI + '"]').click({ timeout: 15000 });
    await page.locator('[data-jr-screen="menu"] [data-jr-action="start"]').first().click({ timeout: 15000 });
    await page.locator('[data-roster-screen] [data-roster-action="race"]').click({ timeout: 15000 });
    const readPhase = () => page.evaluate(() => window.JETSKI_RACE_MANAGER?.state.phase);
    try {
      await page.waitForFunction(() => window.JETSKI_RACE_MANAGER?.state.phase === 'racing', null, { timeout: 18500 });
    } catch (error) {
      const phase = await readPhase();
      throw new Error('Waikiki could not start from the player menu; phase=' + phase + ', Overpass attempts=' + overpass, { cause: error });
    }
    await page.keyboard.down('w');
    try {
      await page.waitForFunction(() => Number(document.querySelector('#speed')?.textContent) > 0, null, { timeout: 5000 });
    } finally { await page.keyboard.up('w'); }
    const receipt = await page.evaluate(cacheKey => ({
      phase: window.JETSKI_RACE_MANAGER.state.phase,
      event: window.JETSKI_RACE_MANAGER.selectedEvent.id,
      provider: window.V097_HAWAII_COAST.state.endpoint,
      coastWays: window.V097_HAWAII_COAST.state.coastlines.length,
      speedKmh: Number(document.querySelector('#speed').textContent),
      cache: localStorage.getItem(cacheKey)
    }), CACHE_KEY);
    assert.equal(receipt.phase, 'racing');
    assert.equal(receipt.event, WAIKIKI);
    assert.equal(receipt.provider, 'bundled-osm');
    assert.ok(receipt.coastWays > 0);
    assert.ok(receipt.speedKmh > 0);
    assert.equal(receipt.cache, stale);
    assert.equal(overpass, 0);
    assert.deepEqual(pageErrors, []);
    delete receipt.cache;
    Object.assign(receipt, { overpassAttempts: overpass, staleCacheUnchanged: true, pageErrors });
    const json = JSON.stringify(receipt, null, 2) + '\n';
    const receiptPath = process.env.JETSKI_QA_RECEIPT ||
      path.join(ROOT, 'artifacts', 'hands-on-acceptance-qa', 'waikiki-player-entry.json');
    fs.mkdirSync(path.dirname(receiptPath), { recursive: true });
    fs.writeFileSync(receiptPath, json);
    process.stdout.write(json);
  } finally {
    if (browser) await browser.close();
    await new Promise(resolve => server.close(resolve));
  }
}

main().catch(error => { console.error(error.message); process.exitCode = 1; });

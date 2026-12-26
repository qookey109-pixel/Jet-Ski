'use strict';

const fs = require('fs');
const path = require('path');
const { webkit } = require('playwright');
const { startStaticServer } = require('./static-server.js');

const ROOT = path.resolve(__dirname, '..');
const DIST = path.join(ROOT, 'dist');
const OUT = path.join(ROOT, 'artifacts', 'zh-hant-ui-qa');
const PORT = Number(process.env.MOBILE_MENU_QA_PORT) || 4193;
const BASE = `http://127.0.0.1:${PORT}/`;
const VIEWPORT = { width: 844, height: 390 };

function assert(value, message) {
  if (!value) throw new Error(message);
}

async function main() {
  fs.mkdirSync(OUT, { recursive: true });
  const receipt = {
    version: 'V0.11.16',
    profile: 'webkit-mobile-landscape-844x390',
    status: 'RUNNING',
    viewport: VIEWPORT,
    generatedAt: new Date().toISOString()
  };
  const server = startStaticServer(DIST, PORT);
  let browser;
  let page;
  try {
    await new Promise(resolve => setTimeout(resolve, 250));
    browser = await webkit.launch({ headless: true });
    const context = await browser.newContext({ viewport: VIEWPORT, hasTouch: true, isMobile: true });
    await context.addInitScript(() => {
      try {
        localStorage.clear();
        localStorage.setItem('swimRing.onboarding.v01112', JSON.stringify({ version: 1, seen: true, opens: 0 }));
      } catch (_) {}
    });
    page = await context.newPage();
    await page.goto(BASE, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForFunction(() => Boolean(
      window.JETSKI_RELEASE && window.JETSKI_RELEASE.version === 'V0.11.16' &&
      window.JETSKI_MOBILE_UX && window.JETSKI_ZH_HANT && window.JETSKI_PROGRESSION &&
      document.body.classList.contains('v01114-compact-landscape') &&
      document.body.dataset.v01114Phase === 'menu'
    ), null, { timeout: 30000 });
    await page.waitForTimeout(500);

    const metrics = await page.evaluate(() => {
      const card = document.querySelector('[data-jr-screen="menu"].show .jr-card');
      const selectors = {
        start: '[data-jr-screen="menu"] [data-jr-action="start"]',
        free: '[data-jr-screen="menu"] [data-jr-action="free"]',
        weather: '[data-jr-screen="menu"] [data-conditions-open]',
        settings: '[data-jr-screen="menu"] [data-quality-open]',
        howTo: '[data-jr-screen="menu"] [data-onboarding-open]',
        ghost: '[data-jr-screen="menu"] [data-status-open="ghost"]'
      };
      const actions = {};
      for (const [name, selector] of Object.entries(selectors)) {
        const node = document.querySelector(selector);
        if (!node) {
          actions[name] = null;
          continue;
        }
        const rect = node.getBoundingClientRect();
        const style = getComputedStyle(node);
        actions[name] = {
          top: rect.top,
          right: rect.right,
          bottom: rect.bottom,
          left: rect.left,
          width: rect.width,
          height: rect.height,
          display: style.display,
          visibility: style.visibility,
          opacity: style.opacity
        };
      }
      const cardRect = card && card.getBoundingClientRect();
      return {
        innerWidth,
        innerHeight,
        bodyClasses: document.body.className,
        card: card ? {
          top: cardRect.top,
          bottom: cardRect.bottom,
          clientHeight: card.clientHeight,
          scrollHeight: card.scrollHeight,
          scrollTop: card.scrollTop
        } : null,
        actions
      };
    });
    receipt.metrics = metrics;

    assert(metrics.card, 'Menu card is missing');
    assert(metrics.card.scrollTop === 0, `Menu card was already scrolled: ${metrics.card.scrollTop}`);
    for (const name of ['start', 'free', 'weather', 'settings', 'howTo', 'ghost']) {
      const action = metrics.actions[name];
      assert(action, `${name} action is missing`);
      assert(action.display !== 'none' && action.visibility !== 'hidden' && Number(action.opacity) > 0,
        `${name} action is not visible: ${JSON.stringify(action)}`);
      assert(action.top >= 0 && action.left >= 0 && action.right <= metrics.innerWidth && action.bottom <= metrics.innerHeight,
        `${name} action is outside the 844x390 first fold: ${JSON.stringify(action)}`);
    }

    receipt.screenshot = 'webkit-mobile-landscape-menu-first-fold.png';
    await page.screenshot({ path: path.join(OUT, receipt.screenshot), fullPage: false });

    const panelButtonsOff = () => page.evaluate(() => [...document.querySelectorAll('.cnd-card button')].filter(node => {
      if (!node.offsetParent) return false;
      const rect = node.getBoundingClientRect();
      return rect.height < 40 || rect.top < 0 || rect.left < 0 || rect.right > innerWidth || rect.bottom > innerHeight;
    }).map(node => node.textContent));

    // Free Ride: no development controls, one options button, place + waves + weather in one panel.
    await page.locator('[data-jr-screen="menu"] [data-jr-action="free"]').tap();
    await page.waitForFunction(() => document.body.dataset.v01114Phase === 'free-ride');
    receipt.freeRide = await page.evaluate(() => ({
      devControls: ['.physics-controls', '.world-controls', '.sea-controls', '.help', '.v01114-dev-overlay']
        .filter(selector => [...document.querySelectorAll(selector)].some(node => node.offsetParent || node.getClientRects().length)),
      hudRows: [...document.querySelectorAll('.hud > div')].filter(node => node.getClientRects().length).map(node => node.textContent.trim())
    }));
    assert(receipt.freeRide.devControls.length === 0, `Free Ride shows development controls: ${receipt.freeRide.devControls}`);
    assert(receipt.freeRide.hudRows.length === 1, `Free Ride HUD should only show speed: ${receipt.freeRide.hudRows}`);
    await page.screenshot({ path: path.join(OUT, 'webkit-mobile-landscape-free-ride.png'), fullPage: false });
    await page.locator('.jr-free-options').tap();
    const freeOutside = await panelButtonsOff();
    assert(freeOutside.length === 0, `Free Ride options off screen or too small: ${freeOutside}`);
    await page.locator('[data-cnd-place="hawaii-coast"]').tap();
    await page.locator('[data-cnd-wave="rough"]').tap();
    await page.locator('[data-cnd-weather-id="snow"]').tap();
    await page.screenshot({ path: path.join(OUT, 'webkit-mobile-landscape-free-ride-options.png'), fullPage: false });
    await page.locator('[data-cnd-ride]').tap();
    await page.waitForFunction(() => window.JETSKI_WEATHER.state.drops > 0 && activeSeaKey === 'rough' &&
      window.V097_WORLD_MODES.mode === 'hawaii-coast', null, { timeout: 30000 });
    assert(await page.evaluate(() => window.JETSKI_CONDITIONS.preferences.waves === 'track'),
      'Waves chosen in Free Ride must not change the race setting');
    await page.locator('.jr-free-options').tap();
    await page.locator('[data-cnd-place="open-sea"]').tap();
    await page.locator('[data-cnd-menu]').tap();
    await page.waitForFunction(() => document.body.dataset.v01114Phase === 'menu');

    // Waves and weather: reachable from the first fold, fits the phone, and reaches the race.
    await page.locator('[data-conditions-open="menu"]').tap();
    const outside = await panelButtonsOff();
    assert(outside.length === 0, `Waves and weather choices off screen or too small: ${outside}`);
    await page.locator('[data-cnd-wave="storm"]').tap();
    await page.locator('[data-cnd-weather-id="thunder"]').tap();
    await page.locator('[data-cnd-close]').tap();
    await page.evaluate(() => window.JETSKI_RACE_MANAGER.startRace());
    await page.waitForFunction(() => window.JETSKI_RACE_MANAGER.state.phase === 'racing' &&
      window.JETSKI_WEATHER.state.drops > 0 && window.JETSKI_WEATHER.state.strikes > 0, null, { timeout: 90000 });
    receipt.conditions = await page.evaluate(() => ({
      sea: window.JETSKI_RACE_MANAGER.course.seaState,
      recordEligible: window.JETSKI_RACE_MANAGER.course.recordEligible,
      weather: Object.assign({}, window.JETSKI_WEATHER.state)
    }));
    assert(receipt.conditions.sea === 'storm' && receipt.conditions.recordEligible === false,
      `Chosen waves did not reach the race: ${JSON.stringify(receipt.conditions)}`);
    await page.screenshot({ path: path.join(OUT, 'webkit-mobile-landscape-thunderstorm.png'), fullPage: false });
    receipt.status = 'PASS';
    await context.close();
  } catch (error) {
    receipt.status = 'FAIL';
    receipt.failure = String(error && error.stack || error);
    if (page) {
      try {
        receipt.screenshot = 'webkit-mobile-landscape-menu-first-fold-fail.png';
        await page.screenshot({ path: path.join(OUT, receipt.screenshot), fullPage: false });
      } catch (_) {}
    }
    process.exitCode = 1;
  } finally {
    fs.writeFileSync(path.join(OUT, 'mobile-landscape-menu-receipt.json'), JSON.stringify(receipt, null, 2));
    if (browser) await browser.close().catch(() => {});
    await new Promise(resolve => server.close(resolve));
    console.log(JSON.stringify(receipt, null, 2));
  }
}

main().catch(error => {
  console.error(error && error.stack || error);
  process.exitCode = 1;
});

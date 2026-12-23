'use strict';

// V0.11.16 T17 themed-track browser QA (Chromium + WebKit, desktop + mobile landscape).
// Plays every themed track end to end through the real menu: Themed Tracks tab, card
// selection, countdown, three AI rivals, ordered gates for every lap, results, Next chain.
// Run after `npm run build`: node -r ./scripts/browser-release-overpass-stub.js scripts/themed-tracks-qa.js

const fs = require('fs');
const path = require('path');
const { chromium, webkit } = require('playwright');
const { startStaticServer } = require('./static-server.js');

const ROOT = path.resolve(__dirname, '..');
const DIST = path.join(ROOT, 'dist');
const OUT = path.join(ROOT, 'artifacts', 'themed-tracks-qa');
const PORT = Number(process.env.THEMED_QA_PORT) || 4195;
const BASE = `http://127.0.0.1:${PORT}/`;
const TRACKS = [
  ['harbor-city-sprint', 'harbor'],
  ['jungle-canyon-run', 'jungle'],
  ['volcano-isle-loop', 'volcano'],
  ['sunset-coast-cruise', 'sunset'],
  ['glacier-drift', 'glacier']
];

function assert(value, message) {
  if (!value) throw new Error(message);
}

function receipt(engine, profile) {
  return { engine, profile, startedAt: new Date().toISOString(), assertions: [], consoleErrors: [], pageErrors: [], requestFailures: [], screenshots: [], status: 'RUNNING' };
}

function pass(r, label, detail) {
  r.assertions.push({ label, status: 'PASS', detail: detail == null ? null : detail });
}

async function shot(page, r, label) {
  const file = `${r.engine}-${r.profile}-${label}.png`.replace(/[^a-z0-9_.-]+/gi, '-').toLowerCase();
  await page.screenshot({ path: path.join(OUT, file) });
  r.screenshots.push(file);
}

async function prepare(context) {
  await context.addInitScript(() => {
    try {
      if (sessionStorage.getItem('jetski.themed.qa')) return;
      localStorage.clear();
      sessionStorage.setItem('jetski.themed.qa', '1');
      localStorage.setItem('swimRing.onboarding.v01112', JSON.stringify({ version: 1, seen: true, opens: 0 }));
      localStorage.setItem('swimRing.graphics.v0114', JSON.stringify({ mode: 'medium', resolutionScale: 0.85, shadowOverride: null, motionEffects: true }));
    } catch (_) {}
  });
}

function captureErrors(page, r) {
  page.on('console', message => { if (message.type() === 'error') r.consoleErrors.push(message.text()); });
  page.on('pageerror', error => r.pageErrors.push(String(error && error.stack || error)));
  page.on('requestfailed', request => {
    if (request.url().startsWith(BASE)) r.requestFailures.push({ url: request.url(), reason: request.failure() && request.failure().errorText || 'failed' });
  });
}

async function ready(page) {
  await page.waitForFunction(() => Boolean(
    window.THREE && window.JETSKI_RELEASE && window.JETSKI_RACE_MANAGER && window.JETSKI_PROGRESSION &&
    window.JETSKI_RACE_AI && window.JETSKI_THEMED_TRACKS && window.JETSKI_TROPICAL_ISLANDS &&
    window.JETSKI_ZH_HANT && document.body.dataset.v01114Phase === 'menu'
  ), null, { timeout: 30000 });
  await page.waitForTimeout(600);
}

async function menuCheck(page, r) {
  const tab = page.locator('[data-jr-screen="menu"] .jr-track-tab[data-track-view="themed"]');
  await tab.waitFor({ state: 'visible', timeout: 10000 });
  await tab.click();
  const menu = await page.evaluate(() => {
    const cards = Array.from(document.querySelectorAll('[data-jr-screen="menu"] .jr-event-card'));
    const rect = selector => {
      const node = document.querySelector(selector);
      if (!node) return null;
      const b = node.getBoundingClientRect();
      return { top: b.top, bottom: b.bottom, height: b.height, display: getComputedStyle(node).display };
    };
    return {
      view: window.JETSKI_PROGRESSION.view,
      ids: cards.map(card => card.dataset.eventId),
      disabled: cards.filter(card => card.disabled).length,
      names: cards.map(card => card.querySelector('.jr-event-name').textContent.trim()),
      tabText: document.querySelector('.jr-track-tab[data-track-view="themed"]').textContent.trim(),
      start: rect('[data-jr-screen="menu"] [data-jr-action="start"]'),
      free: rect('[data-jr-screen="menu"] [data-jr-action="free"]'),
      viewportHeight: window.innerHeight
    };
  });
  assert(menu.view === 'themed', 'Themed tab did not switch view: ' + JSON.stringify(menu));
  assert(JSON.stringify(menu.ids) === JSON.stringify(TRACKS.map(t => t[0])), 'Themed cards mismatch: ' + JSON.stringify(menu.ids));
  assert(menu.disabled === 0, 'Themed tracks must all be selectable');
  assert(menu.tabText === '主題賽道', 'Themed tab not translated: ' + menu.tabText);
  assert(menu.names.every(name => /[\u4e00-\u9fff]/.test(name)), 'Themed track names not translated: ' + JSON.stringify(menu.names));
  for (const key of ['start', 'free']) {
    const b = menu[key];
    assert(b && b.display !== 'none' && b.height > 0 && b.bottom <= menu.viewportHeight + 0.5, `${key} button below the first fold: ${JSON.stringify(menu)}`);
  }
  pass(r, 'menu/themed-tab', menu);
  await shot(page, r, 'menu-themed');
}

async function crossCurrentGate(page) {
  const before = await page.evaluate(() => {
    const m = window.JETSKI_RACE_MANAGER;
    if (m.state.phase !== 'racing') return { ok: false, phase: m.state.phase };
    const gate = m.state.nextCheckpointIndex;
    const cp = m.course.checkpoints[gate];
    const radius = Number(m.course.checkpointRadiusM) || 14;
    let craft = null;
    try { craft = eval('ski'); } catch (_) {}
    if (!cp || !craft) return { ok: false, reason: 'gate-or-craft-unavailable' };
    craft.position.x = cp.x + radius * 3;
    craft.position.z = cp.z;
    return { ok: true, gate, lap: m.state.lap, checkpointsPassed: m.state.checkpointsPassed };
  });
  if (!before.ok) return before;
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  const entered = await page.evaluate(expected => {
    const m = window.JETSKI_RACE_MANAGER;
    if (m.state.phase !== 'racing' || m.state.nextCheckpointIndex !== expected) return { ok: false, phase: m.state.phase, gate: m.state.nextCheckpointIndex };
    const cp = m.course.checkpoints[expected];
    let craft = null;
    try { craft = eval('ski'); } catch (_) {}
    craft.position.x = cp.x;
    craft.position.z = cp.z;
    return { ok: true };
  }, before.gate);
  if (!entered.ok) return entered;
  await page.waitForFunction(prev => {
    const s = window.JETSKI_RACE_MANAGER.state;
    return s.phase === 'finished' || s.checkpointsPassed > prev.checkpointsPassed || s.lap !== prev.lap;
  }, before, { timeout: 10000 });
  return { ok: true };
}

async function playTrack(page, r, id, theme, index) {
  await page.waitForFunction(() => window.JETSKI_RACE_MANAGER.state.phase === 'racing', null, { timeout: 15000 });
  await page.waitForFunction(expected => {
    const t = window.JETSKI_THEMED_TRACKS.state;
    return t.themeId === expected && t.visible && t.drawMeshes > 0;
  }, theme, { timeout: 10000 });
  const start = await page.evaluate(() => window.JETSKI_RACE_AI.racers.map(e => ({ x: e.agent.x, z: e.agent.z })));
  // Headless Chromium can render at a low frame rate, so wait for movement instead of a fixed time.
  try {
    await page.waitForFunction(from => window.JETSKI_RACE_AI.racers.every((e, i) =>
      Math.hypot(e.agent.x - from[i].x, e.agent.z - from[i].z) > 2), start, { timeout: 15000 });
  } catch (_) {}
  const scene = await page.evaluate(expected => {
    const m = window.JETSKI_RACE_MANAGER;
    const t = window.JETSKI_THEMED_TRACKS.state;
    const art = window.JETSKI_ART_DIRECTION && window.JETSKI_ART_DIRECTION.profile;
    const artCore = window.JETSKI_ART_DIRECTION_CORE;
    const ui = document.querySelector('.jr-ui');
    return {
      eventId: m.selectedEvent.id,
      theme: t.themeId,
      expected,
      props: t.propCount,
      meshes: t.drawMeshes,
      instances: t.instanceCount,
      clearance: t.minCourseClearance,
      islandsVisible: window.JETSKI_TROPICAL_ISLANDS.group.visible,
      polishVisible: Boolean(window.JETSKI_TROPICAL_POLISH && window.JETSKI_TROPICAL_POLISH.group && window.JETSKI_TROPICAL_POLISH.group.visible),
      artProfile: Boolean(art && artCore && art === artCore.profileFor(m.selectedEvent.worldMode, m.selectedEvent.id)),
      accent: ui && ui.style.getPropertyValue('--jr-event-accent'),
      racers: window.JETSKI_RACE_AI.racers.map(e => ({ x: e.agent.x, z: e.agent.z, lap: e.agent.lap }))
    };
  }, theme);
  const moved = scene.racers.filter((p, i) => Math.hypot(p.x - start[i].x, p.z - start[i].z) > 2).length;
  assert(scene.eventId === id && scene.theme === theme, 'Wrong themed race: ' + JSON.stringify(scene));
  assert(scene.props >= 8 && scene.meshes >= 8 && scene.clearance >= 19.5, 'Themed scenery budget/clearance mismatch: ' + JSON.stringify(scene));
  assert(!scene.islandsVisible && !scene.polishVisible, 'Tropical islands leaked into a themed track');
  assert(scene.artProfile, 'Themed sky/water profile not active');
  assert(scene.racers.length === 3 && moved === 3, 'AI rivals not racing: ' + JSON.stringify({ start, now: scene.racers }));
  pass(r, `race/${id}/scene`, scene);
  await shot(page, r, `${index + 1}-${id}-race`);

  for (let i = 0; i < 40; i++) {
    const phase = await page.evaluate(() => window.JETSKI_RACE_MANAGER.state.phase);
    if (phase === 'finished') break;
    assert(phase === 'racing', `${id}: unexpected phase ${phase}`);
    const crossed = await crossCurrentGate(page);
    assert(crossed.ok, `${id}: ${JSON.stringify(crossed)}`);
  }
  await page.waitForSelector('[data-jr-screen="results"].show', { timeout: 6000 });
  await page.waitForTimeout(250);
  const result = await page.evaluate(eventId => {
    const s = window.JETSKI_RACE_MANAGER.state;
    const p = window.JETSKI_PROGRESSION.profile;
    const next = document.querySelector('[data-jr-screen="results"] button[data-next-event-id]');
    return {
      phase: s.phase, lap: s.lap, laps: s.totalLaps, gates: s.checkpointsPassed,
      best: p.bestTimes[eventId] || 0, stars: p.stars[eventId] || 0,
      next: next && next.style.display !== 'none' ? next.dataset.nextEventId : '',
      results: document.querySelector('[data-jr-screen="results"].show').textContent.replace(/\s+/g, ' ').trim().slice(0, 240)
    };
  }, id);
  const expectedNext = TRACKS[index + 1] ? TRACKS[index + 1][0] : '';
  assert(result.phase === 'finished' && result.lap === result.laps && result.best > 0 && result.stars >= 1, `${id}: results not recorded ${JSON.stringify(result)}`);
  assert(result.next === expectedNext, `${id}: next-race chain ${JSON.stringify(result)}`);
  pass(r, `race/${id}/finish`, result);
  await shot(page, r, `${index + 1}-${id}-results`);
}

async function run(engine, browserType, profile, viewport) {
  const r = receipt(engine, profile);
  const browser = await browserType.launch({ headless: true });
  try {
    const mobile = profile !== 'desktop';
    const context = await browser.newContext({ viewport, hasTouch: mobile, isMobile: mobile });
    await prepare(context);
    const page = await context.newPage();
    captureErrors(page, r);
    // No ?qa= query: the Traditional Chinese player UI only loads on the normal player URL,
    // and this QA checks the translated Themed Tracks menu.
    await page.goto(BASE, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await ready(page);
    await menuCheck(page, r);
    await page.locator(`[data-jr-screen="menu"] .jr-event-card[data-event-id="${TRACKS[0][0]}"]`).click();
    await page.locator('[data-jr-screen="menu"] [data-jr-action="start"]').first().click();
    // Main Menu Start Race opens Rider & Craft Select (#121) before the race.
    await page.locator('[data-roster-screen] [data-roster-action="race"]').click({ timeout: 15000 });
    for (let i = 0; i < TRACKS.length; i++) {
      await playTrack(page, r, TRACKS[i][0], TRACKS[i][1], i);
      if (i < TRACKS.length - 1) await page.locator('[data-jr-screen="results"] button[data-next-event-id]').first().click();
    }
    const champ = await page.evaluate(() => {
      const p = window.JETSKI_PROGRESSION.profile;
      const core = window.JETSKI_PROGRESSION_CORE;
      return { unlocked: p.unlocked, championshipStars: core.totalStars(p), tier: core.championshipTier(p), finishes: p.totalFinishes };
    });
    assert(JSON.stringify(champ.unlocked) === '["open-sea-circuit"]' && champ.championshipStars === 0 && champ.tier === 'QUALIFYING' && champ.finishes === 5,
      'Themed races changed the Championship: ' + JSON.stringify(champ));
    pass(r, 'championship/untouched', champ);
    assert(!r.consoleErrors.length, 'Console errors: ' + r.consoleErrors.join(' | '));
    assert(!r.pageErrors.length, 'Page errors: ' + r.pageErrors.join(' | '));
    assert(!r.requestFailures.length, 'Local requests failed: ' + JSON.stringify(r.requestFailures));
    pass(r, 'console/no-errors', true);
    r.status = 'PASS';
    await context.close();
  } catch (error) {
    r.status = 'FAIL';
    r.failure = String(error && error.stack || error);
  } finally {
    r.finishedAt = new Date().toISOString();
    await browser.close();
  }
  return r;
}

async function main() {
  assert(fs.existsSync(path.join(DIST, 'index.html')), 'dist/index.html missing; run npm run build first');
  fs.rmSync(OUT, { recursive: true, force: true });
  fs.mkdirSync(OUT, { recursive: true });
  const server = startStaticServer(DIST, PORT);
  await new Promise(resolve => setTimeout(resolve, 250));
  const results = [];
  try {
    results.push(await run('chromium', chromium, 'desktop', { width: 1280, height: 720 }));
    results.push(await run('webkit', webkit, 'desktop', { width: 1280, height: 720 }));
    results.push(await run('webkit', webkit, 'mobile-landscape', { width: 844, height: 390 }));
  } finally {
    await new Promise(resolve => server.close(resolve));
  }
  fs.writeFileSync(path.join(OUT, 'receipt.json'), JSON.stringify({ version: 'V0.11.16-T17', generatedAt: new Date().toISOString(), results }, null, 2));
  for (const r of results) {
    console.log(`${r.engine} ${r.profile}: ${r.status}`);
    if (r.failure) console.error(r.failure);
  }
  if (results.some(r => r.status !== 'PASS')) process.exitCode = 1;
}

main().catch(error => {
  console.error(error && error.stack || error);
  process.exitCode = 1;
});

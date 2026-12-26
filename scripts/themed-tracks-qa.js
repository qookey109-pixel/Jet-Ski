'use strict';

// Tour track browser QA (Chromium + WebKit, desktop + mobile landscape), on the normal
// Traditional Chinese player page. Loads a save from before the tour, checks the single
// 9-track menu and what the save keeps, then races tracks of both formats with their
// scenery, AI rivals, HUD, results and finish. Browser Release QA drives the full tour.
// Run after `npm run build`: node -r ./scripts/browser-release-overpass-stub.js scripts/themed-tracks-qa.js

const fs = require('fs');
const path = require('path');
const { chromium, webkit } = require('playwright');
const { startStaticServer } = require('./static-server.js');
const Tour = require('../src/game/progression-core.js');

const ROOT = path.resolve(__dirname, '..');
const DIST = path.join(ROOT, 'dist');
const OUT = path.join(ROOT, 'artifacts', 'themed-tracks-qa');
const PORT = Number(process.env.THEMED_QA_PORT) || 4195;
const BASE = `http://127.0.0.1:${PORT}/`;
const SPRINTS = Tour.EVENTS.filter(event => event.format === 'sprint').map(event => event.id);
const ALL = Tour.EVENTS.map(event => event.id);
// The four-race Championship finished, before the tour existed.
const OLD_SAVE = {
  version: 2,
  unlocked: ['open-sea-circuit', 'waikiki-offshore', 'qixingtan-bluewater', 'pacific-crown-final'],
  bestTimes: { 'open-sea-circuit': 61000, 'jungle-canyon-run': 62000, 'volcano-isle-loop': 63000 },
  completions: { 'open-sea-circuit': 1, 'waikiki-offshore': 1, 'qixingtan-bluewater': 1, 'pacific-crown-final': 1, 'volcano-isle-loop': 1 },
  stars: { 'open-sea-circuit': 3, 'waikiki-offshore': 3, 'qixingtan-bluewater': 3, 'pacific-crown-final': 3, 'volcano-isle-loop': 1 },
  totalFinishes: 5
};

function assert(value, message) {
  if (!value) throw new Error(message);
}

function receipt(engine, profile) {
  return { engine, profile, startedAt: new Date().toISOString(), assertions: [], consoleErrors: [], pageErrors: [], requestFailures: [], screenshots: [], status: 'RUNNING' };
}

function pass(r, label, detail) {
  r.assertions.push({ label, status: 'PASS', detail: detail == null ? null : detail });
}

// Progress lines, so a stopped job still shows how far it got.
function progress(r, text) {
  console.log(`${new Date().toISOString().slice(11, 19)} ${r.engine} ${r.profile}: ${text}`);
}

async function shot(page, r, label) {
  const file = `${r.engine}-${r.profile}-${label}.png`.replace(/[^a-z0-9_.-]+/gi, '-').toLowerCase();
  await page.screenshot({ path: path.join(OUT, file) });
  r.screenshots.push(file);
}

async function prepare(context) {
  await context.addInitScript(save => {
    try {
      if (sessionStorage.getItem('jetski.themed.qa')) return;
      localStorage.clear();
      sessionStorage.setItem('jetski.themed.qa', '1');
      localStorage.setItem('swimRing.progression.v0115', JSON.stringify(save));
      localStorage.setItem('swimRing.onboarding.v01112', JSON.stringify({ version: 1, seen: true, opens: 0 }));
      localStorage.setItem('swimRing.graphics.v0114', JSON.stringify({ mode: 'medium', resolutionScale: 0.85, shadowOverride: null, motionEffects: true }));
    } catch (_) {}
  }, OLD_SAVE);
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
    window.JETSKI_COAST_ROUTE && window.JETSKI_ZH_HANT && document.body.dataset.v01114Phase === 'menu'
  ), null, { timeout: 30000 });
  await page.waitForTimeout(600);
}

async function menuCheck(page, r) {
  const menu = await page.evaluate(() => {
    const cards = Array.from(document.querySelectorAll('[data-jr-screen="menu"] .jr-event-card'));
    const rect = selector => {
      const node = document.querySelector(selector);
      if (!node) return null;
      const b = node.getBoundingClientRect();
      return { top: b.top, bottom: b.bottom, height: b.height, display: getComputedStyle(node).display };
    };
    const profile = window.JETSKI_PROGRESSION.profile;
    return {
      ids: cards.map(card => card.dataset.eventId),
      disabled: cards.filter(card => card.disabled).length,
      texts: cards.map(card => card.textContent.replace(/\s+/g, ' ').trim()),
      clipped: cards.filter(card => card.scrollWidth > card.clientWidth + 1).map(card => card.dataset.eventId),
      status: document.querySelector('.jr-tour-status').textContent.trim(),
      bestTimes: profile.bestTimes,
      retiredTimes: profile.retiredTimes,
      start: rect('[data-jr-screen="menu"] [data-jr-action="start"]'),
      free: rect('[data-jr-screen="menu"] [data-jr-action="free"]'),
      viewportHeight: window.innerHeight
    };
  });
  assert(JSON.stringify(menu.ids) === JSON.stringify(ALL), 'Tour cards mismatch: ' + JSON.stringify(menu.ids));
  assert(menu.disabled === 0, 'Tracks that were open before the tour must stay open: ' + JSON.stringify(menu));
  assert(!menu.clipped.length, 'Track cards overflow: ' + JSON.stringify(menu.clipped));
  assert(menu.texts.every(text => /[\u4e00-\u9fff]/.test(text) && !/[A-Za-z]{3}/.test(text)), 'Track cards not translated: ' + JSON.stringify(menu.texts));
  assert(menu.texts.filter(text => text.includes('單程')).length === SPRINTS.length, 'Route format missing on cards: ' + JSON.stringify(menu.texts));
  assert(menu.status.includes('5 / 9') && menu.status.includes('★13/27') && menu.status.includes('太平洋皇冠'), 'Old progress not kept: ' + menu.status);
  assert(menu.bestTimes['volcano-isle-loop'] === 63000 && Object.keys(menu.bestTimes).length === 1 &&
    menu.retiredTimes['open-sea-circuit'] === 61000, 'Old records mismatch: ' + JSON.stringify(menu));
  for (const key of ['start', 'free']) {
    const b = menu[key];
    assert(b && b.display !== 'none' && b.height > 0 && b.bottom <= menu.viewportHeight + 0.5, `${key} button below the first fold: ${JSON.stringify(menu)}`);
  }
  pass(r, 'menu/tour-and-old-save', menu);
  await shot(page, r, 'menu-tour');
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
    // Approach from the local origin's side: the main loop holds the craft within 310 m of
    // it, and long routes cross the floating origin on the way.
    craft.position.x = cp.x - (cp.x < 0 ? -1 : 1) * radius * 3;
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

// Put the craft on the lane, a third of the way along the segment behind the next gate, so
// the screenshot shows what a player sees there.
async function posePhoto(page, r, label) {
  await page.evaluate(() => {
    const m = window.JETSKI_RACE_MANAGER, Race = window.JETSKI_RACE_COURSE;
    const index = m.state.nextCheckpointIndex === 0 ? m.course.checkpoints.length - 1 : m.state.nextCheckpointIndex - 1;
    const { a, b } = Race.segmentAt(m.course, index);
    window.__qaPose = { x: a.x + (b.x - a.x) * 0.34, z: a.z + (b.z - a.z) * 0.34, yaw: Math.atan2(b.x - a.x, b.z - a.z) };
    eval('ski.position.x = __qaPose.x; ski.position.z = __qaPose.z; yaw = __qaPose.yaw; speed = 0; lateralSlip = 0;');
  });
  await page.waitForTimeout(1600);
  await shot(page, r, label);
}

async function playTrack(page, r, id, finish) {
  const event = Tour.getEvent(id);
  await page.evaluate(() => window.JETSKI_RACE_MANAGER.showMainMenu());
  await page.locator(`[data-jr-screen="menu"] .jr-event-card[data-event-id="${id}"]`).click();
  await page.locator('[data-jr-screen="menu"] [data-jr-action="start"]').first().click();
  await page.locator('[data-roster-screen] [data-roster-action="race"]').click({ timeout: 15000 });
  await page.waitForFunction(() => window.JETSKI_RACE_MANAGER.state.phase === 'racing', null, { timeout: 25000 });
  if (event.theme) {
    await page.waitForFunction(expected => {
      const t = window.JETSKI_THEMED_TRACKS.state;
      return t.themeId === expected && t.visible && t.drawMeshes > 0;
    }, event.theme, { timeout: 10000 });
  }
  const racers = () => page.evaluate(() => {
    const m = window.JETSKI_RACE_MANAGER, o = window.V093_IRREGULAR_INFINITE_OCEAN.worldOffset;
    return window.JETSKI_RACE_AI.racers.map(e => ({ x: e.agent.x + o.x, z: e.agent.z + o.y, phase: m.state.phase }));
  });
  const start = await racers();
  // Headless Chromium can render at a low frame rate, so wait for movement instead of a fixed time.
  try {
    await page.waitForFunction(from => {
      const o = window.V093_IRREGULAR_INFINITE_OCEAN.worldOffset;
      return window.JETSKI_RACE_AI.racers.every((e, i) => Math.hypot(e.agent.x + o.x - from[i].x, e.agent.z + o.y - from[i].z) > 2);
    }, start, { timeout: 15000 });
  } catch (_) {}
  const now = await racers();
  const moved = now.filter((p, i) => Math.hypot(p.x - start[i].x, p.z - start[i].z) > 2).length;
  assert(moved === 3, `${id}: AI rivals not racing ` + JSON.stringify({ start, now }));
  const scene = await page.evaluate(() => {
    const m = window.JETSKI_RACE_MANAGER, Race = window.JETSKI_RACE_COURSE;
    const t = window.JETSKI_THEMED_TRACKS.state;
    const artCore = window.JETSKI_ART_DIRECTION_CORE;
    const venue = window.JETSKI_VENDOR_VENUE;
    const cps = m.course.checkpoints, end = cps[Race.finishIndex(m.course)];
    const coast = m.selectedEvent.worldMode === 'hawaii-coast' ? window.V097_HAWAII_COAST : window.V096_TAIWAN_COAST;
    const visible = selector => Array.from(document.querySelectorAll(selector)).some(node => getComputedStyle(node).display !== 'none');
    return {
      eventId: m.selectedEvent.id, format: m.course.format, laps: m.state.totalLaps,
      routeM: Math.round(Race.routeLengthM(m.course)),
      theme: t.themeId, props: t.propCount, meshes: t.drawMeshes, instances: t.instanceCount, clearance: t.minCourseClearance,
      islandsVisible: window.JETSKI_TROPICAL_ISLANDS.group.visible,
      artProfile: window.JETSKI_ART_DIRECTION.profile === artCore.profileFor(m.selectedEvent.worldMode, m.selectedEvent.id),
      lapHud: visible('.jr-hud .jr-loop-only'),
      gateHud: document.querySelector('[data-jr-gate]').textContent,
      archAtFinish: Math.hypot(venue.finishGate.position.x - end.x, venue.finishGate.position.z - end.z),
      buoySegments: window.JETSKI_TROPICAL_ARCADE.state.coveredSegments, segments: Race.segmentCount(m.course),
      shore: Boolean(m.course.shore), collisions: m.selectedEvent.coastal ? coast.state.collisions : 0,
      drawCalls: renderer.info.render.calls, coastSource: m.selectedEvent.coastal ? coast.state.endpoint : '',
      credit: Array.from(document.querySelectorAll('.jet-osm-credit')).filter(node => getComputedStyle(node).display !== 'none').map(node => node.textContent).join()
    };
  });
  assert(scene.eventId === id && scene.format === event.format && scene.theme === event.theme, 'Wrong race: ' + JSON.stringify(scene));
  assert(!event.theme || (scene.props >= 8 && scene.meshes >= 8 && scene.clearance >= 19), 'Scenery budget/clearance mismatch: ' + JSON.stringify(scene));
  assert(scene.islandsVisible === (id === 'open-sea-circuit'), 'Tropical islands on the wrong track: ' + JSON.stringify(scene));
  assert(scene.artProfile, 'Sky/water profile not active: ' + JSON.stringify(scene));
  assert(scene.buoySegments === scene.segments, 'Buoys do not cover the route: ' + JSON.stringify(scene));
  assert(scene.lapHud === (event.format === 'loop'), 'Lap HUD mismatch: ' + JSON.stringify(scene));
  assert(scene.archAtFinish < 12, 'Finish arch is not at the finish: ' + JSON.stringify(scene));
  assert(!event.coastal || scene.shore, 'Coast route did not follow the coastline: ' + JSON.stringify(scene));
  const coast = { 'waikiki-offshore': ['bundled-osm', '© OpenStreetMap contributors'], 'qixingtan-bluewater': ['bundled-moi', '海岸線：內政部國土測繪中心 2020《村里界圖》'] }[id];
  assert(scene.coastSource === (coast ? coast[0] : '') && scene.credit === (coast ? coast[1] : ''), 'Coast source or map credit mismatch: ' + JSON.stringify(scene));
  pass(r, `race/${id}/scene`, scene);
  await shot(page, r, `${ALL.indexOf(id) + 1}-${id}-start`);

  const stops = event.points.length;
  const photos = finish ? [Math.floor(stops * 0.4), Math.floor(stops * 0.75), stops - 1] : [Math.floor(stops * 0.5)];
  let photo = 0;
  for (let i = 1; i < 60; i++) {
    const state = await page.evaluate(() => ({ phase: window.JETSKI_RACE_MANAGER.state.phase, gate: window.JETSKI_RACE_MANAGER.state.nextCheckpointIndex, lap: window.JETSKI_RACE_MANAGER.state.lap }));
    if (state.phase === 'finished') break;
    assert(state.phase === 'racing', `${id}: unexpected phase ${state.phase}`);
    if (state.lap === 1 && state.gate === photos[photo]) {
      photo += 1;
      await posePhoto(page, r, `${ALL.indexOf(id) + 1}-${id}-route-${photo}`);
      if (!finish) break;
    }
    const crossed = await crossCurrentGate(page);
    assert(crossed.ok, `${id}: ${JSON.stringify(crossed)}`);
  }
  if (!finish) return;
  await page.waitForSelector('[data-jr-screen="results"].show', { timeout: 6000 });
  await page.waitForTimeout(700);
  const result = await page.evaluate(eventId => {
    const s = window.JETSKI_RACE_MANAGER.state, p = window.JETSKI_PROGRESSION.profile;
    const next = document.querySelector('[data-jr-screen="results"] button[data-next-event-id]');
    const ghost = window.JETSKI_GHOST.ghosts[eventId];
    return {
      phase: s.phase, gates: s.checkpointsPassed, elapsed: s.elapsedMs,
      best: p.bestTimes[eventId] || 0, stars: p.stars[eventId] || 0,
      ghostRoute: ghost && ghost.routeKey, route: window.JETSKI_PROGRESSION_CORE.getEvent(eventId).routeKey,
      next: next && next.style.display !== 'none' ? next.dataset.nextEventId : '',
      shifts: window.JETSKI_RACE_ORIGIN_SYNC.state.shiftEvents,
      lapStat: getComputedStyle(document.querySelector('.jr-stat.jr-loop-only')).display,
      text: document.querySelector('[data-jr-screen="results"].show').textContent.replace(/\s+/g, ' ').trim().slice(0, 260)
    };
  }, id);
  assert(result.phase === 'finished' && result.gates === stops - 1 && result.best === result.elapsed && result.stars >= 1, `${id}: results not recorded ${JSON.stringify(result)}`);
  assert(result.ghostRoute === result.route, `${id}: ghost not saved for this route ${JSON.stringify(result)}`);
  assert(result.next === ALL[ALL.indexOf(id) + 1], `${id}: next-race chain ${JSON.stringify(result)}`);
  assert(result.lapStat === 'none' && !/第 [0-9]+ 圈/.test(result.text), `${id}: lap wording on a one-way track ${JSON.stringify(result)}`);
  pass(r, `race/${id}/finish`, result);
  await shot(page, r, `${ALL.indexOf(id) + 1}-${id}-results`);
}

async function run(engine, browserType, profile, viewport, tracks) {
  const r = receipt(engine, profile);
  const browser = await browserType.launch({ headless: true });
  let page = null;
  try {
    const mobile = profile !== 'desktop';
    const context = await browser.newContext({ viewport, hasTouch: mobile, isMobile: mobile });
    await prepare(context);
    // No race may depend on the public map servers: count every request to them.
    let mapRequests = 0;
    await context.route(/^https:\/\/(?:overpass-api\.de|overpass\.kumi\.systems)\//, route => { mapRequests += 1; return route.abort(); });
    page = await context.newPage();
    captureErrors(page, r);
    // No ?qa= query: the Traditional Chinese player UI only loads on the normal player URL.
    await page.goto(BASE, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await ready(page);
    await menuCheck(page, r);
    progress(r, 'menu and old save');
    for (const id of tracks) {
      await playTrack(page, r, id, SPRINTS.includes(id));
      progress(r, id);
    }
    assert(mapRequests === 0, 'Races asked the public map servers ' + mapRequests + ' times');
    pass(r, 'coast/no-map-server-requests', mapRequests);
    assert(!r.consoleErrors.length, 'Console errors: ' + r.consoleErrors.join(' | '));
    assert(!r.pageErrors.length, 'Page errors: ' + r.pageErrors.join(' | '));
    assert(!r.requestFailures.length, 'Local requests failed: ' + JSON.stringify(r.requestFailures));
    pass(r, 'console/no-errors', true);
    r.status = 'PASS';
    await context.close();
  } catch (error) {
    r.status = 'FAIL';
    r.failure = String(error && error.stack || error);
    if (page) await shot(page, r, 'failure').catch(() => {});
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
    results.push(await run('chromium', chromium, 'desktop', { width: 1280, height: 720 }, ALL));
    results.push(await run('webkit', webkit, 'desktop', { width: 1280, height: 720 }, ['jungle-canyon-run', 'waikiki-offshore']));
    results.push(await run('webkit', webkit, 'mobile-landscape', { width: 844, height: 390 }, ['sunset-coast-cruise', 'qixingtan-bluewater', 'pacific-crown-final']));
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

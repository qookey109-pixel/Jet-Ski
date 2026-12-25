'use strict';

const fs = require('fs');
const path = require('path');
const { chromium, webkit } = require('playwright');
const { startStaticServer } = require('./static-server.js');

const ROOT = path.resolve(__dirname, '..');
const DIST = path.join(ROOT, 'dist');
const OUT = path.join(ROOT, 'artifacts', 'browser-release-qa');
const PORT = Number(process.env.BROWSER_QA_PORT) || 4191;
const BASE = `http://127.0.0.1:${PORT}/`;
const VERSION = 'V0.11.16';

function assert(value, message) {
  if (!value) throw new Error(message);
}

function receipt(engine, profile) {
  return {
    engine,
    profile,
    startedAt: new Date().toISOString(),
    assertions: [],
    consoleErrors: [],
    pageErrors: [],
    requestFailures: [],
    httpErrors: [],
    screenshots: [],
    status: 'RUNNING'
  };
}

function pass(r, label, detail) {
  r.assertions.push({ label, status: 'PASS', detail: detail == null ? null : detail });
}

function info(r, label, detail) {
  r.assertions.push({ label, status: 'INFO', detail: detail == null ? null : detail });
}

function slug(value) {
  return String(value).replace(/[^a-z0-9_-]+/gi, '-').toLowerCase();
}

async function shot(page, r, label) {
  const file = `${slug(r.engine)}-${slug(r.profile)}-${slug(label)}.png`;
  await page.screenshot({ path: path.join(OUT, file), fullPage: true });
  r.screenshots.push(file);
}

async function prepare(context) {
  await context.addInitScript(() => {
    try {
      if (sessionStorage.getItem('jetski.qa.initialized')) return;
      localStorage.clear();
      sessionStorage.setItem('jetski.qa.initialized', '1');
      localStorage.setItem('swimRing.onboarding.v01112', JSON.stringify({ version: 1, seen: true, opens: 0 }));
      localStorage.setItem('swimRing.graphics.v0114', JSON.stringify({
        mode: 'medium', resolutionScale: 0.85, shadowOverride: null, motionEffects: true
      }));
    } catch (_) {}
  });
}

function captureErrors(page, r) {
  page.on('console', message => {
    if (message.type() === 'error') r.consoleErrors.push(message.text());
  });
  page.on('pageerror', error => r.pageErrors.push(String(error && error.stack || error)));
  page.on('requestfailed', request => {
    if (request.url().startsWith(BASE)) {
      r.requestFailures.push({ url: request.url(), reason: request.failure() && request.failure().errorText || 'failed' });
    }
  });
  page.on('response', response => {
    if (response.status() >= 400 && !response.url().startsWith(BASE)) {
      r.httpErrors.push({ status: response.status(), url: response.url() });
    }
  });
}

async function ready(page) {
  await page.waitForFunction(() => Boolean(
    window.THREE && window.JETSKI_RELEASE && window.JETSKI_RACE_MANAGER &&
    window.JETSKI_PROGRESSION && window.JETSKI_RACE_AI && window.JETSKI_BOOST &&
    window.JETSKI_AUDIO && window.JETSKI_MOBILE_UX && window.JETSKI_SAVE_RECOVERY &&
    window.JETSKI_VENDOR_VENUE
  ), null, { timeout: 30000 });
  await page.waitForTimeout(800);
}

async function bootCheck(page, r) {
  const boot = await page.evaluate(() => {
    const canvas = document.querySelector('canvas');
    let render = null;
    try {
      render = typeof renderer !== 'undefined' && renderer && renderer.info ? {
        calls: Number(renderer.info.render.calls) || 0,
        triangles: Number(renderer.info.render.triangles) || 0,
        frame: Number(renderer.info.render.frame) || 0
      } : null;
    } catch (_) {}
    return {
      version: document.querySelector('#version') && document.querySelector('#version').textContent.trim(),
      release: window.JETSKI_RELEASE && window.JETSKI_RELEASE.version,
      canvas: canvas ? [canvas.width, canvas.height] : null,
      menu: Boolean(document.querySelector('[data-jr-screen="menu"].show')),
      bootError: Boolean(document.querySelector('#boot-error:not([hidden])')),
      render,
      vendorVenue: window.JETSKI_VENDOR_VENUE ? {
        version: window.JETSKI_VENDOR_VENUE.version,
        visualOnly: window.JETSKI_VENDOR_VENUE.visualOnly,
        runtimeLoaderAdded: window.JETSKI_VENDOR_VENUE.runtimeLoaderAdded,
        source: window.JETSKI_VENDOR_VENUE.state && window.JETSKI_VENDOR_VENUE.state.geometrySource,
        networkAssetFetches: window.JETSKI_VENDOR_VENUE.state && window.JETSKI_VENDOR_VENUE.state.networkAssetFetches
      } : null
    };
  });
  assert(boot.version === VERSION && boot.release === VERSION, `Version mismatch: ${JSON.stringify(boot)}`);
  assert(boot.canvas && boot.canvas[0] > 0 && boot.canvas[1] > 0, 'WebGL canvas did not initialize');
  assert(boot.menu, 'Start menu is not visible');
  assert(!boot.bootError, 'Boot error is visible');
  pass(r, 'boot/version', boot.version);
  pass(r, 'boot/canvas', boot.canvas);
  pass(r, 'boot/start-menu', true);
  const identity = await page.evaluate(() => {
    const ui = document.querySelector('.jr-ui');
    return ui.dataset.eventIdentity === 'open-sea-circuit' &&
      ui.style.getPropertyValue('--jr-event-accent') === window.JETSKI_RACE_PRESENTATION_CORE.ACCENTS.open.accent;
  });
  assert(identity, 'Initial event identity accent missing');
  assert(boot.vendorVenue && boot.vendorVenue.version === 'V0.11.16-T15', `T15 vendored venue missing: ${JSON.stringify(boot.vendorVenue)}`);
  assert(boot.vendorVenue.visualOnly === true && boot.vendorVenue.runtimeLoaderAdded === false, `T15 authority/runtime-loader boundary failed: ${JSON.stringify(boot.vendorVenue)}`);
  assert(boot.vendorVenue.networkAssetFetches === 0, `T15 must not fetch runtime assets: ${JSON.stringify(boot.vendorVenue)}`);
  pass(r, 'venue/t15-offline-geometry', boot.vendorVenue);
  info(r, 'renderer/info', boot.render);
  const quality = await page.evaluate(() => {
    const q = window.JETSKI_QUALITY;
    const perf = window.V09931_SAFARI_PERFORMANCE;
    const originalMode = q.state.mode;
    const low = q.setMode('low');
    const result = {
      level: low.level, pixelRatio: renderer.getPixelRatio(),
      reflectionSize: window.V091_VIRTOCEAN_WATER.renderTarget.width,
      reflectionFps: perf.state.reflectionTargetFps,
      shadows: renderer.shadowMap.enabled,
      physicsUntouched: q.physicsCadenceUntouched && perf.physicsCadenceUntouched
    };
    q.setMode(originalMode);
    return result;
  });
  assert(quality.level === 'low' && quality.pixelRatio <= 0.8 &&
    quality.reflectionSize === 192 && quality.reflectionFps === 20 &&
    quality.shadows === false && quality.physicsUntouched,
    'Low GPU budget mismatch: ' + JSON.stringify(quality));
  pass(r, 'quality/low-gpu-budget', quality);
  const reuse = await page.evaluate(() => {
    const ai = window.JETSKI_RACE_AI;
    const original = ai.racers.map(entry => ({
      id: entry.config.id, visual: entry.visual, agent: entry.agent,
      shell: entry.visual.getObjectByName('V01116KenneyPWCShellT16'),
      vest: entry.visual.getObjectByName('A2RiderVestPanel'),
      helmet: entry.visual.getObjectByName('A2RiderHelmet')
    }));
    const firstBuilds = ai.visualBuilds;
    for (let i = 0; i < 12; i++) ai.resetAll();
    window.__qaRacerVisuals = original;
    return {
      firstBuilds, builds: ai.visualBuilds, pooled: ai.pooledVisuals,
      stable: ai.racers.every((entry, i) => {
        const before = original[i];
        return entry.config.id === before.id && entry.visual === before.visual &&
          entry.agent !== before.agent && before.shell &&
          entry.visual.getObjectByName('V01116KenneyPWCShellT16') === before.shell &&
          entry.visual.getObjectByName('A2RiderVestPanel') === before.vest &&
          entry.visual.getObjectByName('A2RiderHelmet') === before.helmet;
      }),
      vests: new Set(original.map(entry => entry.vest.material.color.getHex())).size,
      helmets: new Set(original.map(entry => entry.helmet.material.color.getHex())).size
    };
  });
  assert(reuse.firstBuilds === 3 && reuse.builds === 3 && reuse.pooled === 3 &&
    reuse.stable && reuse.vests === 3 && reuse.helmets === 3,
    'AI visual reuse or color identity mismatch: ' + JSON.stringify(reuse));
  pass(r, 'ai/visual-pool-12-resets', reuse);
  const styles = await page.evaluate(() => window.JETSKI_RACE_AI.racers.map(entry => ({
    id: entry.config.id, styleId: entry.agent.styleId,
    baseSpeed: entry.agent.speedMps,
    straight: window.JETSKI_RACE_AI_CORE.paceFactor(entry.agent.styleId, 0, 'normal'),
    corner: window.JETSKI_RACE_AI_CORE.paceFactor(entry.agent.styleId, Math.PI / 2, 'normal'),
    rough: window.JETSKI_RACE_AI_CORE.paceFactor(entry.agent.styleId, 0, 'rough')
  })));
  assert(styles.length === 3 && styles.every(s => s.styleId === s.id && s.straight > s.corner &&
    s.rough < s.straight && s.straight <= 1.035) &&
    new Set(styles.map(s => s.corner)).size === 3, 'AI driving styles mismatch: ' + JSON.stringify(styles));
  pass(r, 'ai/driving-personalities', styles);
}

async function rosterSelect(page, r) {
  const screen = page.locator('[data-roster-screen]');
  await screen.waitFor({ state: 'visible', timeout: 10000 });
  const phase = await page.evaluate(() => window.JETSKI_RACE_MANAGER.state.phase);
  assert(phase === 'menu', 'Start Race must open Rider & Craft Select before the race: ' + phase);
  await screen.locator('[data-roster-kind="rider"][data-roster-id="riko"]').click();
  await screen.locator('[data-roster-kind="craft"][data-roster-id="storm-fin"]').click();
  const picked = await page.evaluate(() => {
    const roster = window.JETSKI_ROSTER;
    const core = window.JETSKI_ROSTER_CORE;
    const craft = ski.getObjectByName('V01116PlayerCraftT11');
    const rider = ski.getObjectByName('V01116PlayerRiderT7');
    const fin = craft.getObjectByName('RCSTailFin');
    const scale = core.craftScale('storm-fin');
    return {
      selection: roster.selection,
      saved: JSON.parse(localStorage.getItem(roster.storageKey)),
      suit: riderMat.color.getHex() === core.RIDER_BY_ID.riko.suit,
      helmet: riderHelmetMat.color.getHex() === core.RIDER_BY_ID.riko.helmet,
      pods: rider.getObjectByName('RCSCrestPodL').visible,
      fin: Boolean(fin && fin.visible),
      craftScale: Math.abs(craft.scale.z - scale.z) < 1e-9 && Math.abs(craft.scale.x - scale.x) < 1e-9,
      skiScale: ski.scale.x === 1 && ski.scale.y === 1 && ski.scale.z === 1,
      shell: Boolean(craft.getObjectByName('V01116KenneyPWCShellT16'))
    };
  });
  assert(picked.selection.riderId === 'riko' && picked.selection.craftId === 'storm-fin' &&
    picked.saved.riderId === 'riko' && picked.saved.craftId === 'storm-fin' &&
    picked.suit && picked.helmet && picked.pods && picked.fin && picked.craftScale && picked.skiScale && picked.shell,
    'Rider & Craft Select mismatch: ' + JSON.stringify(picked));
  pass(r, 'roster/select-before-race', picked);
  await shot(page, r, 'rider-craft-select');
  // Restore defaults so later visual checks keep their established baseline.
  await screen.locator('[data-roster-kind="rider"][data-roster-id="kai"]').click();
  await screen.locator('[data-roster-kind="craft"][data-roster-id="wave-dart"]').click();
  await screen.locator('[data-roster-action="race"]').click();
}

async function startRace(page, r) {
  const start = page.locator('[data-jr-screen="menu"] [data-jr-action="start"]').first();
  await start.waitFor({ state: 'visible', timeout: 10000 });
  await start.click();
  if (r) await rosterSelect(page, r);
  else {
    const confirm = page.locator('[data-roster-screen] [data-roster-action="race"]');
    await confirm.waitFor({ state: 'visible', timeout: 10000 });
    await confirm.click();
  }
  await page.waitForFunction(() => window.JETSKI_RACE_MANAGER.state.phase === 'racing', null, { timeout: 12000 });
  const stable = await page.evaluate(() => {
    const original = window.__qaRacerVisuals;
    const ai = window.JETSKI_RACE_AI;
    return !original || (ai.visualBuilds === 3 && ai.racers.every((entry, i) =>
      entry.visual === original[i].visual &&
      entry.visual.getObjectByName('V01116KenneyPWCShellT16') === original[i].shell));
  });
  assert(stable, 'AI visual pool did not survive normal countdown');
}

async function motionSample(page, motionStart) {
  const sample = await page.evaluate(() => {
    let airborneState = null;
    let gasState = null;
    let rawSpeed = null;
    let maxSpeed = null;
    try { airborneState = Boolean(eval('airborne')); } catch (_) {}
    try { gasState = Boolean(eval('input && input.gas')); } catch (_) {}
    try { rawSpeed = Number(eval('speed')); } catch (_) {}
    try { maxSpeed = Number(eval('physics.maxSpeed')); } catch (_) {}
    const planar = window.V0992_PLANAR_3DOF && window.V0992_PLANAR_3DOF.state;
    const boost = window.JETSKI_BOOST;
    return {
      requested: Boolean(boost && boost.state.requested),
      active: Boolean(boost && boost.state.active),
      activationCount: Number(boost && boost.state.activationCount) || 0,
      energy: Number(boost && boost.state.energy) || 0,
      minSpeedRatio: Number(boost && boost.config && boost.config.minSpeedRatio) || 0.06,
      airborne: airborneState,
      gas: gasState,
      speedMps: rawSpeed,
      maxSpeedMps: maxSpeed,
      speedRatio: Number.isFinite(rawSpeed) && Number.isFinite(maxSpeed) && maxSpeed > 0 ? rawSpeed / maxSpeed : null,
      planarFrames: Number(planar && planar.activeFrames) || 0,
      planarU: Number(planar && planar.u),
      planarCommandU: Number(planar && planar.commandU),
      planarSurgeAcceleration: Number(planar && planar.surgeAcceleration),
      wallMs: performance.now()
    };
  });
  if (motionStart) {
    const elapsedMs = Math.max(1, Number(sample.wallMs) - Number(motionStart.wallMs));
    const frameDelta = Math.max(0, Number(sample.planarFrames) - Number(motionStart.planarFrames));
    sample.motionElapsedMs = elapsedMs;
    sample.planarFrameDelta = frameDelta;
    sample.approxPlanarHz = frameDelta * 1000 / elapsedMs;
  }
  return sample;
}

async function driveAndBoost(page, r) {
  const before = Number(await page.locator('#speed').textContent()) || 0;
  const motionStart = await page.evaluate(() => ({
    wallMs: performance.now(),
    planarFrames: Number(window.V0992_PLANAR_3DOF && window.V0992_PLANAR_3DOF.state && window.V0992_PLANAR_3DOF.state.activeFrames) || 0
  }));

  let sample = null;
  await page.keyboard.down('w');
  try {
    try {
      await page.waitForFunction(() => {
        let rawSpeed = null;
        let maxSpeed = null;
        let gasState = false;
        let airborneState = true;
        try { rawSpeed = Number(eval('speed')); } catch (_) {}
        try { maxSpeed = Number(eval('physics.maxSpeed')); } catch (_) {}
        try { gasState = Boolean(eval('input && input.gas')); } catch (_) {}
        try { airborneState = Boolean(eval('airborne')); } catch (_) {}
        const boost = window.JETSKI_BOOST;
        const minRatio = Number(boost && boost.config && boost.config.minSpeedRatio) || 0.06;
        const ratio = Number.isFinite(rawSpeed) && Number.isFinite(maxSpeed) && maxSpeed > 0 ? rawSpeed / maxSpeed : 0;
        return gasState && !airborneState && ratio >= minRatio;
      }, null, { timeout: 30000 });
    } catch (_) {
      sample = await motionSample(page, motionStart);
      throw new Error(`Forward acceleration did not reach Boost eligibility under simulation-paced QA: ${JSON.stringify(sample)}`);
    }

    const eligible = await motionSample(page, motionStart);
    pass(r, 'motion/accelerates', `${before} -> ${Math.round((eligible.speedMps || 0) * 3.6)} km/h`);
    info(r, 'motion/frame-pacing', eligible);

    await page.keyboard.down('Space');
    try {
      await page.waitForFunction(() => Boolean(
        window.JETSKI_BOOST && window.JETSKI_BOOST.state &&
        window.JETSKI_BOOST.state.requested && window.JETSKI_BOOST.state.activationCount >= 1
      ), null, { timeout: 10000 });
    } catch (_) {
      sample = await motionSample(page, motionStart);
      throw new Error(`Boost did not activate after simulation reached eligibility: ${JSON.stringify(sample)}`);
    }
    sample = await motionSample(page, motionStart);
  } finally {
    await page.keyboard.up('Space').catch(() => {});
    await page.keyboard.up('w').catch(() => {});
  }

  const during = Number(await page.locator('#speed').textContent()) || 0;
  assert(during > before, `Craft did not accelerate: ${before} -> ${during}`);
  assert(sample && sample.requested, `Space did not reach Boost request state: ${JSON.stringify(sample)}`);
  assert(sample.activationCount >= 1, `Boost did not activate: ${JSON.stringify(sample)}`);
  pass(r, 'motion/boost-keyboard', sample);
  const oldMotion = await page.evaluate(() => {
    const q = window.JETSKI_QUALITY;
    const old = q.state.motionEffects;
    q.setMotionEffects(false);
    return old;
  });
  await page.waitForFunction(() => {
    const v = window.JETSKI_BOOST.visualState;
    return v && !v.cameraMotion && v.particles === 0 && v.opacity === 0 &&
      document.querySelector('#jetski-speed-feedback').style.opacity === '0';
  }, null, { timeout: 5000 });
  await page.evaluate(old => window.JETSKI_QUALITY.setMotionEffects(old), oldMotion);
  pass(r, 'motion/reduced-effects', true);

  await page.keyboard.press('Escape');
  await page.waitForFunction(() => window.JETSKI_RACE_MANAGER.state.phase === 'paused', null, { timeout: 3000 });
  pass(r, 'race/pause', true);
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => window.JETSKI_RACE_MANAGER.state.phase === 'racing', null, { timeout: 3000 });
  pass(r, 'race/resume', true);

  const audio = await page.evaluate(() => {
    let state = 'unavailable';
    try {
      const runtime = window.JETSKI_AUDIO.ensureAudio();
      state = runtime && runtime.context ? runtime.context.state : 'unavailable';
    } catch (_) {}
    return { state, mix: window.JETSKI_AUDIO.computeCurrentMix() };
  });
  assert(audio && audio.mix, 'Audio runtime did not expose a mix');
  pass(r, 'audio/runtime', audio);
}

async function installCoastFlowStubs(page) {
  await page.evaluate(() => {
    window.V097_WORLD_MODES = {
      mode: 'open-sea',
      pendingCoastMode: null,
      setMode(mode) { this.mode = mode; this.pendingCoastMode = null; return true; }
    };
    const coast = () => ({ state: { loaded: true, coastlines: null }, findSpawn() { return { x: 0, z: 0 }; } });
    window.V097_HAWAII_COAST = coast();
    window.V096_TAIWAN_COAST = coast();
  });
}

async function gateDiagnostics(page, before, reason) {
  return page.evaluate(({ previous, why }) => {
    const manager = window.JETSKI_RACE_MANAGER;
    const state = manager && manager.state;
    let craft = null;
    try { craft = eval('ski'); } catch (_) {}
    const target = state && manager.course && manager.course.checkpoints[state.nextCheckpointIndex];
    const radius = Number(manager && manager.course && manager.course.checkpointRadiusM) || 14;
    const dx = craft && target ? craft.position.x - target.x : null;
    const dz = craft && target ? craft.position.z - target.z : null;
    return {
      ok: false,
      reason: why,
      previous,
      phase: state && state.phase,
      gate: state && state.nextCheckpointIndex,
      lap: state && state.lap,
      checkpointsPassed: state && state.checkpointsPassed,
      craft: craft ? { x: craft.position.x, z: craft.position.z } : null,
      target: target ? { x: target.x, z: target.z, radius } : null,
      distanceToTarget: Number.isFinite(dx) && Number.isFinite(dz) ? Math.hypot(dx, dz) : null
    };
  }, { previous: before, why: reason });
}

async function crossCurrentGate(page) {
  const before = await page.evaluate(() => {
    const manager = window.JETSKI_RACE_MANAGER;
    if (!manager || manager.state.phase !== 'racing') return { ok: false, phase: manager && manager.state.phase };
    const gate = manager.state.nextCheckpointIndex;
    const cp = manager.course.checkpoints[gate];
    const radius = Number(manager.course.checkpointRadiusM) || 14;
    let craft = null;
    try { craft = eval('ski'); } catch (_) {}
    if (!cp || !craft || !craft.position) return { ok: false, reason: 'gate-or-craft-unavailable' };
    // Approach from the local origin's side: the main loop holds the craft within 310 m of
    // it, and long routes cross the floating origin on the way.
    craft.position.x = cp.x - (cp.x < 0 ? -1 : 1) * radius * 3;
    craft.position.z = cp.z;
    return {
      ok: true,
      gate,
      lap: manager.state.lap,
      checkpointsPassed: manager.state.checkpointsPassed
    };
  });
  if (!before.ok) return before;

  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));

  const entered = await page.evaluate(expectedGate => {
    const manager = window.JETSKI_RACE_MANAGER;
    if (!manager || manager.state.phase !== 'racing') return { ok: false, phase: manager && manager.state.phase };
    if (manager.state.nextCheckpointIndex !== expectedGate) {
      return { ok: false, reason: 'gate-advanced-before-entry', gate: manager.state.nextCheckpointIndex };
    }
    const cp = manager.course.checkpoints[expectedGate];
    let craft = null;
    try { craft = eval('ski'); } catch (_) {}
    if (!cp || !craft || !craft.position) return { ok: false, reason: 'gate-or-craft-unavailable' };
    craft.position.x = cp.x;
    craft.position.z = cp.z;
    return { ok: true };
  }, before.gate);
  if (!entered.ok) return entered;

  try {
    await page.waitForFunction(previous => {
      const manager = window.JETSKI_RACE_MANAGER;
      const state = manager && manager.state;
      if (!state) return false;
      return state.phase === 'finished'
        || state.checkpointsPassed > previous.checkpointsPassed
        || state.lap !== previous.lap
        || state.nextCheckpointIndex !== previous.gate;
    }, before, { timeout: 10000 });
  } catch (_) {
    return gateDiagnostics(page, before, 'gate-cross-timeout');
  }

  return page.evaluate(() => {
    const state = window.JETSKI_RACE_MANAGER.state;
    return {
      ok: true,
      phase: state.phase,
      gate: state.nextCheckpointIndex,
      lap: state.lap,
      checkpointsPassed: state.checkpointsPassed
    };
  });
}

async function finishRace(page, r, label) {
  for (let i = 0; i < 90; i++) {
    const phase = await page.evaluate(() => window.JETSKI_RACE_MANAGER.state.phase);
    if (phase === 'finished') break;
    assert(phase === 'racing', `${label}: unexpected phase ${phase}`);
    const crossed = await crossCurrentGate(page);
    assert(crossed.ok, `${label}: ${JSON.stringify(crossed)}`);
  }
  const state = await page.evaluate(() => ({
    phase: window.JETSKI_RACE_MANAGER.state.phase,
    elapsedMs: window.JETSKI_RACE_MANAGER.state.elapsedMs,
    gates: window.JETSKI_RACE_MANAGER.state.checkpointsPassed,
    eventId: window.JETSKI_RACE_MANAGER.selectedEvent.id
  }));
  assert(state.phase === 'finished', `${label}: did not finish`);
  await page.waitForSelector('[data-jr-screen="results"].show', { timeout: 5000 });
  pass(r, `${label}/finish`, state);
}

async function nextRace(page) {
  const button = page.locator('[data-jr-screen="results"] button[data-next-event-id]:not([data-next-event-id=""])').first();
  await button.waitFor({ state: 'visible', timeout: 5000 });
  await button.click();
  await page.waitForFunction(() => window.JETSKI_RACE_MANAGER.state.phase === 'racing', null, { timeout: 12000 });
  await page.waitForFunction(() => {
    const ui = document.querySelector('.jr-ui');
    const expected = window.JETSKI_RACE_PRESENTATION_CORE.identity(window.JETSKI_RACE_MANAGER.selectedEvent);
    return ui.dataset.eventIdentity === expected.id &&
      ui.style.getPropertyValue('--jr-event-accent') === expected.accent.accent;
  }, null, { timeout: 5000 });
}

async function championship(page, r) {
  await installCoastFlowStubs(page);
  const ids = await page.evaluate(() => window.JETSKI_PROGRESSION_CORE.EVENTS.map(event => event.id));
  assert(ids.length === 9 && ids[0] === 'open-sea-circuit' && ids[8] === 'pacific-crown-final', 'Tour order mismatch: ' + ids);
  for (let i = 0; i < ids.length; i++) {
    const selected = await page.evaluate(() => window.JETSKI_RACE_MANAGER.selectedEvent.id);
    assert(selected === ids[i], `Championship selection mismatch: ${selected} != ${ids[i]}`);
    await page.waitForFunction(id => {
      const a = window.JETSKI_TROPICAL_ARCADE;
      return a && a.state.coursePaletteId === id && a.state.gateCount > 0;
    }, ids[i], { timeout: 10000 });
    const route = await page.evaluate(() => {
      const a = window.JETSKI_TROPICAL_ARCADE, course = window.JETSKI_RACE_MANAGER.course;
      const p = window.JETSKI_TROPICAL_ARCADE_CORE.coursePalette(course.id);
      const gate = a.gateLayer.children[0];
      return {
        id: course.id, segments: window.JETSKI_RACE_COURSE.segmentCount(course), covered: a.state.coveredSegments,
        buoys: a.buoyMesh.count, capacity: a.buoyMesh.instanceMatrix.count,
        colorsMatch: gate.children[0].material.color.getHex() === p.gateA &&
          gate.children[1].material.color.getHex() === p.gateB && a.buoyMesh.material.color.getHex() === p.buoy
      };
    });
    assert(route.id === ids[i] && route.covered === route.segments && route.buoys <= route.capacity &&
      route.buoys % 2 === 0 && route.colorsMatch, 'Full-course readability mismatch: ' + JSON.stringify(route));
    pass(r, 'course/readability-' + ids[i], route);
    await finishRace(page, r, `championship/${ids[i]}`);
    await shot(page, r, `result-${i + 1}-${ids[i]}`);
    if (i < ids.length - 1) await nextRace(page);
  }
  await page.waitForSelector('.jr-ending.show', { timeout: 5000 });
  const result = await page.evaluate(() => {
    const p = window.JETSKI_PROGRESSION.profile;
    return {
      stars: Object.values(p.stars || {}).reduce((sum, v) => sum + (Number(v) || 0), 0),
      finishes: Number(p.totalFinishes) || 0,
      ending: document.querySelector('.jr-ending.show').textContent.replace(/\s+/g, ' ').trim()
    };
  });
  assert(result.stars === 27 && result.finishes === 9, `Championship progression mismatch: ${JSON.stringify(result)}`);
  assert(/PACIFIC\s*CROWN/i.test(result.ending), 'Pacific Crown ending missing');
  pass(r, 'championship/complete', result);
  await shot(page, r, 'championship-ending');
}

async function garageCheck(page, r, unlocked) {
  const result = await page.evaluate((allUnlocked) => {
    const cosmetics = window.JETSKI_COSMETICS;
    const core = window.JETSKI_COSMETICS_CORE;
    const name = 'V01116KenneyPWCShellT16';
    const mesh = ski.getObjectByName('V01116PlayerCraftT11').getObjectByName(name);
    const geometry = mesh.geometry;
    const color = geometry.getAttribute('color');
    const aiColors = () => window.JETSKI_RACE_AI.racers.map(entry => {
      const rival = entry.visual.getObjectByName(name);
      return rival ? Array.from(rival.geometry.getAttribute('color').array) : null;
    });
    const beforeAI = JSON.stringify(aiColors());
    const matches = (livery) => {
      const positions = window.JETSKI_VENDOR_PWC_GEOMETRY.positions;
      const primary = new THREE.Color(livery.primary);
      const accent = new THREE.Color(livery.accent);
      let primaryCount = 0, accentCount = 0, mismatches = 0;
      for (let i = 0; i < color.count; i++) {
        const x = positions[i*3], y = positions[i*3+1], z = positions[i*3+2];
        if (y < 0.29 || (y > 0.77 && z < 0.42)) continue;
        let expected;
        if (z > 0.92 && y > 0.51) { expected = primary.clone().lerp(accent, 0.18); accentCount++; }
        else if (Math.abs(x) > 0.77 && y < 0.64) continue;
        else { expected = primary; primaryCount++; }
        if (Math.abs(color.getX(i)-expected.r)>0.00002 ||
            Math.abs(color.getY(i)-expected.g)>0.00002 ||
            Math.abs(color.getZ(i)-expected.b)>0.00002) mismatches++;
      }
      return primaryCount > 0 && accentCount > 0 && mismatches === 0 &&
        mesh.userData.garageLiveryId === livery.id;
    };
    const initial = matches(cosmetics.livery);
    const checks = (allUnlocked ? core.LIVERIES : [core.LIVERIES[4]]).map(requested => {
      const expected = allUnlocked ? requested : core.LIVERIES[0];
      const chosen = cosmetics.applyLivery(requested.id);
      return {
        id: expected.id,
        ok: chosen.id === expected.id && matches(expected) &&
          localStorage.getItem(cosmetics.storageKey) === expected.id &&
          mesh.geometry === geometry && geometry.getAttribute('color') === color
      };
    });
    return { initial, checks, aiUnchanged: beforeAI === JSON.stringify(aiColors()),
      aiShells: aiColors().filter(Boolean).length, selected: cosmetics.selectedId };
  }, unlocked);
  assert(result.initial && result.checks.every(check => check.ok) && result.aiUnchanged &&
    (!unlocked || result.aiShells === 3), 'Garage T16 mismatch: ' + JSON.stringify(result));
  pass(r, unlocked ? 'garage/five-liveries-ai-isolation' : 'garage/locked-livery-fallback', result);
}

async function garageReloadCheck(page, r) {
  await page.reload({ waitUntil: 'domcontentloaded', timeout: 30000 });
  await ready(page);
  const result = await page.evaluate(() => {
    const cosmetics = window.JETSKI_COSMETICS;
    const shell = ski.getObjectByName('V01116PlayerCraftT11').getObjectByName('V01116KenneyPWCShellT16');
    return { selected: cosmetics.selectedId, shell: shell.userData.garageLiveryId,
      saved: localStorage.getItem(cosmetics.storageKey) };
  });
  assert(Object.values(result).every(id => id === 'pacific-crown'), 'Garage reload mismatch: ' + JSON.stringify(result));
  pass(r, 'garage/reload-persistence', result);
}

async function saveCheck(page, r) {
  const result = await page.evaluate(() => {
    localStorage.setItem('swimRing.googleMaps3d.apiKey', 'qa-secret-must-not-export');
    const backup = window.JETSKI_SAVE_RECOVERY.backupObject();
    const json = JSON.stringify(backup);
    return {
      hasData: Boolean(backup && backup.data),
      leakedValue: json.includes('qa-secret-must-not-export'),
      leakedKey: json.includes('swimRing.googleMaps3d.apiKey')
    };
  });
  assert(result.hasData && !result.leakedValue && !result.leakedKey, `Save security failure: ${JSON.stringify(result)}`);
  pass(r, 'save/api-key-excluded', result);
}

async function runDesktop(engine, browserType) {
  const r = receipt(engine, 'desktop');
  const browser = await browserType.launch({ headless: true });
  try {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    await prepare(context);
    const page = await context.newPage();
    captureErrors(page, r);
    await page.goto(`${BASE}?qa=desktop`, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await ready(page);
    await bootCheck(page, r);
    await shot(page, r, 'menu');
    await garageCheck(page, r, false);
    await startRace(page, r);
    await driveAndBoost(page, r);
    await shot(page, r, 'race-motion');
    await championship(page, r);
    await garageCheck(page, r, true);
    await saveCheck(page, r);
    await garageReloadCheck(page, r);
    assert(!r.consoleErrors.length, `Console errors: ${r.consoleErrors.join(' | ')}; HTTP errors: ${JSON.stringify(r.httpErrors)}`);
    assert(!r.pageErrors.length, `Page errors: ${r.pageErrors.join(' | ')}`);
    assert(!r.requestFailures.length, `Local requests failed: ${JSON.stringify(r.requestFailures)}`);
    pass(r, 'console/no-errors', true);
    pass(r, 'network/local-assets', true);
    if (r.httpErrors.length) info(r, 'network/external-http-errors', r.httpErrors);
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

async function runMobile(engine, browserType) {
  const r = receipt(engine, 'mobile-landscape');
  const browser = await browserType.launch({ headless: true });
  try {
    const context = await browser.newContext({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true });
    await prepare(context);
    const page = await context.newPage();
    captureErrors(page, r);
    await page.goto(`${BASE}?qa=mobile`, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await ready(page);
    await bootCheck(page, r);

    const profile = await page.evaluate(() => ({
      profile: window.JETSKI_MOBILE_UX.profile,
      rotate: document.querySelector('.v01114-rotate').classList.contains('show')
    }));
    assert(profile.profile.landscape && profile.profile.phoneLandscape && !profile.rotate, `Landscape profile failed: ${JSON.stringify(profile)}`);
    pass(r, 'mobile/landscape-profile', profile);
    await garageCheck(page, r, false);

    await startRace(page, r);
    await page.waitForTimeout(450);
    const layout = await page.evaluate(() => {
      const hidden = selector => {
        const node = document.querySelector(selector);
        return Boolean(node) && getComputedStyle(node).display === 'none';
      };
      const dev = Array.from(document.querySelectorAll('.v01114-dev-overlay')).map(node => ({
        text: String(node.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 80),
        hidden: getComputedStyle(node).display === 'none'
      }));
      const targets = Array.from(document.querySelectorAll('.mobile-controls button')).map(node => {
        const rect = node.getBoundingClientRect();
        return { id: node.id || node.textContent.trim(), width: rect.width, height: rect.height };
      });
      return {
        raceFocus: document.body.classList.contains('v01114-race-focus'),
        worldHidden: hidden('.world-controls'), seaHidden: hidden('.sea-controls'), physicsHidden: hidden('.physics-controls'),
        hudVisible: getComputedStyle(document.querySelector('.jr-hud')).display !== 'none',
        dev,
        targets
      };
    });
    assert(layout.raceFocus && layout.worldHidden && layout.seaHidden && layout.physicsHidden && layout.hudVisible, `Race focus layout failed: ${JSON.stringify(layout)}`);
    assert(layout.dev.length >= 3 && layout.dev.every(item => item.hidden), `EXP QA overlays still cover race view: ${JSON.stringify(layout.dev)}`);
    assert(layout.targets.every(item => item.height >= 48), `Touch target too small: ${JSON.stringify(layout.targets)}`);
    pass(r, 'mobile/race-focus-layout', layout);
    await shot(page, r, 'mobile-race');

    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(450);
    const portrait = await page.evaluate(() => ({
      profile: window.JETSKI_MOBILE_UX.profile,
      rotate: document.querySelector('.v01114-rotate').classList.contains('show')
    }));
    assert(portrait.profile.portrait && portrait.rotate, `Portrait guidance failed: ${JSON.stringify(portrait)}`);
    pass(r, 'mobile/portrait-guidance', portrait);
    await shot(page, r, 'mobile-portrait-guidance');

    assert(!r.consoleErrors.length, `Console errors: ${r.consoleErrors.join(' | ')}; HTTP errors: ${JSON.stringify(r.httpErrors)}`);
    assert(!r.pageErrors.length, `Page errors: ${r.pageErrors.join(' | ')}`);
    assert(!r.requestFailures.length, `Local requests failed: ${JSON.stringify(r.requestFailures)}`);
    pass(r, 'console/no-errors', true);
    if (r.httpErrors.length) info(r, 'network/external-http-errors', r.httpErrors);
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
    for (const [engine, type] of [['chromium', chromium], ['webkit', webkit]]) {
      results.push(await runDesktop(engine, type));
      results.push(await runMobile(engine, type));
    }
  } finally {
    await new Promise(resolve => server.close(resolve));
  }
  const summary = { version: VERSION, generatedAt: new Date().toISOString(), playwright: require('playwright/package.json').version, results };
  fs.writeFileSync(path.join(OUT, 'receipt.json'), JSON.stringify(summary, null, 2));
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

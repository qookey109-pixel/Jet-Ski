'use strict';

// Exercise the shipped controls in Chromium. No game state or input injection via JS.
const assert = require('node:assert/strict');
const { once } = require('node:events');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { startStaticServer } = require('./static-server');

async function check() {
  const out = path.resolve(__dirname, '../artifacts/hands-on-acceptance-qa');
  fs.mkdirSync(out, { recursive: true });
  const server = startStaticServer(path.resolve(__dirname, '../dist'), 0);
  const record = { steps: [], errors: [] };
  let browser, page;
  try {
    await once(server, 'listening');
    const base = 'http://127.0.0.1:' + server.address().port;
    browser = await chromium.launch({
      executablePath: process.env.QA_CHROMIUM || undefined,
      args: ['--enable-unsafe-swiftshader']
    });
    record.chromium = browser.version();
    page = await browser.newPage({
      viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true
    });
    page.on('pageerror', e => record.errors.push(e.message));
    await page.route('**/*', route => route.request().url().startsWith(base + '/')
      ? route.continue() : route.abort());
    await page.addInitScript(() => {
      localStorage.setItem('swimRing.onboarding.v01112', JSON.stringify({ version: 1, seen: true, opens: 0 }));
      localStorage.setItem('swimRing.graphics.v0114', JSON.stringify({ mode: 'low', resolutionScale: 0.7 }));
      window.touchEvents = [];
      for (const type of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'lostpointercapture']) {
        document.addEventListener(type, e => {
          if (e.pointerType === 'touch') window.touchEvents.push([type, e.target.id, e.pointerId, e.isTrusted]);
        }, true);
      }
    });
    await page.goto(base + '/', { waitUntil: 'domcontentloaded' });
    await page.locator('[data-jr-screen="menu"] [data-jr-action="start"]').first().tap();
    // Start Race opens the rider and craft choice first.
    await page.locator('[data-roster-screen] [data-roster-action="race"]').tap();
    await page.waitForFunction(() => window.JETSKI_RACE_MANAGER.state.phase === 'racing');
    const pause = page.locator('[data-jr-action="pause"]');
    const resume = page.locator('[data-jr-screen="pause"] [data-jr-action="resume"]').first();
    await pause.waitFor({state:'visible', timeout:5000});
    const box = await pause.boundingBox({timeout: 4000});
    assert.ok(box && box.width >= 44 && box.height >= 44 && box.x >= 0 && box.x + box.width <= 844);
    record.pauseBox = box;
    const clock = () => page.evaluate(() => window.JETSKI_RACE_MANAGER.state.elapsedMs);
    async function checkPause(via) {
      await resume.waitFor({state:'visible', timeout:5000});
      await sample(via, 'paused', [], 0);
      assert.equal(await pause.isVisible(), false);
      const start = await clock();
      await page.waitForTimeout(420);
      const frozen = await clock();
      assert.equal(frozen, start, 'clock must stop while paused');
      return {via, start, frozen};
    }
    async function checkResume(timing) {
      await pause.waitFor({state:'visible', timeout:5000});
      await page.waitForFunction(t => window.JETSKI_RACE_MANAGER.state.elapsedMs > t, timing.frozen);
      timing.resumed = await clock();
      record.timings.push(timing);
      await sample('resume after ' + timing.via, 'racing', [], 0);
    }
    record.timings = [];
    await page.waitForFunction(() => window.JETSKI_RACE_MANAGER.state.elapsedMs > 0);
    await pause.tap();
    const single = await checkPause('touch pause');
    await page.screenshot({ path: path.join(out, 'race-paused.png') });
    await resume.tap();
    await checkResume(single);
    const cdp = await page.context().newCDPSession(page);
    const touch = (type, ...touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
    const point = async (name, id) => {
      await page.locator('#' + name).waitFor({ state: 'visible', timeout: 10000 });
      const b = await page.locator('#' + name).boundingBox();
      assert.ok(b && b.width > 24);
      return { id, x: b.x + b.width / 2 + 11, y: b.y + b.height / 2 };
    };
    async function sample(step, phase, held, direction) {
      const state = await page.evaluate(() => ({
        phase: window.JETSKI_RACE_MANAGER.state.phase,
        held: Object.keys(input).filter(k => input[k]).sort(),
        active: [...document.querySelectorAll('.mobile-controls button.active')].map(el => el.id).sort(),
        raw: Number(input.left) - Number(input.right), steering: steeringValue
      }));
      record.steps.push({ step, ...state });
      assert.equal(state.phase, phase, step);
      assert.deepEqual(state.held, held, step);
      assert.deepEqual(state.active, held, step);
      assert.equal(state.raw, direction, step);
      if (phase === 'paused') assert.equal(state.steering, 0, step);
    }
    const left = await point('left', 1), gas = await point('gas', 2);
    await touch('touchStart', left);
    await touch('touchMove', { ...left, x: left.x - 17 });
    await page.waitForFunction(() => steeringValue > 0.01);
    await sample('offset and drag', 'racing', ['left'], 1);
    await page.screenshot({ path: path.join(out, 'turn-held.png') });
    await page.keyboard.press('Escape');
    await sample('pause before lifting', 'paused', [], 0);
    await touch('touchCancel');
    await page.locator('[data-jr-screen="pause"] [data-jr-action="resume"]').first().tap();
    await sample('resume after cancel', 'racing', [], 0);
    await page.waitForFunction(() => Math.abs(steeringValue) < 0.01);
    await touch('touchStart', gas);
    const pausePoint = {id:5, x:box.x + box.width / 2, y:box.y + box.height / 2};
    await touch('touchStart', gas, pausePoint);
    const multi = await checkPause('pause with throttle held');
    await touch('touchEnd');
    await resume.tap();
    await checkResume(multi);
    await touch('touchStart', gas);
    const right = await point('right', 3);
    await touch('touchStart', gas, right);
    await sample('steer with throttle', 'racing', ['gas', 'right'], -1);
    await touch('touchEnd', right);
    await sample('lift steering only', 'racing', ['gas'], 0);
    await touch('touchEnd');
    await sample('lift remaining finger', 'racing', [], 0);
    await touch('touchStart', left);
    await touch('touchCancel');
    await page.waitForFunction(() => Math.abs(steeringValue) < 0.01);
    await sample('cancel while racing', 'racing', [], 0);
    const secondLeft = { ...left, id: 4, x: left.x - 20 };
    await touch('touchStart', left);
    await touch('touchStart', left, secondLeft);
    await touch('touchEnd', left);
    await sample('second contact still owns left', 'racing', ['left'], 1);
    await page.keyboard.down('ArrowLeft');
    await touch('touchEnd');
    assert.ok(await page.evaluate(() => input.left && !document.querySelector('#left').classList.contains('active')));
    await page.keyboard.up('ArrowLeft');
    await page.waitForFunction(() => Math.abs(steeringValue) < 0.01);
    await sample('keyboard and touch both released', 'racing', [], 0);
    await page.screenshot({ path: path.join(out, 'turn-neutral.png') });
    await page.keyboard.press('Escape');
    const keys = await checkPause('keyboard pause');
    await page.keyboard.press('Escape');
    await checkResume(keys);
    await touch('touchStart', gas);
    await touch('touchStart', gas, pausePoint);
    const stillHeld = await checkPause('pause with finger remaining');
    await touch('touchEnd', pausePoint);
    const resumeBox = await resume.boundingBox();
    const resumePoint = {id:6, x:resumeBox.x + resumeBox.width / 2, y:resumeBox.y + resumeBox.height / 2};
    await touch('touchStart', gas, resumePoint);
    await checkResume(stillHeld);
    await touch('touchEnd');
    await sample('lift old contacts', 'racing', [], 0);
    await touch('touchStart', gas);
    await sample('fresh throttle', 'racing', ['gas'], 0);
    await touch('touchEnd');
    const previousRace = await page.evaluate(() => window.JETSKI_RACE_MANAGER.state.raceStartMs);
    await pause.tap();
    await page.locator('[data-jr-screen="pause"] [data-jr-action="restart"]').first().tap();
    await page.waitForFunction(() => window.JETSKI_RACE_MANAGER.state.phase === 'countdown');
    assert.equal(await pause.isVisible(), false);
    assert.equal(await clock(), 0);
    await page.waitForFunction(() => window.JETSKI_RACE_MANAGER.state.phase === 'racing');
    await pause.waitFor({state:'visible'});
    const nextRace = await page.evaluate(() => window.JETSKI_RACE_MANAGER.state.raceStartMs);
    assert.ok(nextRace > previousRace);
    await sample('new race after restart', 'racing', [], 0);
    const events = await page.evaluate(() => window.touchEvents);
    for (const name of ['pointerdown', 'pointermove', 'pointercancel', 'pointerup']) {
      assert.ok(events.some(([type, target, , trusted]) =>
        type === name && ['left','right'].includes(target) && trusted), name);
    }
    assert.deepEqual(record.errors, []);
    console.log('Touch recovery passed', JSON.stringify(record.steps));
  } finally {
    if (page) record.events = await page.evaluate(() => window.touchEvents).catch(() => null);
    fs.writeFileSync(path.join(out, 'touch-recovery.json'), JSON.stringify(record, null, 2));
    if (browser) await browser.close();
    server.close();
  }
}

check().catch(err => { console.error(err); process.exitCode = 1; });

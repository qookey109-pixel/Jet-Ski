'use strict';

// Plays a race in a real browser and measures what comes out of the speakers' end of the sound graph.
// Run after `npm run build`. Chromium must play everything; WebKit on Linux may lack an MP3 decoder,
// so there the synthesised fallback also counts, and the receipt says which one ran.
const fs = require('fs');
const http = require('http');
const path = require('path');
const assert = require('assert');
const { MIME, safePath } = require('./static-server.js');

const DIST = path.resolve(__dirname, '..', 'dist');
const OUT = path.resolve(__dirname, '..', 'artifacts', 'audio-qa');
const playwright = (() => {
  for (const name of ['playwright', 'playwright-core']) { try { return require(name); } catch (_) {} }
  throw new Error('Install playwright first.');
})();

function serve(blockAudio, gridDelay = 3300) {
  const server = http.createServer((req, res) => {
    const file = safePath(DIST, req.url);
    if (!file || !fs.existsSync(file) || !fs.statSync(file).isFile() || (blockAudio && file.endsWith('.mp3'))) { res.writeHead(404); res.end(); return; }
    const send = () => {
      if (res.destroyed) return;
      res.writeHead(200, { 'content-type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream' });
      fs.createReadStream(file).pipe(res);
    };
    // The countdown must still play if this file takes longer than the countdown itself.
    if (file.endsWith('grid.mp3')) setTimeout(send, gridDelay);
    else send();
  });
  return new Promise(resolve => server.listen(0, '127.0.0.1', () => resolve({ server, url: `http://127.0.0.1:${server.address().port}/` })));
}

async function open(browser, url, receipt, saveData = false) {
  const context = await browser.newContext({ viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true, locale: 'zh-TW' });
  if (saveData) await context.addInitScript(() => {
    Object.defineProperty(navigator, 'connection', { configurable: true, value: { saveData: true } });
  });
  const page = await context.newPage();
  page.on('pageerror', error => receipt.errors.push(String(error)));
  const requests = [];
  receipt.tracks = [];
  page.on('request', request => { if (request.url().endsWith('.mp3') || request.url().includes('.mp3?')) requests.push(Date.now()); });
  page.on('response', response => {
    const match = response.url().match(/\/audio\/tour\/(\w+)\.mp3/);
    if (match && response.ok()) receipt.tracks.push(match[1]);
  });
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.JETSKI_AUDIO && document.querySelector('[data-jr-screen="menu"].show'), null, { timeout: 60000 });
  receipt.audioRequestsBeforeMenu = requests.length;
  await page.touchscreen.tap(4, 4);
  await page.waitForFunction(() => /ready|fallback/.test(window.JETSKI_AUDIO.state.assets), null, { timeout: 45000 });
  await page.evaluate(() => {
    const audio = window.JETSKI_AUDIO.ensureAudio();
    const meter = audio.context.createAnalyser();
    meter.fftSize = 32768;
    audio.output.connect(meter);
    window.__level = () => {
      const data = new Float32Array(meter.fftSize);
      meter.getFloatTimeDomainData(data);
      let sum = 0, peak = 0;
      for (const v of data) { sum += v * v; peak = Math.max(peak, Math.abs(v)); }
      return { rms: 10 * Math.log10(sum / data.length + 1e-12), peak };
    };
    window.__slide = (index, value) => {
      const slider = document.querySelectorAll('[data-audio-controls] input')[index];
      slider.value = String(value);
      slider.dispatchEvent(new Event('input', { bubbles: true }));
    };
  });
  return page;
}

const snapshot = page => page.evaluate(() => Object.assign({
  phase: window.JETSKI_RACE_MANAGER.state.phase,
  context: window.JETSKI_AUDIO.ensureAudio().context.state
}, JSON.parse(JSON.stringify(window.JETSKI_AUDIO.state)), window.__level()));
const phase = (page, name, timeout) => page.waitForFunction(value => window.JETSKI_RACE_MANAGER.state.phase === value, name, { timeout: timeout || 30000 });
const song = (page, name) => page.waitForFunction(value => window.JETSKI_AUDIO.state.song === value, name, { timeout: 15000 });

async function fullRace(browser, url, receipt) {
  const page = await open(browser, url, receipt);
  const step = async name => { const s = await snapshot(page); receipt.steps.push(Object.assign({ name }, s)); return s; };
  let now = await step('unlocked');
  assert.equal(receipt.audioRequestsBeforeMenu, 0, 'music was requested before the menu was up');
  if (now.assets === 'fallback') { receipt.mode = 'fallback'; await page.context().close(); return; }
  receipt.mode = 'recorded';
  if (now.context !== 'running') { receipt.mode = 'recorded, no audio device'; await page.context().close(); return; }

  await song(page, 'menu');
  assert.deepStrictEqual(receipt.tracks, ['menu'], 'only load menu music on entry');
  const finalTheme = await page.evaluate(() => {
    const score = window.JETSKI_SCORE;
    return score.SONGS[score.songFor('racing', 'pacific-crown-final')].title;
  });
  assert.equal(finalTheme, 'Beyond the Breakers', 'loaded an outdated score');
  await page.waitForFunction(() => performance.getEntriesByType('resource').some(r => r.name.includes('/tour/grid.mp3')), null, { timeout: 12000 });
  await page.waitForTimeout(500);
  assert.deepStrictEqual(receipt.tracks, ['menu', 'grid'], 'warm just the short countdown during the menu');
  now = await step('menu');
  assert.equal(now.song, 'menu', 'prefetch must not interrupt the menu');
  assert(now.rms > -45, `menu is silent (${now.rms})`);

  const tutorial = page.locator('[data-onboarding-close]');
  if (await tutorial.isVisible()) await tutorial.click();
  await page.locator('[data-jr-screen="menu"] [data-quality-open]').click();
  const visible = await page.evaluate(() => Array.from(document.querySelectorAll('[data-audio-controls] input'), slider => {
    const box = slider.getBoundingClientRect();
    return document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2) === slider && box.width >= 90 && box.height >= 28 && box.left >= 0 && box.top >= 0 && box.right <= innerWidth && box.bottom <= innerHeight;
  }));
  await page.screenshot({ path: path.join(OUT, receipt.engine + '-sound.png') });
  assert.equal(visible.length, 2);
  assert.deepStrictEqual(await page.locator('[data-audio-controls] label > span > span:first-child').allTextContents(), ['音效', '背景音樂']);
  assert(visible.every(Boolean), 'audio controls must fit the landscape viewport');
  await page.locator('[data-quality-close]').click();

  await page.evaluate(() => window.__slide(1, 0));
  await song(page, '');
  // Meter the weather bus separately while the effects slider controls all non-musical audio.
  await page.evaluate(() => {
    window.__slide(0, 1);
    const graph = window.JETSKI_AUDIO.ensureAudio();
    const meter = graph.context.createAnalyser();
    meter.fftSize = 8192;
    graph.weatherBus.connect(meter);
    window.__weatherLevel = () => {
      const x = new Float32Array(meter.fftSize);
      meter.getFloatTimeDomainData(x);
      return 10 * Math.log10(x.reduce((sum, v) => sum + v * v, 0) / x.length + 1e-12);
    };
    window.JETSKI_CONDITIONS.set({ weather: 'thunder' });
  });
  await page.waitForFunction(() => window.JETSKI_WEATHER_AUDIO.state.rain > 0);
  await page.waitForTimeout(1600);
  assert(await page.evaluate(() => window.JETSKI_WEATHER_AUDIO.state.recorded));
  assert(await page.evaluate(() => window.__weatherLevel() > -60));
  assert((await step('effects only')).rms > -60);
  await page.evaluate(() => {
    window.dispatchEvent(new CustomEvent('jetski:lightning', { detail: { distanceM: 400, thunderDelayS: 0.5 } }));
    window.__slide(0, 0);
  });
  await page.waitForTimeout(1600);
  assert((await step('muted storm')).rms < -65);
  await page.evaluate(() => {
    window.JETSKI_CONDITIONS.set({ weather: 'clear' });
    window.__slide(1, 0.5);
  });
  await song(page, 'menu');
  await page.waitForTimeout(1600);
  assert((await step('music only')).rms > -45);
  await page.evaluate(() => window.__slide(0, 0.85));

  await page.evaluate(() => window.JETSKI_RACE_MANAGER.startRace('open-sea-circuit'));
  await song(page, 'grid');
  assert(['preparing', 'countdown'].includes(await page.evaluate(() => window.JETSKI_RACE_MANAGER.state.phase)));
  assert.equal(receipt.tracks.filter(id => id === 'grid').length, 1, 'reuse countdown after mute and resume');
  await phase(page, 'racing');
  await song(page, 'surf');
  await page.keyboard.down('ArrowUp');
  await page.waitForTimeout(3500);
  now = await step('racing');
  assert(now.rms > -40 && now.peak < 0.99, `race level out of range (${now.rms}, ${now.peak})`);
  // A slow machine can skip a countdown number between two frames, never the start itself.
  assert.deepStrictEqual([...new Set(receipt.tracks)], ['menu', 'grid', 'surf']);
  assert.equal(now.musicError, '');
  // WebKit's AudioParam.value can differ from a scheduled gain. Meter the
  // actual output while moving, including the engine and water channels.
  await page.evaluate(() => { window.__slide(0, 0); window.__slide(1, 0); });
  await song(page, '');
  await page.waitForTimeout(1700);
  const muted = await step('race muted');
  assert(muted.rms < -65, `race audio leaked at zero (${muted.rms} dB)`);
  await page.evaluate(() => { window.__slide(0, 0.85); window.__slide(1, 0.5); });
  await song(page, 'surf');
  assert.equal(now.cues.go, 1, `start cue missing: ${JSON.stringify(now.cues)}`);

  // Another app comes to the front: silence, and the same song afterwards.
  await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, value: true }); document.dispatchEvent(new Event('visibilitychange')); });
  await page.waitForFunction(() => window.JETSKI_AUDIO.state.song && window.JETSKI_RACE_MANAGER.state.phase === 'paused', null, { timeout: 5000 });
  await page.waitForTimeout(400);
  const hiddenState = await page.evaluate(() => { const c = window.JETSKI_AUDIO.ensureAudio().context; return c.state; });
  assert.equal(hiddenState, 'suspended', 'sound kept running in the background');
  await page.evaluate(() => { delete document.hidden; document.dispatchEvent(new Event('visibilitychange')); });
  await page.waitForFunction(() => window.JETSKI_AUDIO.ensureAudio().context.state === 'running', null, { timeout: 5000 });
  await page.evaluate(() => window.JETSKI_RACE_MANAGER.resumeRace());
  await phase(page, 'racing');
  now = await step('back from another app');
  assert.equal(now.song, 'surf');

  // Ride through every gate: a few frames in front of it, then behind it.
  const frames = () => page.evaluate(() => new Promise(resolve => { let left = 3; const next = () => (left-- ? requestAnimationFrame(next) : resolve()); next(); }));
  const place = metres => page.evaluate(forward => {
    const manager = window.JETSKI_RACE_MANAGER;
    if (manager.state.phase !== 'racing') return '';
    const index = manager.state.nextCheckpointIndex, gate = manager.course.checkpoints[index];
    const heading = window.JETSKI_RACE_COURSE.gateYaw(manager.course, index);
    window.__pose = { x: gate.x + Math.sin(heading) * forward, z: gate.z + Math.cos(heading) * forward, yaw: heading };
    (0, eval)('ski.position.x = __pose.x; ski.position.z = __pose.z; yaw = __pose.yaw;');
    return manager.state.lap + ':' + index;
  }, metres);
  const passed = before => page.waitForFunction(value => {
    const race = window.JETSKI_RACE_MANAGER.state;
    return race.phase !== 'racing' || race.lap + ':' + race.nextCheckpointIndex !== value;
  }, before, { timeout: 8000 });
  for (let i = 0; i < 60; i++) {
    const before = await place(-10);
    if (!before) break;
    await frames();
    if (await place(6) === '') break;
    await passed(before);
    await frames();
  }
  await page.keyboard.up('ArrowUp');
  await phase(page, 'finished', 5000);
  await page.waitForFunction(() => /win|done/.test(window.JETSKI_AUDIO.state.song), null, { timeout: 5000 });
  await page.waitForTimeout(1500);
  now = await step('finished');
  assert.equal(now.lastCue, 'finish');
  await song(page, 'menu');
  await step('after the finish');
  await page.evaluate(() => { window.__slide(0, 0.37); window.__slide(1, 0); });
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.JETSKI_AUDIO);
  const saved = await page.evaluate(() => window.JETSKI_AUDIO.preferences);
  assert.equal(saved.effects, 0.37);
  assert.equal(saved.music, 0);
  assert(Math.abs(saved.ambience - 0.37 * 0.65 / 0.85) < 1e-6);
  assert.deepStrictEqual(await page.locator('[data-audio-controls] input').evaluateAll(inputs => inputs.map(x => +x.value)), [0.37, 0]);
  await page.context().close();
}

// Cold start on data saver: the intentionally late countdown may be skipped,
// but the race music must be requested before GO and must never revert to grid.
async function coldRace(browser, url, receipt) {
  const page = await open(browser, url, receipt, true);
  if (await page.evaluate(() => window.JETSKI_AUDIO.state.assets !== 'ready' ||
      window.JETSKI_AUDIO.ensureAudio().context.state !== 'running')) {
    receipt.mode = 'fallback or no audio device';
    await page.context().close();
    return;
  }
  receipt.mode = 'recorded';
  await song(page, 'menu');
  await page.waitForTimeout(1000);
  assert.deepStrictEqual(receipt.tracks, ['menu'], 'data saver must not warm the grid');
  const raceRequest = page.waitForRequest(req => req.url().includes('/tour/surf.mp3'));
  await page.evaluate(() => window.JETSKI_RACE_MANAGER.startRace('open-sea-circuit'));
  await raceRequest;
  assert(['preparing', 'countdown'].includes(await page.evaluate(() => window.JETSKI_RACE_MANAGER.state.phase)),
    'race music must fetch independently of grid decoding');
  await phase(page, 'racing');
  await song(page, 'surf');
  await page.waitForTimeout(7500);
  const s = await snapshot(page);
  receipt.steps.push(Object.assign({ name: 'late grid during race' }, s));
  assert.equal(s.song, 'surf', 'late grid must never interrupt the race');
  assert(s.rms > -45 && s.peak < 0.99);
  assert.equal(s.cues.go, 1);
  await page.context().close();
}

async function main() {
  fs.mkdirSync(OUT, { recursive: true });
  const receipts = [];
  let failed = false;
  const engines = (process.env.AUDIO_QA_ENGINES || 'chromium,webkit').split(',');
  // One browser at a time: they render in software here, and sharing the processor starves the race.
  for (const engine of engines) {
    const browser = await playwright[engine].launch({
      executablePath: engine === 'chromium' && process.env.CHROMIUM_PATH || undefined,
      args: engine === 'chromium' ? ['--no-sandbox', '--enable-unsafe-swiftshader'] : []
    });
    for (const blocked of engine === 'chromium' ? [false, true] : [false]) {
      const receipt = { engine, blocked, steps: [], errors: [] };
      receipts.push(receipt);
      const { server, url } = await serve(blocked);
      try {
        if (blocked) {
          const page = await open(browser, url, receipt);
          receipt.mode = await page.evaluate(() => window.JETSKI_AUDIO.state.assets);
          assert.equal(receipt.mode, 'fallback', 'missing audio files must fall back to synthesised sound');
          await page.waitForTimeout(1200);
          const level = await page.evaluate(() => window.__level());
          receipt.steps.push(Object.assign({ name: 'fallback menu' }, level));
          assert(level.rms > -70, 'the fallback is silent');
          await page.context().close();
        } else await fullRace(browser, url, receipt);
        assert.deepEqual(receipt.errors, []);
        if (engine === 'chromium' && !blocked) assert.equal(receipt.mode, 'recorded', 'Chromium must play the recorded sound');
        receipt.passed = true;
      } catch (error) {
        failed = true;
        receipt.passed = false;
        receipt.failure = String(error && error.stack || error);
      }
      server.close();
    }
    const cold = { engine, scenario: 'cold-data-saver', steps: [], errors: [] };
    receipts.push(cold);
    const { server, url } = await serve(false, 7000);
    try {
      await coldRace(browser, url, cold);
      assert.deepEqual(cold.errors, []);
      if (engine === 'chromium') assert.equal(cold.mode, 'recorded');
      cold.passed = true;
    } catch (error) {
      failed = true;
      cold.passed = false;
      cold.failure = String(error && error.stack || error);
    }
    server.close();
    await browser.close();
  }
  fs.writeFileSync(path.join(OUT, 'receipt.json'), JSON.stringify(receipts, null, 2) + '\n');
  for (const r of receipts) console.log(`${r.passed ? 'PASS' : 'FAIL'} ${r.engine}${r.blocked ? ' without audio files' : r.scenario ? ' ' + r.scenario : ''}: ${r.mode || ''} ${r.steps.map(s => `${s.name} ${s.rms.toFixed(0)} dB`).join(', ')}${r.failure ? '\n' + r.failure : ''}`);
  process.exit(failed ? 1 : 0);
}

main().catch(error => { console.error(error && error.stack || error); process.exit(1); });

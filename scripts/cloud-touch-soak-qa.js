'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { startStaticServer } = require('./static-server');

const root = path.resolve(__dirname, '..');
const version = 'V' + require('../package.json').version;
const seconds = Number(process.env.JETSKI_CLOUD_SOAK_SECONDS || 180);
if (!Number.isInteger(seconds) || seconds < 10 || seconds > 180) throw new Error('Cloud soak duration must be 10–180 seconds');
const evidence = path.join(root, 'artifacts', 'cloud-touch-soak');
const port = 4196;
const viewport = { width: 844, height: 390 };

async function main() {
  fs.mkdirSync(evidence, { recursive: true });
  const server = startStaticServer(path.join(root, 'dist'), port);
  let browser, page;
  const receipt = { suite: 'cloud-touch-soak', version, profile: 'Linux Chromium · emulated landscape touch · software rendering',
    physicalDevice: false, nativeSafari: false, realCoastVerified: false, viewport, targetSeconds: seconds,
    startedAt: new Date().toISOString(), status: 'FAIL', pageErrors: [] };
  try {
    browser = await chromium.launch({
      headless: true,
      executablePath: process.env.JETSKI_CHROMIUM_PATH || undefined,
      args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
    });
    const context = await browser.newContext({ viewport, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });
    await context.addInitScript(() => {
      try { localStorage.setItem('swimRing.onboarding.v01112', JSON.stringify({ version: 1, seen: true, opens: 0 })); } catch (_) {}
    });
    page = await context.newPage();
    page.on('pageerror', error => receipt.pageErrors.push(String(error)));
    await page.goto('http://127.0.0.1:' + port, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(v => window.JETSKI_RELEASE?.version === v && typeof renderer !== 'undefined' && renderer?.getContext(), version, { timeout: 30000 });
    await page.locator('[data-jr-screen="menu"] [data-jr-action="start"]').first().tap({ timeout: 10000 });
    await page.waitForFunction(() => window.JETSKI_RACE_MANAGER?.state.phase === 'racing', null, { timeout: 25000 });
    const cdp = await context.newCDPSession(page);
    const point = async (id, name) => {
      const b = await page.locator('#' + name).boundingBox();
      assert(b && b.width >= 44 && b.height >= 44, name + ' touch target too small');
      assert(b.x >= 0 && b.y >= 0 && b.x + b.width <= viewport.width && b.y + b.height <= viewport.height, name + ' outside viewport');
      return { x: b.x + b.width / 2, y: b.y + b.height / 2, id };
    };
    const gas = await point(1, 'gas');
    const turn = await point(2, 'left');
    const send = (type, touchPoints = []) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
    await send('touchStart', [gas]);
    await page.waitForFunction(() => input.gas && speed > 1, null, { timeout: 18000 });
    const yawBefore = await page.evaluate(() => yaw);
    await send('touchStart', [gas, turn]);
    await page.waitForFunction(y => input.gas && input.left &&
      Math.abs(Math.atan2(Math.sin(yaw - y), Math.cos(yaw - y))) >= 0.035, yawBefore, { timeout: 16000 });
    await send('touchCancel');
    await page.waitForFunction(() => !input.gas && !input.left, null, { timeout: 5000 });
    receipt.touch = { acceleration: true, simultaneousSteering: true, releasesOnCancel: true };
    receipt.soak = await page.evaluate(duration => new Promise(resolve => {
      const canvas = renderer.domElement;
      const deltas = [];
      let lost = 0;
      const onLost = () => { lost++; };
      canvas.addEventListener('webglcontextlost', onLost);
      const start = performance.now();
      let previous = start;
      const initial = { frame: renderer.info.render.frame, geometry: renderer.info.memory.geometries, textures: renderer.info.memory.textures };
      const tick = t => {
        deltas.push(Math.max(0, t - previous));
        previous = t;
        if (t - start < duration * 1000) return requestAnimationFrame(tick);
        canvas.removeEventListener('webglcontextlost', onLost);
        const sorted = deltas.slice().sort((a,b) => a-b);
        resolve({ elapsedMs: t - start, frames: sorted.length, renderFrames: renderer.info.render.frame - initial.frame,
          averageFps: sorted.length * 1000 / (t - start), p95FrameMs: sorted[Math.ceil(sorted.length * 0.95) - 1],
          longFramesOver50ms: sorted.filter(n => n > 50).length, contextLossEvents: lost,
          contextLost: renderer.getContext().isContextLost(), geometryDelta: renderer.info.memory.geometries - initial.geometry,
          textureDelta: renderer.info.memory.textures - initial.textures });
      };
      requestAnimationFrame(tick);
    }), seconds);
    assert(receipt.soak.renderFrames >= 10, 'renderer did not keep advancing');
    assert.equal(receipt.soak.contextLossEvents, 0);
    assert.equal(receipt.soak.contextLost, false);
    assert.deepEqual(receipt.pageErrors, []);
    receipt.status = 'PASS';
  } catch (error) {
    receipt.failure = String(error.stack || error);
    if (page) await page.screenshot({ path: path.join(evidence, 'failure.png'), timeout: 5000 }).catch(() => {});
    process.exitCode = 1;
  } finally {
    fs.writeFileSync(path.join(evidence, 'receipt.json'), JSON.stringify(receipt,null,2) + '\n');
    console.log(JSON.stringify(receipt,null,2));
    if (browser) await browser.close();
    await new Promise(resolve => server.close(resolve));
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });

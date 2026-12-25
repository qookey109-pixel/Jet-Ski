const assert = require('assert');
const fs = require('fs');
const path = require('path');
const Ui = require('../src/ui/ui-polish-core.js');
const Onboarding = require('../src/ui/onboarding-core.js');
const Zh = require('../src/ui/zh-hant-runtime.js');
const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');

assert.equal(Ui.uiOnly, true);
assert.equal(Ui.physicsUntouched, true);

// The map keeps every gate inside the box. Heading +Z is up; +X is the rider's left.
const gates = [{ x: 0, z: 115 }, { x: 119, z: 34 }, { x: 29, z: -119 }, { x: -121, z: -31 }];
const view = Ui.fit(gates, 192, 26);
for (const g of gates) {
  const p = view.project(g.x, g.z);
  assert(p.x >= 25.9 && p.x <= 166.1 && p.y >= 25.9 && p.y <= 166.1, JSON.stringify(p));
}
assert(view.project(0, 100).y < view.project(0, 0).y);
assert(view.project(50, 0).x < view.project(0, 0).x);
assert.equal(Ui.fit([], 192, 26), null);
assert.equal(Ui.isClosed({ format: 'sprint' }), false);
assert.equal(Ui.isClosed({ format: 'loop' }), true);
assert.equal(Ui.isClosed({}), true);

const me = { x: 0, z: 0 };
assert.equal(Ui.gatePointer(me, 0, { x: 0, z: 50 }).side, null);
assert.equal(Ui.gatePointer(me, 0, { x: 50, z: 0 }).side, 'left');
assert.equal(Ui.gatePointer(me, 0, { x: -50, z: 0 }).side, 'right');
assert.equal(Ui.gatePointer(me, Math.PI, { x: 50, z: 0 }).side, 'right');
assert.equal(Math.round(Ui.gatePointer(me, 0, { x: -30, z: -40 }).distance), 50);
assert.equal(Ui.gatePointer(me, 0, null).side, null);

// Race banners and touch hints are translated, and the throttle is under "Drive".
for (const text of ['CHECKPOINT', 'FINAL LAP', 'GO!', 'FINISH!', ...Object.values(Onboarding.hintsForMode('touch'))]) {
  assert(!/[A-Za-z]/.test(Zh.translateText(text)), `${text} -> ${Zh.translateText(text)}`);
}
assert(/GAS/.test(Onboarding.hintsForMode('touch').steer));

const runtime = read('src/ui/ui-polish-runtime.js');
assert(!/ski\.(position|rotation)\.(x|y|z)\s*=[^=]/.test(runtime), 'UI must not move the craft');
assert(/WebGL/.test(read('src/main.js')) && /showBootError/.test(read('src/main.js')), 'a browser without WebGL must see a message');
assert(/visibilitychange[\s\S]{0,220}pauseRace\(\)/.test(runtime), 'leaving the page must pause the race');
const html = read('index.html');
assert(html.indexOf('./src/game/roster-runtime.js') < html.indexOf('./src/ui/ui-polish-runtime.js'));
console.log('V0.11.16 UI polish PASS');

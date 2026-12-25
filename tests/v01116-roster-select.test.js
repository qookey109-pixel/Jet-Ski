'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const Core = require('../src/game/roster-core.js');
const I18N = require('../src/ui/zh-hant-runtime.js');
const Save = require('../src/ui/save-recovery-core.js');

const root = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');

// Roster content: original riders, AI rival names stay reserved.
assert.strictEqual(Core.VERSION, 'V0.11.16-RCS');
assert.strictEqual(Core.RIDERS.length, 5);
assert.strictEqual(Core.CRAFTS.length, 4);
assert.strictEqual(new Set(Core.RIDERS.map(r => r.id)).size, Core.RIDERS.length);
assert.strictEqual(new Set(Core.CRAFTS.map(c => c.id)).size, Core.CRAFTS.length);
for (const rider of Core.RIDERS) {
  assert(!Core.RESERVED_AI_IDS.includes(rider.id), `rider ${rider.id} collides with an AI rival`);
  for (const key of ['suit', 'vest', 'vestPanel', 'helmet', 'skin']) {
    assert(Number.isInteger(rider[key]) && rider[key] >= 0 && rider[key] <= 0xffffff, `${rider.id}.${key}`);
  }
  assert(['none', 'fin', 'pods', 'stripe', 'scarf'].includes(rider.crest), rider.id);
  assert(Object.isFrozen(rider));
}
// Default rider keeps the shipped T7 palette from main.js.
const main = read('src/main.js');
const kai = Core.RIDERS[0];
assert.strictEqual(kai.id, 'kai');
assert(main.includes(`riderMat = new THREE.MeshStandardMaterial({ color: 0x${kai.suit.toString(16)}`), 'KAI suit must match T7 default');
assert(main.includes(`riderVestMat = new THREE.MeshStandardMaterial({ color: 0x${kai.vest.toString(16)}`), 'KAI vest must match T7 default');
assert(main.includes(`riderHelmetMat = new THREE.MeshStandardMaterial({ color: 0x${kai.helmet.toString(16)}`), 'KAI helmet must match T7 default');
assert.strictEqual(kai.crest, 'none');

// Craft styles: default look unchanged, all others in the narrow visual scale band.
assert.deepStrictEqual({ ...Core.craftScale('wave-dart') }, { x: 1, y: 1, z: 1 });
assert.strictEqual(Core.CRAFTS[0].parts, 'none');
for (const craft of Core.CRAFTS) {
  const s = Core.craftScale(craft.id);
  for (const axis of ['x', 'y', 'z']) assert(s[axis] >= Core.SCALE_MIN && s[axis] <= Core.SCALE_MAX, `${craft.id}.${axis}`);
}

// Craft handling: Wave Dart is the accepted physics exactly, the rest are real trade-offs.
global.window = {};
require('../src/config.js');
const accepted = window.GAME_CONFIG.physics;
delete global.window;
const Calibration = require('../src/v0101-calibration-contract.js');
const contract = Calibration.createCalibrationContract(Calibration.readRuntimeInputs({}));
const contractBefore = JSON.stringify(contract);
assert.deepStrictEqual(Core.craftPhysics(accepted, 'wave-dart'), { ...accepted });
assert.strictEqual(Core.craftContract(contract, 'wave-dart'), contract, 'default craft keeps the accepted contract object');
const tuned = Object.fromEntries(Core.CRAFTS.map(c => [c.id, {
  p: Core.craftPhysics(accepted, c.id), c: Core.craftContract(contract, c.id)
}]));
const best = pick => Object.keys(tuned).reduce((a, b) => (pick(tuned[b]) > pick(tuned[a]) ? b : a));
assert.strictEqual(best(t => t.p.maxSpeed), 'storm-fin');
assert.strictEqual(best(t => t.p.launchAcceleration), 'reef-cruiser');
assert.strictEqual(best(t => t.c.responseLimits.maxYawRate), 'lagoon-hopper');
for (const [id, t] of Object.entries(tuned)) {
  assert.deepStrictEqual(Object.keys(t.p).sort(), Object.keys(accepted).sort());
  for (const key of Object.keys(accepted)) assert(Number.isFinite(t.p[key]), `${id}.${key}`);
  // Mass, gravity, jumping and floating stay common to all four.
  for (const key of ['gravity', 'floatClearance', 'jumpImpulseMax', 'jumpSlopeBoost', 'rollMax']) assert.strictEqual(t.p[key], accepted[key]);
  assert.strictEqual(t.c.rigidBody, contract.rigidBody);
  const h = Core.HANDLING[id];
  assert(h.top >= 0.94 && h.top <= 1.06 && h.turn >= 0.9 && h.turn <= 1.2 && h.accel >= 0.85 && h.accel <= 1.3, `${id} strays too far from the accepted feel`);
  if (id !== 'wave-dart') {
    assert([h.top, h.accel, h.turn].some(v => v > 1) && [h.top, h.accel, h.turn].some(v => v < 1), `${id} must gain something and give something up`);
  }
  // The bars on the select screen must rank the crafts the way the numbers do.
  for (const other of Object.keys(tuned)) {
    for (const { key } of Core.STATS) {
      assert(h.stats[key] >= 1 && h.stats[key] <= 5);
      if (h.stats[key] > Core.HANDLING[other].stats[key]) assert(h[key] > Core.HANDLING[other][key], `${id}/${other} ${key} bar`);
    }
  }
}
assert.strictEqual(JSON.stringify(contract), contractBefore);
assert.strictEqual(Core.craftPhysics(accepted, 'bogus').maxSpeed, accepted.maxSpeed);

// Selection policy.
assert.deepStrictEqual({ ...Core.sanitizeSelection(null) }, { riderId: 'kai', craftId: 'wave-dart' });
assert.deepStrictEqual({ ...Core.sanitizeSelection('{"riderId":"riko","craftId":"storm-fin"}') }, { riderId: 'riko', craftId: 'storm-fin' });
assert.deepStrictEqual({ ...Core.sanitizeSelection('not json') }, { riderId: 'kai', craftId: 'wave-dart' });
assert.deepStrictEqual({ ...Core.sanitizeSelection({ riderId: 'coral', craftId: '__proto__' }) }, { riderId: 'kai', craftId: 'wave-dart' });
assert.deepStrictEqual({ ...Core.sanitizeSelection({ riderId: 'toString' }) }, { riderId: 'kai', craftId: 'wave-dart' });
assert.strictEqual(Core.serialize({ riderId: 'sol', craftId: 'lagoon-hopper' }), '{"riderId":"sol","craftId":"lagoon-hopper"}');
assert.deepStrictEqual({ ...Core.sanitizeSelection(Core.serialize({ riderId: 'nalu', craftId: 'reef-cruiser' })) }, { riderId: 'nalu', craftId: 'reef-cruiser' });
assert.strictEqual(Core.nextRider('kai'), 'nalu');
assert.strictEqual(Core.nextRider('kai', -1), 'sol');
assert.strictEqual(Core.nextRider('missing'), 'nalu');
assert.strictEqual(Core.nextCraft('lagoon-hopper'), 'wave-dart');
assert.strictEqual(Core.craftScale('bogus').x, 1);

// Authority flags.
assert.strictEqual(Core.ridersVisualOnly, true);
assert.strictEqual(Core.craftHandling, true);
assert.strictEqual(Core.defaultCraftHandlingUnchanged, true);
assert.strictEqual(Core.collisionAdded, false);

// Runtime source: loads the craft's numbers, but never writes live movement or AI state.
const runtime = read('src/game/roster-runtime.js');
for (const pattern of [/\bspeed\s*=/, /\byaw\s*=/, /ski\.position\s*\.\s*\w+\s*=/, /ski\.scale/, /ski\.rotation/, /physics\./, /\.agent\b/, /speedMps/, /fetch\(/, /GLTFLoader/]) {
  assert(!pattern.test(runtime), `roster runtime must not match ${pattern}`);
}
assert(runtime.includes('Object.assign(physics, Core.craftPhysics(root.GAME_CONFIG.physics, id))'), 'handling always starts from the accepted values');
assert(main.includes('const physics = Object.assign({}, GAME_CONFIG.physics);'), 'main.js drives from a working copy of the accepted values');
assert(runtime.includes("'V01116PlayerCraftT11'"), 'runtime scales only the craft visual group');
assert(!/TorusGeometry/.test(runtime), 'no torus on the player (legacy swim-ring QA guard)');
assert(runtime.includes('Manager.startRace()'), 'confirm must use the unchanged race start');

// Load order: after the T16 shell and race manager, before mobile UX compaction.
const index = read('index.html');
const at = ref => index.indexOf(ref);
assert(at('./src/game/race-manager.js') < at('./src/game/roster-core.js'));
assert(at('./src/rendering/vendor-pwc-runtime.js') < at('./src/game/roster-core.js'));
assert(at('./src/game/cosmetics-runtime.js') < at('./src/game/roster-runtime.js'));
assert(at('./src/game/roster-core.js') < at('./src/game/roster-runtime.js'));
assert(at('./src/game/roster-runtime.js') < at('./src/ui/mobile-ux-runtime.js'));

// Persistence is a preference (kept on progress reset) and backed up.
assert(Save.PREFERENCE_KEYS.includes('swimRing.roster.v01116'));
assert(!Save.PROGRESS_KEYS.includes('swimRing.roster.v01116'));

// Traditional Chinese copy for every player-facing string.
const strings = ['RIDER & CRAFT', 'Rider & Craft', 'CHOOSE YOUR RIDE', 'RIDER', 'CRAFT', 'TRACK', 'Back', 'Race'];
for (const rider of Core.RIDERS) strings.push(rider.name, rider.tagline);
for (const craft of Core.CRAFTS) strings.push(craft.name, craft.tagline);
for (const stat of Core.STATS) strings.push(stat.label);
for (const text of strings) {
  const out = I18N.translateText(text);
  assert(out !== text && !/[A-Za-z]/.test(out), `missing zh-Hant for "${text}" -> "${out}"`);
}

console.log('V0.11.16 Rider & Craft Select PASS');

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

// Craft styles: default unchanged, all others in the narrow visual scale band, no stats.
assert.deepStrictEqual({ ...Core.craftScale('wave-dart') }, { x: 1, y: 1, z: 1 });
assert.strictEqual(Core.CRAFTS[0].parts, 'none');
for (const craft of Core.CRAFTS) {
  const s = Core.craftScale(craft.id);
  for (const axis of ['x', 'y', 'z']) assert(s[axis] >= Core.SCALE_MIN && s[axis] <= Core.SCALE_MAX, `${craft.id}.${axis}`);
  for (const forbidden of ['speed', 'mass', 'thrust', 'drag', 'handling', 'accel', 'grip']) {
    assert(!Object.keys(craft).some(k => k.toLowerCase().includes(forbidden)), `${craft.id} must not carry ${forbidden}`);
  }
}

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
assert.strictEqual(Core.visualOnly, true);
assert.strictEqual(Core.physicsUntouched, true);
assert.strictEqual(Core.collisionAdded, false);

// Runtime source: never writes movement/physics/AI state.
const runtime = read('src/game/roster-runtime.js');
for (const pattern of [/\bspeed\s*=/, /\byaw\s*=/, /ski\.position\s*\.\s*\w+\s*=/, /ski\.scale/, /ski\.rotation/, /physics\./, /\.agent\b/, /speedMps/, /fetch\(/, /GLTFLoader/]) {
  assert(!pattern.test(runtime), `roster runtime must not match ${pattern}`);
}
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
for (const text of strings) {
  const out = I18N.translateText(text);
  assert(out !== text && !/[A-Za-z]/.test(out), `missing zh-Hant for "${text}" -> "${out}"`);
}

console.log('V0.11.16 Rider & Craft Select PASS');

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const Hero = require('../src/rendering/hero-models.js');
const Roster = require('../src/game/roster-core.js');
const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');

assert.equal(Hero.visualOnly, true);
assert.equal(Hero.physicsUntouched, true);
assert.equal(Hero.collisionAdded, false);

// Every selectable craft has its own hull and every rider has a race number.
assert.deepEqual(Object.keys(Hero.HULLS).sort(), Roster.CRAFTS.map(c => c.id).sort());
for (const rider of Roster.RIDERS) assert(Hero.NUMBERS[rider.id], `${rider.id} needs a race number`);
assert.deepEqual(Object.keys(Hero.RIVALS).sort(), [...Roster.RESERVED_AI_IDS].sort());
for (const rival of Object.values(Hero.RIVALS)) assert(Hero.HULLS[rival.craft]);

const lengths = new Set();
for (const [id, hull] of Object.entries(Hero.HULLS)) {
  const rings = Hero.sampleSections(hull.sections, 25);
  assert.equal(rings.length, 25);
  for (let i = 0; i < rings.length; i++) {
    const [z, keel, chineHalf, chineY, gunHalf, gunY, deckHalf, deckY] = rings[i];
    assert(rings[i].every(Number.isFinite), `${id} ring ${i}`);
    if (i) assert(z > rings[i - 1][0], `${id} sections must run stern to bow`);
    assert(keel <= chineY + 0.02 && chineY < gunY && deckHalf <= gunHalf + 0.02 && chineHalf >= 0, `${id} ring ${i} folds over`);
    assert(deckY > keel);
  }
  // The keel stays under the still-water line so the craft sits in the sea, not above it.
  assert(Math.min(...rings.map(r => r[1])) < -0.15, `${id} needs draft`);
  const length = rings[24][0] - rings[0][0];
  assert(length > 2.8 && length < 4.3, `${id} length ${length}`);
  lengths.add(length.toFixed(2));
}
assert.equal(lengths.size, 4, 'the four hulls must differ in length');
assert(Hero.PLAYER_WATERLINE < 0 && Hero.AI_WATERLINE < 0);

// No movement-parent writes, no downloads, loaded after the roster it reads.
const runtime = read('src/rendering/hero-models.js');
for (const pattern of [/ski\.position/, /ski\.rotation/, /fetch\(/, /GLTFLoader/, /https?:\/\//, /TorusGeometry/]) {
  assert(!pattern.test(runtime), `hero models must not match ${pattern}`);
}
const html = read('index.html');
assert(html.indexOf('./src/game/roster-runtime.js') < html.indexOf('./src/rendering/hero-models.js'));

// Regression: the sky dome is larger than camera.far, so it must be pinned to the far
// plane, and custom shaders must convert to the display colour space like every other mesh.
const sky = read('src/v092-xorxor-atmosphere.js');
const water = read('src/v091-virtocean-water.js');
assert(/gl_Position = \(projectionMatrix \* viewMatrix \* world\)\.xyww;/.test(sky), 'sky dome would be clipped by camera.far');
for (const [name, source] of [['sky', sky], ['water', water]]) {
  assert(source.includes('#include <tonemapping_fragment>') && source.includes('#include <encodings_fragment>'), `${name} shader must encode its output`);
}
console.log('V0.11.16 hero models + sky/water output PASS');

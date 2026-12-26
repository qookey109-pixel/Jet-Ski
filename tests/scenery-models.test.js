// Procedural scenery models: finite geometry, triangle budgets per track, lava that faces the
// race line all the way round, arches that stay open, and land that never folds over water.
const assert = require('assert');
const Models = require('../src/rendering/scenery-models.js');
const Themed = require('../src/rendering/themed-track-core.js');
const Progression = require('../src/game/progression-core.js');

assert.equal(Models.visualOnly, true);
assert.equal(Models.externalAssets, false);
assert.throws(() => Models.build('no-such-model'));

const length3 = (list, i) => Math.hypot(list[i], list[i + 1], list[i + 2]);
for (const name of Models.MODELS) for (const quality of [1, 0.7]) {
  const m = Models.build(name, { quality });
  const count = m.position.length / 3;
  assert(m.index.length && m.index.length % 3 === 0 && m.index.every(i => i >= 0 && i < count), name + ' index');
  assert(m.position.every(Number.isFinite) && m.color.every(v => Number.isFinite(v) && v >= 0), name + ' values');
  assert.equal(m.color.length, m.position.length);
  assert.equal(m.uv.length, count * 2);
  for (let i = 0; i < m.normal.length; i += 3) assert(Math.abs(length3(m.normal, i) - 1) < 1e-3 || length3(m.normal, i) === 0, name + ' normal');
  for (const part of [m.lava, m.mist]) assert(part.position.every(Number.isFinite) && part.index.every(i => i < part.position.length / 3), name);
}
assert.deepEqual(Models.build('volcano').position, Models.build('volcano').position, 'models are deterministic');

// Every prop names a model, and exactly the kinds that model has.
const cost = {};
for (const [id, theme] of Object.entries(Themed.THEMES)) {
  let desktop = 0, mobile = 0, draws = 0;
  for (const prop of theme.props) {
    const used = new Set(prop.parts.map(part => part.kind));
    draws += prop.parts.length;
    for (const [kind, triangles] of Object.entries(Models.stats(prop.parts[0].model))) {
      assert.equal(used.has(kind), triangles > 0, `${id}/${prop.id} ${kind}`);
    }
    for (const part of prop.parts) {
      const triangles = quality => Models.stats(part.model, { variant: part.variant, quality: quality * (prop.lod || 1) })[part.kind];
      desktop += triangles(1) * prop.desktop / prop.variants;
      mobile += triangles(0.7) * prop.mobile / prop.variants;
    }
  }
  cost[id] = { desktop: Math.round(desktop), mobile: Math.round(mobile), draws };
  assert(draws <= 14, `${id}: ${draws} draw calls`);
  assert(desktop <= 46000, `${id}: ${desktop} triangles on desktop`);
  assert(mobile <= 24000, `${id}: ${mobile} triangles on phones`);
}

// Lava reaches the sea on every side, so it can be seen from any part of the ring route.
const lava = Models.build('volcano').lava.position, sectors = new Set();
for (let i = 0; i < lava.length; i += 3) {
  if (Math.hypot(lava[i], lava[i + 2]) > Models.VOLCANO.r * 0.7) sectors.add(Math.floor((Math.atan2(lava[i], lava[i + 2]) + Math.PI) / (Math.PI / 3)) % 6);
}
assert.equal(sectors.size, 6, 'lava on all six sides of the volcano');

// Rock and race arches keep the opening that the lane needs, down to the water.
for (const theme of Object.values(Themed.THEMES)) for (const prop of theme.props.filter(p => p.placement === 'over')) for (const quality of [1, 0.7]) {
  const p = Models.build(prop.parts[0].model, { quality }).position;
  let half = Infinity, top = Infinity;
  for (let i = 0; i < p.length; i += 3) {
    if (p[i + 1] > 0 && p[i + 1] < 6) half = Math.min(half, Math.abs(p[i]));
    if (Math.abs(p[i]) < 3) top = Math.min(top, p[i + 1]);
  }
  assert(half >= prop.clearHalf - 1.5, `${prop.id} opening ${half.toFixed(1)} m`);
  assert(top >= 12, `${prop.id} height ${top.toFixed(1)} m`);
}

// Fixed scenery reaches below the troughs of the storm waves (about 12 m under the mean level).
for (const theme of Object.values(Themed.THEMES)) for (const prop of theme.props) {
  if (prop.float || prop.placement === 'shore') continue;
  const y = Models.build(prop.parts[0].model).position.filter((_, i) => i % 3 === 1);
  assert(Math.min(...y) - (prop.sink || 0) * 1 <= -12, `${prop.id} would float above a wave trough`);
}

// Land behind a narrow cape stops half way instead of folding over the far shore.
const cape = [[-300, 0], [-200, 0], [-100, 0], [-40, 0], [-40, -150], [40, -150], [40, 0], [100, 0], [200, 0], [300, 0]].map(([x, z]) => ({ x, z }));
const Coast = require('../src/real-world-coast.js');
const lines = [{ sourceId: 1, points: cape }];
if (!Coast.isWaterSide({ x: 0, z: -900 }, lines, 0)) cape.reverse();
const land = Models.coastLand(cape, point => { const at = Coast.nearestCoast(point, lines); return { distance: at.distance, land: at.signedDistance < 0 }; });
for (let i = 0; i < land.position.length; i += 3) {
  const at = { x: land.position[i], z: land.position[i + 2] };
  assert(Coast.nearestCoast(at, lines).signedDistance < 1, `land over water at ${at.x.toFixed(0)}, ${at.z.toFixed(0)}`);
}

// The island scripts are added by art-direction-runtime.js and can run before the rest of the page.
const page = require('fs').readFileSync(require('path').join(__dirname, '..', 'index.html'), 'utf8');
assert(page.indexOf('rendering/scenery-models.js') < page.indexOf('rendering/art-direction-runtime.js"'), 'models load before the island loader');

assert(Progression.EVENTS.length === 9);
console.log('Scenery models PASS', JSON.stringify(cost));

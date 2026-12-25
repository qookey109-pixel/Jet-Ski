const assert = require('node:assert/strict');
const Coast = require('../src/real-world-coast.js');
const Progression = require('../src/game/progression-core.js');
require('../assets/coast/waikiki-osm-v1.js');
const snapshot = globalThis.JETSKI_WAIKIKI_COAST_SNAPSHOT;
assert.equal(snapshot.license, 'ODbL-1.0');
assert.equal(snapshot.elements.length, 2);
const lines = Coast.validatedCoastlines(snapshot, { lat: 21.2767, lon: -157.8271 });
assert.equal(lines.length, 2);
const nearest = Coast.nearestCoast({x:0,z:0}, lines);
assert.ok(nearest && nearest.distance < 700);
const CoastRoute = require('../src/game/coast-route-core.js');
const event = Progression.getEvent('waikiki-offshore');
const fitted = CoastRoute.resolve(event.points, lines, { guardRangeM: 1400 });
assert.equal(fitted.shrink, 1, 'the full-length route fits the real coastline');
const course = Progression.buildCoastCourse(event, fitted, { x: 0, z: 0 });
assert.equal(course.checkpoints.length, event.points.length);
for (let i = 0; i < course.checkpoints.length - 1; i++) {
  const a = course.checkpoints[i], b = course.checkpoints[i + 1];
  for (let j = 0; j <= 25; j++) {
    const t = j / 25;
    const p = { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t };
    assert.ok(Coast.isWaterSide(p, lines, 0, 1400) && Coast.nearestCoast(p, lines).distance >= 45, 'route segment must stay in the water');
  }
}
console.log(`Bundled Waikiki coastline: 2 real ways; ${course.checkpoints.length} checkpoints and route samples in water.`);

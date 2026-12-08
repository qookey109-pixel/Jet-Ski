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
const event = Progression.getEvent('waikiki-offshore');
const start = {
 x:nearest.x+nearest.waterNormal.x*event.coastSpawnDistanceM,
 z:nearest.z+nearest.waterNormal.z*event.coastSpawnDistanceM
};
const w = Coast.nearestCoast(start,lines).waterNormal;
const course = Progression.buildCourse(event,start,Math.atan2(w.x,w.z));
assert.equal(course.checkpoints.length,7);
for(let i=0;i<course.checkpoints.length;i++){
 const a=course.checkpoints[i],b=course.checkpoints[(i+1)%course.checkpoints.length];
 for(let j=0;j<=25;j++){
  const t=j/25;
  assert.ok(Coast.isWaterSide({x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t}, lines, 0, 1400), 'route segment must stay in the water');
 }
}
console.log('Bundled Waikiki coastline: 2 real ways; 7 checkpoints and route samples in water.');

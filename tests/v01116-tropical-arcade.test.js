const assert = require('assert');
const Arcade = require('../src/rendering/tropical-arcade-core.js');

assert.equal(Arcade.VERSION, 'V0.11.16-T1');
assert.equal(Arcade.visualOnly, true);
assert.equal(Arcade.physicsUntouched, true);
assert.equal(Arcade.checkpointRulesUntouched, true);
assert.equal(Arcade.boostAuthorityUntouched, true);

assert.equal(Arcade.isDrivingPhase('racing'), true);
assert.equal(Arcade.isDrivingPhase('countdown'), true);
assert.equal(Arcade.isDrivingPhase('paused'), true);
assert.equal(Arcade.isDrivingPhase('free-ride'), true);
assert.equal(Arcade.isDrivingPhase('menu'), false);
assert.equal(Arcade.isDrivingPhase('finished'), false);

const slowCamera = Arcade.cameraOffsets(0);
const fastCamera = Arcade.cameraOffsets(1);
assert(slowCamera.distance > 2, 'camera should pull back');
assert(slowCamera.height > 0.5, 'camera should lift');
assert(fastCamera.distance > slowCamera.distance, 'speed should add modest pull-back');
assert(fastCamera.height > slowCamera.height, 'speed should add modest height');

const nearGate = Arcade.gateVisualScale(10, false);
const midGate = Arcade.gateVisualScale(36, false);
const farGate = Arcade.gateVisualScale(80, false);
const activeNearGate = Arcade.gateVisualScale(10, true);
assert(nearGate >= 0.55 && nearGate <= 0.7, 'near gate should shrink enough to preserve forward visibility');
assert(midGate > nearGate && midGate < farGate, 'gate scale should recover smoothly with distance');
assert(Math.abs(farGate - 1) < 0.001, 'far gate should return to authored visual scale');
assert(activeNearGate > nearGate && activeNearGate < 0.75, 'active emphasis must remain subtle near the camera');
assert(Arcade.DEFAULTS.buoySpacing >= 16, 'lane buoys should not crowd the forward view');
assert(Arcade.DEFAULTS.gateRadius >= 7 && Arcade.DEFAULTS.gateRadius <= 7.5, 'T5 gate should be wider without becoming oversized');
assert(Arcade.DEFAULTS.laneHalfWidth >= 11 && Arcade.DEFAULTS.laneHalfWidth <= 12, 'T5 lane corridor should be visibly wider');

const course = {
  checkpoints: [
    { x: 0, z: 0 },
    { x: 0, z: -60 },
    { x: 80, z: -60 },
    { x: 80, z: 0 }
  ]
};
const snapshot = JSON.stringify(course);
const markers = Arcade.sampleLaneMarkers(course, { maxBuoys: 40, buoySpacing: 12, laneHalfWidth: Arcade.DEFAULTS.laneHalfWidth });
assert(markers.length > 8, 'course should receive visible lane buoys');
assert(markers.length <= 40, 'buoy budget must be bounded');
assert.equal(JSON.stringify(course), snapshot, 'visual sampling must not mutate race course');
assert(markers.every(marker => Number.isFinite(marker.x) && Number.isFinite(marker.z) && Number.isFinite(marker.yaw)));
assert(markers.some(marker => marker.side === -1));
assert(markers.some(marker => marker.side === 1));

const firstPair = markers.filter(marker => marker.segment === 0).slice(0, 2);
assert.equal(firstPair.length, 2);
const separation = Math.hypot(firstPair[0].x - firstPair[1].x, firstPair[0].z - firstPair[1].z);
assert(Math.abs(separation - Arcade.DEFAULTS.laneHalfWidth * 2) < 0.001, 'lane pair must preserve widened configured width');

const pose = Arcade.gatePose(course, 0);
assert.equal(pose.x, 0);
assert.equal(pose.z, 0);
assert(Number.isFinite(pose.yaw));

const empty = Arcade.sampleLaneMarkers({ checkpoints: [] });
assert.deepEqual(empty, []);

const Progression = require('../src/game/progression-core.js');
const Race = require('../src/game/race-course.js');
const palettes = new Set();
for (const event of Progression.EVENTS) {
  const c = Progression.buildCourse(event, { x: 400, z: -600 }, 0.7);
  const before = JSON.stringify(c);
  const palette = Arcade.coursePalette(event.id);
  assert.equal(palette.id, event.id);
  palettes.add(palette.gateA);
  for (const maxBuoys of [15, 16, 40, 60]) {
    const sampled = Arcade.sampleLaneMarkers(c, { maxBuoys });
    assert(sampled.length <= maxBuoys && sampled.length % 2 === 0);
    assert.equal(new Set(sampled.map(marker => marker.segment)).size, Math.min(Race.segmentCount(c), Math.floor(maxBuoys / 2)));
    for (let i = 0; i < sampled.length; i += 2) {
      const a = sampled[i], b = sampled[i + 1];
      assert(a.segment === b.segment && a.t === b.t && a.side === -1 && b.side === 1);
      assert(Math.abs(Math.hypot(a.x - b.x, a.z - b.z) - 2 * event.laneHalfWidth) < 1e-6);
    }
    assert.equal(JSON.stringify(c), before);
  }
}
assert.equal(palettes.size, Progression.EVENTS.length);
console.log('V0.11.16 Tropical Arcade visual core regression PASS');

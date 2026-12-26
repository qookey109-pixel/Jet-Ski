// Both route formats end to end: rules, AI, ranking, gates and scenery on every tour track,
// and coast tracks fitted to real and synthetic coastlines.
const assert = require('assert');
const Race = require('../src/game/race-course.js');
const Core = require('../src/game/progression-core.js');
const AI = require('../src/ai/race-ai-core.js');
const Coast = require('../src/real-world-coast.js');
const CoastRoute = require('../src/game/coast-route-core.js');
const Feedback = require('../src/rendering/arcade-feedback-core.js');
const Arcade = require('../src/rendering/tropical-arcade-core.js');
const Venue = require('../src/rendering/vendor-venue-core.js');
const Staging = require('../src/rendering/race-staging-core.js');
const Landmarks = require('../src/rendering/route-landmark-core.js');
const Themed = require('../src/rendering/themed-track-core.js');
const { shiftRaceLocalFrame } = require('../src/game/race-origin-sync.js');
require('../assets/coast/waikiki-osm-v1.js');
require('../assets/coast/qixingtan-moi-v1.js');

const waikiki = Coast.validatedCoastlines(globalThis.JETSKI_WAIKIKI_COAST_SNAPSHOT, { lat: 21.2767, lon: -157.8271 });
const qixingtan = Coast.validatedCoastlines(globalThis.JETSKI_QIXINGTAN_COAST_SNAPSHOT, { lat: 24.031426, lon: 121.62717 });
// An east-facing crescent bay with a jagged shoreline, like Qixingtan (north is -Z).
function crescent(jag, bend) {
  const points = [];
  for (let i = -40; i <= 40; i++) points.push({ x: -320 + Math.pow(i / 40, 2) * bend + Math.sin(i * 1.7) * jag, z: -i * 60 });
  const lines = [{ sourceId: 1, points }];
  if (!Coast.isWaterSide({ x: 900, z: 0 }, lines, 0)) points.reverse();
  return lines;
}
const guards = { 'hawaii-coast': 1400, 'taiwan-coast': 1200 };
function fit(event, lines) {
  return CoastRoute.resolve(event.points, lines, { guardRangeM: guards[event.worldMode] });
}
function courseFor(event) {
  if (!event.coastal) return Core.buildCourse(event);
  return Core.buildCoastCourse(event, fit(event, event.worldMode === 'hawaii-coast' ? waikiki : qixingtan), { x: 0, z: 0 });
}

function segmentDistance(a, b, c, d) {
  const T = Themed.distancePointToSegment;
  return Math.min(T(a.x, a.z, c.x, c.z, d.x, d.z), T(b.x, b.z, c.x, c.z, d.x, d.z), T(c.x, c.z, a.x, a.z, b.x, b.z), T(d.x, d.z, a.x, a.z, b.x, b.z));
}
function crosses(a, b, c, d) {
  const o = (p, q, r) => Math.sign((q.x - p.x) * (r.z - p.z) - (q.z - p.z) * (r.x - p.x));
  return o(a, b, c) !== o(a, b, d) && o(c, d, a) !== o(c, d, b);
}
const turnOf = (a, b, c) => Math.abs(AI.normalizeAngle(AI.targetYaw(b, c) - AI.targetYaw(a, b)));

const summary = [];
for (const event of Core.EVENTS) {
  const course = courseFor(event);
  const frozen = JSON.stringify(course);
  const cps = course.checkpoints;
  const sprint = event.format === 'sprint';
  const n = Race.segmentCount(course);
  assert.equal(n, sprint ? cps.length - 1 : cps.length);
  assert.equal(Race.finishIndex(course), sprint ? cps.length - 1 : 0);
  assert.equal(new Set(cps.map(cp => cp.id)).size, cps.length);

  // Geometry: readable segments and turns, no crossing, corridors well apart, never a straight run.
  let turning = 0;
  for (let i = 0; i < n; i++) {
    const { a, b } = Race.segmentAt(course, i);
    assert(Math.hypot(b.x - a.x, b.z - a.z) >= 70, `${event.id} segment ${i} too short`);
    if (!sprint || i < n - 1) {
      const turn = turnOf(a, b, Race.segmentAt(course, (i + 1) % cps.length).b);
      assert(turn <= Math.PI * 100 / 180, `${event.id} turn after segment ${i} too sharp`);
      turning += turn;
    }
    for (let j = i + 2; j < n; j++) {
      if (!sprint && i === 0 && j === n - 1) continue;
      const other = Race.segmentAt(course, j);
      assert(!crosses(a, b, other.a, other.b), `${event.id} segments ${i}/${j} cross`);
      assert(segmentDistance(a, b, other.a, other.b) >= 2 * event.laneHalfWidth + 45, `${event.id} corridors ${i}/${j} too close`);
    }
  }
  const length = Race.routeLengthM(course);
  if (sprint) {
    assert(length >= 1400 && length <= 2200, `${event.id} route ${length.toFixed(0)} m`);
    assert(turning >= Math.PI * 2, `${event.id} must wind, not run straight`);
    const direct = Math.hypot(cps[n].x - cps[0].x, cps[n].z - cps[0].z);
    assert(direct > 700, `${event.id} must end somewhere else (${direct.toFixed(0)} m away)`);
  } else assert(length >= 880 && length <= 1200, `${event.id} lap ${length.toFixed(0)} m`);

  // Rules: ordered gates; a sprint finishes at its last gate and has no laps.
  const state = Race.createRaceState(course);
  assert.equal(state.format, event.format);
  assert.equal(state.totalLaps, sprint ? 1 : event.laps);
  Race.beginRace(state, 1000);
  let now = 1000, passed = 0;
  while (state.phase === 'racing') {
    const index = state.nextCheckpointIndex;
    assert(index > 0 || !sprint, 'a sprint never targets its start again');
    const yaw = Race.gateYaw(course, index), half = Race.gateHalfWidth(course);
    const step = (side, forward) => ({ x: cps[index].x + Math.cos(yaw) * side + Math.sin(yaw) * forward, z: cps[index].z - Math.sin(yaw) * side + Math.cos(yaw) * forward });
    for (const side of [-half + 0.2, 0, half - 0.2]) assert(Race.gateCrossing(course, index, step(side, -4), step(side, 4)).through, `${event.id} gate ${index} between the feet`);
    for (const side of [-15.9, -half - 0.2, half + 0.2, 15.9]) assert.equal(Race.gateCrossing(course, index, step(side, -4), step(side, 4)).through, false, `${event.id} gate ${index} beside the arch`);
    assert.equal(Race.gateCrossing(course, index, step(0, -4), step(0, -1)), null, 'not reached yet');
    // The rider arrives in front of every arch and leaves behind it, even in the sharpest bend,
    // and one who is put back stands on the lane in front of it.
    const previous = cps[(index - 1 + cps.length) % cps.length], back = Race.gateApproach(course, index, 38);
    for (const p of [previous, back]) assert((p.x - cps[index].x) * Math.sin(yaw) + (p.z - cps[index].z) * Math.cos(yaw) < -20, `${event.id} gate ${index} faces the wrong way`);
    assert.equal(Race.passCheckpoint(state, (index + 1) % cps.length, now, course).accepted, false, 'gates cannot be skipped');
    const before = { ...state };
    const result = Race.passCheckpoint(state, index, now += 5000, course);
    passed += 1;
    const cue = Feedback.detectRaceFeedback(before, state);
    assert.equal(cue.checkpointIndex, index, 'feedback bursts at the gate that was passed');
    if (state.phase === 'finished') { assert.equal(result.event, 'finish'); assert.equal(cue.type, 'finish'); }
  }
  assert.equal(passed, sprint ? cps.length - 1 : cps.length * event.laps);
  assert.equal(state.elapsedMs, passed * 5000);

  // AI: all three styles finish at two step sizes, and progress only ever goes up.
  [['coral', 10.1, 2.8, -6.4], ['tide', 10.7, 3.0, 0], ['mango', 9.7, 2.65, 6.4]].forEach(([id, speedMps, steeringResponse, lane], index) => {
    const times = [1 / 60, 1 / 20].map(dt => {
      const yaw = Race.gateYaw(course, 0);
      const agent = AI.createAgent({
        id, styleId: id, speedMps, steeringResponse, yaw,
        x: cps[0].x - Math.sin(yaw) * (5 + index * 2.6) + Math.cos(yaw) * lane,
        z: cps[0].z - Math.cos(yaw) * (5 + index * 2.6) - Math.sin(yaw) * lane
      }, course);
      let best = 0;
      for (let i = 0; i < 900 / dt && !agent.finished; i++) {
        AI.advanceAgent(agent, dt, course, i * dt * 1000);
        const score = AI.progressScore(agent, course);
        assert(score >= best - 0.35, `${event.id}/${id} progress fell from ${best} to ${score}`);
        best = Math.max(best, score);
      }
      assert(agent.finished, `${event.id}/${id} did not finish`);
      assert.equal(agent.lap, sprint ? 1 : event.laps);
      return agent.finishMs;
    });
    assert(Math.abs(times[0] - times[1]) / times[0] < 0.06, `${event.id}/${id} frame-step drift`);
  });
  const at = (id, index, t) => {
    const { a, b } = Race.segmentAt(course, index);
    return { id, lap: 1, finished: false, nextCheckpointIndex: index + 1, x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t };
  };
  const order = AI.rankRacers([at('last', 0, 0.2), at('first', 4, 0.5), at('second', 4, 0.1), { id: 'done', finished: true, finishMs: 1 }], course);
  assert.deepEqual(order.map(r => r.id), ['done', 'first', 'second', 'last']);

  // Gates, buoys, start line and finish arch.
  for (let i = 0; i < cps.length; i++) {
    const pose = Arcade.gatePose(course, i);
    // An arch in a bend stands halfway between the way in and the way out.
    const into = sprint && i === 0 ? null : AI.targetYaw(cps[(i - 1 + cps.length) % cps.length], cps[i]);
    const out = sprint && i === cps.length - 1 ? null : AI.targetYaw(cps[i], cps[(i + 1) % cps.length]);
    const a = AI.normalizeAngle(pose.yaw - (into == null ? out : into)), b = AI.normalizeAngle((out == null ? into : out) - pose.yaw);
    assert(Math.abs(a - b) < 1e-9 && Math.abs(a) < Math.PI / 3.5, `${event.id} arch ${i} direction`);
  }
  const markers = Arcade.sampleLaneMarkers(course, { maxBuoys: 96 });
  assert.equal(new Set(markers.map(m => m.segment)).size, n, 'buoys cover every segment');
  for (const m of markers.concat(Venue.buoySeeds(course, { maxBuoys: 200 }))) {
    assert(Themed.minDistanceToCourse(m.x, m.z, course) <= event.laneHalfWidth + 3, `${event.id} buoy away from the route`);
  }
  const finish = Venue.finishPose(course), end = cps[Race.finishIndex(course)];
  assert(Math.hypot(finish.x - end.x, finish.z - end.z) < 1e-9, `${event.id} finish flags belong at the finish`);
  for (const f of Venue.flagSeeds(course)) assert(Math.hypot(f.x - end.x, f.z - end.z) > Race.gateHalfWidth(course) + 1.5, 'flags stand clear of the arch');
  for (const p of Staging.pylonSeeds(course)) assert(Math.abs(Math.hypot(p.x - cps[0].x, p.z - cps[0].z)) >= event.laneHalfWidth);
  const seeds = Landmarks.landmarkSeeds(course);
  assert.equal(seeds.length, 4);
  if (sprint && !event.coastal) for (const s of seeds) assert(Themed.minDistanceToCourse(s.x, s.z, course) >= event.laneHalfWidth + 3, `${event.id} landmark in the lane`);

  // Scenery: deterministic, inside its budget, clear of the lane; arches open over the lane.
  if (event.theme) {
    const options = { mobile: false };
    const layout = Themed.derivePlacements(event, course, options);
    assert.deepEqual(Themed.derivePlacements(event, course, options), layout);
    const count = l => l.reduce((sum, entry) => sum + entry.placements.length * entry.prop.parts.length, 0);
    const mobile = Themed.derivePlacements(event, course, { mobile: true });
    assert(layout.reduce((sum, entry) => sum + entry.prop.parts.length, 0) <= 20, `${event.id} draw calls`);
    assert(count(layout) <= 200 && count(mobile) <= 125, `${event.id} instances ${count(layout)}/${count(mobile)}`);
    for (const entry of layout.concat(mobile)) {
      assert(entry.placements.length >= 1, `${event.id}/${entry.prop.id} missing`);
      for (const p of entry.placements) {
        assert([p.x, p.z, p.yaw, p.scale].every(Number.isFinite));
        const distance = Themed.minDistanceToCourse(p.x, p.z, course);
        if (p.over) {
          assert(distance < 1 && entry.prop.clearHalf >= event.laneHalfWidth + 4, `${event.id}/${entry.prop.id} opening`);
          const { a, b } = Race.segmentAt(course, p.segment);
          assert(Math.abs(AI.normalizeAngle(p.yaw - AI.targetYaw(a, b))) < 1e-9, 'an arch faces the travel direction');
        } else if (entry.prop.placement === 'shore') assert(distance >= event.laneHalfWidth + 8);
        else assert(distance - p.radius >= event.laneHalfWidth + 8, `${event.id}/${entry.prop.id} in the lane`);
      }
    }
  }
  assert.equal(JSON.stringify(course), frozen, 'nothing may change the course');
  summary.push(`${event.id} ${event.format} ${length.toFixed(0)} m`);
}

// Coast fitting: the whole lane stays on water that the shore guard accepts, for the real
// coastlines and for rougher and differently bent shores.
const shores = {
  'waikiki-offshore': [waikiki],
  'qixingtan-bluewater': [[0, 0], [12, 500], [40, 300], [70, -400], [25, 900]].map(([jag, bend]) => crescent(jag, bend))
    .concat([Coast.simplifiedBay(), qixingtan])
};
for (const [id, coasts] of Object.entries(shores)) {
  const event = Core.getEvent(id);
  coasts.forEach((lines, k) => {
    const fitted = fit(event, lines);
    assert(fitted, `${id} coast ${k}: no route`);
    assert.deepEqual(fit(event, lines), fitted, 'same coastline, same route, so records stay comparable');
    const course = Core.buildCoastCourse(event, fitted, { x: 320, z: -160 });
    assert(Math.abs(course.checkpoints[0].x + 320 - fitted.points[0].x) < 1e-9 && Math.abs(course.shore[0].z - 160 - fitted.shore[0].z) < 1e-9);
    for (let i = 0; i < event.points.length - 1; i++) {
      const a = fitted.points[i], b = fitted.points[i + 1], length = Math.hypot(b.x - a.x, b.z - a.z);
      for (let s = 0; s <= length; s += 5) for (const side of [-event.laneHalfWidth - 5, 0, event.laneHalfWidth + 5]) {
        const p = { x: a.x + (b.x - a.x) * s / length + (b.z - a.z) / length * side, z: a.z + (b.z - a.z) * s / length - (b.x - a.x) / length * side };
        assert(Coast.isWaterSide(p, lines, 0, guards[event.worldMode]), `${id} coast ${k} segment ${i} touches land`);
      }
    }
  });
}
assert.equal(CoastRoute.resolve(Core.getEvent('waikiki-offshore').points, [], {}), null);
// Qixingtan races on this bay if its bundled coastline is missing: water in front of the beach.
assert(Coast.isWaterSide({ x: 0, z: 0 }, Coast.simplifiedBay(), 2.5, 1200));
assert(!Coast.isWaterSide({ x: -600, z: 0 }, Coast.simplifiedBay(), 2.5, 1200));

// The shore guard no longer sees land in the middle of the bay beyond a shore corner.
for (let x = -900; x <= 200; x += 10) for (let z = 300; z <= 900; z += 50) {
  const near = Coast.nearestCoast({ x, z }, waikiki);
  if (x < 60) assert(near.signedDistance > 0, `false land at ${x}, ${z}`);
}
assert.equal(Coast.isWaterSide({ x: 100, z: -300 }, waikiki, 2.5, 1400), false, 'land is still land');
// Corner cases of the corner rule: a cape and a cove, on both sides, and across two ways.
const cape = [{ points: [{ x: -100, z: 0 }, { x: 0, z: 40 }] }, { points: [{ x: 0, z: 40 }, { x: 100, z: 0 }] }];
assert(Coast.nearestCoast({ x: 0, z: 300 }, cape).signedDistance > 0);
assert(Coast.nearestCoast({ x: 60, z: 260 }, cape).signedDistance > 0);
assert(Coast.nearestCoast({ x: 0, z: 0 }, cape).signedDistance < 0);
const cove = [{ points: [{ x: -100, z: 40 }, { x: 0, z: 0 }, { x: 100, z: 40 }] }];
assert(Coast.nearestCoast({ x: 5, z: -200 }, cove).signedDistance < 0);
assert(Coast.nearestCoast({ x: 0, z: 60 }, cove).signedDistance > 0);

// Floating origin: the shore moves with the gates.
const moving = courseFor(Core.getEvent('waikiki-offshore'));
const relative = moving.shore[0].x - moving.checkpoints[0].x;
shiftRaceLocalFrame(moving, [], [], 160, -320);
assert(Math.abs(moving.shore[0].x - moving.checkpoints[0].x - relative) < 1e-9);

// Adding a track is one entry: it needs nothing else to be raceable.
const extra = Core.track({ id: 'demo', name: 'Demo', subtitle: 'Demo', format: 'sprint', route: [[0, 0], [90, 60], [60, 170], [150, 240]] });
const demo = Race.createRaceState(Core.buildCourse(extra));
Race.beginRace(demo, 0);
[1, 2, 3].forEach(i => Race.passCheckpoint(demo, i, i * 1000, Core.buildCourse(extra)));
assert.equal(demo.phase, 'finished');
assert.notEqual(extra.routeKey, Core.track({ ...extra, route: [[0, 0], [90, 60], [60, 171], [150, 240]] }).routeKey);

console.log('Tour routes: ' + summary.join(' · '));
console.log('Tour routes regression PASS');

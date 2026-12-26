const assert = require('assert');
const Race = require('../src/game/race-course.js');

assert.equal(Race.VERSION, 'V0.11.0');
const course = Race.OPEN_SEA_CIRCUIT;
assert.equal(course.checkpoints.length, 8);
assert.equal(course.laps, 2);
assert.equal(Race.gateHalfWidth(course), Race.GATE_HALF_WIDTH_M);
assert.equal(Race.formatRaceTime(0), '0:00.000');
assert.equal(Race.formatRaceTime(62543), '1:02.543');
assert.equal(Race.distanceSq2D({ x: 0, z: 0 }, { x: 3, z: 4 }), 25);

let state = Race.createRaceState(course);
assert.equal(state.phase, 'menu');
Race.beginRace(state, 1000);
assert.equal(state.phase, 'racing');
assert.equal(state.nextCheckpointIndex, 1);
assert.equal(state.lap, 1);

const wrong = Race.passCheckpoint(state, 2, 1500, course);
assert.equal(wrong.accepted, false);
assert.equal(wrong.event, 'wrong-checkpoint');
assert.equal(state.nextCheckpointIndex, 1);
assert.equal(state.wrongWayHits, 1);

let now = 2000;
for (let lap = 1; lap <= 2; lap++) {
  for (let cp = 1; cp < course.checkpoints.length; cp++) {
    const result = Race.passCheckpoint(state, cp, now, course);
    assert.equal(result.accepted, true);
    assert.equal(result.event, 'checkpoint');
    now += 1000;
  }
  assert.equal(state.nextCheckpointIndex, 0);
  const finishLine = Race.passCheckpoint(state, 0, now, course);
  assert.equal(finishLine.accepted, true);
  now += 1000;
  if (lap === 1) {
    assert.equal(finishLine.event, 'lap');
    assert.equal(state.lap, 2);
    assert.equal(state.nextCheckpointIndex, 1);
    assert.equal(state.finished, false);
  } else {
    assert.equal(finishLine.event, 'finish');
    assert.equal(state.phase, 'finished');
    assert.equal(state.finished, true);
    assert(state.bestLapMs > 0);
    assert(state.elapsedMs > 0);
  }
}
assert.equal(state.checkpointsPassed, 16);
assert.equal(state.wrongWayHits, 1);

state = Race.createRaceState(course);
Race.beginRace(state, 0);
{
  // An arch across the lane, ridden toward +Z. Only the path between its feet counts.
  const lane = { format: 'sprint', laneHalfWidth: 11.5, checkpoints: [{ x: 0, z: -100 }, { x: 0, z: 0 }, { x: 0, z: 100 }] };
  assert.equal(Race.gateHalfWidth(lane), 10);
  const ride = (from, to, s) => {
    const race = s || Race.beginRace(Race.createRaceState(lane), 0);
    return Object.assign({ race }, Race.rideGate(race, from, to, 1000, lane));
  };
  assert.equal(ride({ x: 0, z: -9 }, { x: 0, z: -1 }).event, 'none', 'near the arch is not through it');
  assert.equal(ride({ x: 0, z: -1 }, { x: 0, z: 1 }).event, 'checkpoint');
  assert.equal(ride({ x: 9.8, z: -1 }, { x: 9.8, z: 1 }).accepted, true, 'inside the foot');
  assert.equal(ride({ x: -10.4, z: -1 }, { x: -10.4, z: 1 }).event, 'missed', 'beside the foot, where the old 16 m circle still counted');
  // A fast craft or a slow device can be far on both sides of the arch between two frames.
  assert.equal(ride({ x: -4, z: -40 }, { x: 4, z: 40 }).accepted, true, 'the path is tested, not the position');
  assert.equal(ride({ x: 0, z: -40 }, { x: 60, z: 40 }).accepted, false, 'a path that ends past the gate but went round it');
  // Landing exactly on the line counts once, whichever frame it falls in.
  const onLine = ride({ x: 0, z: -3 }, { x: 0, z: 0 });
  assert.equal(onLine.accepted, true);
  assert.equal(onLine.race.checkpointsPassed, 1);

  // A miss keeps the gate open, is reported once, and the way back through counts.
  const missed = ride({ x: 14, z: -5 }, { x: 14, z: 5 });
  assert.equal(missed.event, 'missed');
  assert(Math.abs(missed.side - 14) < 1e-9);
  assert.equal(missed.race.gateMissed, true);
  assert.equal(missed.race.gatesMissed, 1);
  assert.equal(missed.race.nextCheckpointIndex, 1);
  assert.equal(ride({ x: 14, z: 5 }, { x: 14, z: 30 }, missed.race).event, 'none');
  assert.equal(ride({ x: 3, z: 5 }, { x: 3, z: -5 }, missed.race).event, 'checkpoint', 'from behind counts too');
  assert.equal(missed.race.gateMissed, false);
  assert.equal(missed.race.nextCheckpointIndex, 2);
  // Or ride round it and come again.
  const round = ride({ x: 14, z: -5 }, { x: 14, z: 5 }).race;
  assert.equal(ride({ x: 20, z: 5 }, { x: 20, z: -5 }, round).event, 'back-in-front');
  assert.equal(round.gateMissed, false);
  assert.equal(ride({ x: 2, z: -5 }, { x: 2, z: 5 }, round).event, 'checkpoint');
  assert.equal(round.gatesMissed, 1);

  const pose = Race.gateApproach(lane, 1, 38);
  assert(Math.abs(pose.x) < 1e-9 && Math.abs(pose.z + 38) < 1e-9 && Math.abs(pose.yaw) < 1e-9);
  assert.equal(Race.gateCrossing(lane, 1, null, { x: 0, z: 0 }), null);
}
Race.updateRaceClock(state, 12345);
assert.equal(state.elapsedMs, 12345);
assert.equal(state.currentLapMs, 12345);

let lapLengthM = 0;
for (let i = 0; i < course.checkpoints.length; i++) {
  const a = course.checkpoints[i];
  const b = course.checkpoints[(i + 1) % course.checkpoints.length];
  lapLengthM += Math.hypot(b.x - a.x, b.z - a.z);
}
assert(lapLengthM > 700 && lapLengthM < 780, `Open Sea grand loop length drifted: ${lapLengthM}`);
assert(Math.max(...course.checkpoints.map(cp => Math.abs(cp.x))) >= 119);
assert(Math.max(...course.checkpoints.map(cp => Math.abs(cp.z))) >= 115);

for (let i = 0; i < 20000; i++) {
  const x = Math.sin(i * 0.013) * 100;
  const z = Math.cos(i * 0.017) * 100;
  const d = Race.distanceSq2D({ x, z }, course.checkpoints[i % course.checkpoints.length]);
  assert(Number.isFinite(d));
  assert(d >= 0);
}

console.log('V0.11.0 race course regression PASS');

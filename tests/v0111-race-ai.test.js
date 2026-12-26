const assert = require('assert');
const AI = require('../src/ai/race-ai-core.js');
const Race = require('../src/game/race-course.js');

assert.equal(AI.VERSION, 'V0.11.1');
const course = Race.OPEN_SEA_CIRCUIT;
const agent = AI.createAgent({ id: 'a', name: 'A', speedMps: 12, x: 0, z: 82, yaw: 2.35 }, course);
assert.equal(agent.nextCheckpointIndex, 1);

for (let i = 0; i < 20000 && !agent.finished; i++) {
  AI.advanceAgent(agent, 1 / 60, course, i * (1000 / 60));
  assert(Number.isFinite(agent.x));
  assert(Number.isFinite(agent.z));
  assert(Number.isFinite(agent.yaw));
}
assert.equal(agent.finished, true);
assert.equal(agent.lap, 2);
assert(agent.distanceTravelledM > 0);

const player = { id: 'player', x: 58, z: 58, lap: 1, nextCheckpointIndex: 2, finished: false };
const behind = { id: 'behind', x: 0, z: 82, lap: 1, nextCheckpointIndex: 1, finished: false };
const ranking = AI.rankRacers([behind, player], course);
assert.equal(ranking[0].id, 'player');

const finishedFast = { id: 'fast', finished: true, finishMs: 50000 };
const finishedSlow = { id: 'slow', finished: true, finishMs: 60000 };
const finishedRanking = AI.rankRacers([finishedSlow, finishedFast], course);
assert.equal(finishedRanking[0].id, 'fast');

for (let i = 0; i < 20000; i++) {
  const score = AI.progressScore({
    x: Math.sin(i * 0.01) * 90,
    z: Math.cos(i * 0.013) * 90,
    lap: 1 + (i % 2),
    nextCheckpointIndex: i % course.checkpoints.length,
    finished: false
  }, course);
  assert(Number.isFinite(score));
}
// Keep the default (unprofiled) agent exactly at its previous base speed.
assert.equal(AI.paceFactor(null, Math.PI, 'rough'), 1);
assert(AI.paceFactor('tide', 0, 'normal') > AI.paceFactor('coral', 0, 'normal'));
assert(AI.paceFactor('coral', Math.PI / 2, 'normal') > AI.paceFactor('tide', Math.PI / 2, 'normal'));
assert(AI.paceFactor('mango', 0, 'rough') > AI.paceFactor('tide', 0, 'rough'));
for (const id of Object.keys(AI.STYLES)) {
  for (const sea of ['normal', 'rough']) {
    for (let i = 0; i <= 100; i++) {
      const factor = AI.paceFactor(id, i * Math.PI / 100, sea);
      assert(factor >= 0.75 && factor <= 1.035);
      assert.equal(factor, AI.paceFactor(id, -i * Math.PI / 100, sea));
    }
  }
}

const Progression = require('../src/game/progression-core.js');
const configs = [
  { id: 'coral', speedMps: 32.8, steeringResponse: 2.8, lane: -4.2 },
  { id: 'tide', speedMps: 34.2, steeringResponse: 3.0, lane: 4.2 },
  { id: 'mango', speedMps: 31.0, steeringResponse: 2.65, lane: -8.4 }
];
function runStyle(event, config, index, dt) {
  const c = Progression.buildCourse(event, { x: 400, z: -600 }, 0.7);
  const before = JSON.stringify(c);
  const start = c.checkpoints[0], next = c.checkpoints[1];
  const yaw = AI.targetYaw(start, next);
  const a = AI.createAgent({
    ...config, styleId: config.id, yaw,
    x: start.x - Math.sin(yaw) * (5 + index * 2.6) + Math.cos(yaw) * config.lane,
    z: start.z - Math.cos(yaw) * (5 + index * 2.6) - Math.sin(yaw) * config.lane
  }, c);
  for (let i = 0; i < 600 / dt && !a.finished; i++) {
    AI.advanceAgent(a, dt, c, i * dt * 1000);
    assert(Number.isFinite(a.x) && Number.isFinite(a.z) && Number.isFinite(a.yaw));
    assert(a.currentSpeedMps >= 0 && a.currentSpeedMps <= AI.RACECRAFT.topSpeedMps + 1e-9);
  }
  assert(a.finished && a.lap === c.laps, event.id + '/' + config.id + ' failed to finish');
  assert.equal(JSON.stringify(c), before);
  return a.finishMs;
}
for (const event of Progression.EVENTS) {
  configs.forEach((config, i) => {
    const fine = runStyle(event, config, i, 1/60);
    const coarse = runStyle(event, config, i, 1/20);
    assert(Math.abs(fine - coarse) / fine < 0.06, 'style frame-step drift');
  });
}
console.log('Award A5 rival styles: every course, three rivals, two step sizes PASS');

// ---- Racecraft (T18) ----
const runtime = require('fs').readFileSync(require('path').join(__dirname, '../src/ai/race-ai-runtime.js'), 'utf8');
for (const c of configs) assert(runtime.includes(`id: '${c.id}'`) && runtime.includes(`speedMps: ${c.speedMps.toFixed(1)}, steeringResponse`), `test speeds match the runtime for ${c.id}`);
global.window = {};
require('../src/config.js');
assert.equal(AI.RACECRAFT.topSpeedMps, window.GAME_CONFIG.physics.maxSpeed, 'rivals must not outrun the standard craft');
delete global.window;

function legDistance(p, a, b) {
  const len = (b.x - a.x) ** 2 + (b.z - a.z) ** 2 || 1;
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * (b.x - a.x) + (p.z - a.z) * (b.z - a.z)) / len));
  return Math.hypot(p.x - a.x - t * (b.x - a.x), p.z - a.z - t * (b.z - a.z));
}

// A stand-in player who follows the gates at a steady pace, with three rivals around it.
function raceAgainst(event, pace) {
  const c = Progression.buildCourse(event, { x: 400, z: -600 }, 0.7);
  const start = c.checkpoints[0], yaw0 = AI.targetYaw(start, c.checkpoints[1]);
  const player = { id: 'player', x: start.x, z: start.z, yaw: yaw0, speedMps: 0, lap: 1, nextCheckpointIndex: 1, finished: false, finishMs: 0 };
  const rivals = configs.map((config, i) => AI.createAgent({ ...config, styleId: config.id, yaw: yaw0,
    x: start.x - Math.sin(yaw0) * (5 + i * 2.6) + Math.cos(yaw0) * config.lane,
    z: start.z - Math.cos(yaw0) * (5 + i * 2.6) - Math.sin(yaw0) * config.lane }, c));
  const dt = 1 / 60;
  let overlaps = 0, off = 0, known = null, paceEstimate = AI.RACECRAFT.goodPaceMps;
  for (let i = 0; i < 400 * 60 && !(player.finished && rivals.every(r => r.finished)); i++) {
    const now = i * dt * 1000;
    if (!player.finished) {
      const target = c.checkpoints[player.nextCheckpointIndex];
      // It cannot turn on the spot: it steers like a craft, slows for a turn it cannot make at
      // speed, and goes through the arches by the players' own rule.
      const error = AI.normalizeAngle(AI.targetYaw(player, target) - player.yaw);
      const limit = Math.max(6, 0.9 * 1.5 * AI.distance2D(player, target) / (2 * Math.max(0.05, Math.abs(Math.sin(Math.max(-1.57, Math.min(1.57, error)))))));
      const wanted = Math.min(pace, limit);
      player.speedMps += Math.max(-13 * dt, Math.min(6 * dt, wanted - player.speedMps));
      player.yaw += Math.max(-1.5 * dt, Math.min(1.5 * dt, error));
      const from = { x: player.x, z: player.z };
      player.x += Math.sin(player.yaw) * player.speedMps * dt;
      player.z += Math.cos(player.yaw) * player.speedMps * dt;
      const crossing = Race.gateCrossing(c, player.nextCheckpointIndex, from, player);
      if (crossing && crossing.through) {
        if (player.nextCheckpointIndex === Race.finishIndex(c)) {
          if (player.lap >= c.laps) { player.finished = true; player.finishMs = now; } else { player.lap += 1; player.nextCheckpointIndex = 1; }
        } else player.nextCheckpointIndex = (player.nextCheckpointIndex + 1) % c.checkpoints.length;
      }
    }
    const covered = AI.courseDistanceM(player, c);
    if (known != null && !player.finished) paceEstimate += (Math.max(0, covered - known) / dt - paceEstimate) * (1 - Math.exp(-dt / 11));
    known = covered;
    const before = { x: player.x, z: player.z, yaw: player.yaw };
    const field = [{ id: 'player', x: player.x, z: player.z, yaw: player.yaw, speedMps: player.finished ? 0 : player.speedMps, distanceM: covered, paceMps: paceEstimate },
      ...rivals.map(r => ({ id: r.id, x: r.x, z: r.z, yaw: r.yaw, speedMps: r.currentSpeedMps }))];
    for (const r of rivals) AI.advanceAgent(r, dt, c, now, field);
    assert.deepEqual({ x: player.x, z: player.z, yaw: player.yaw }, before, 'rivals never move the player');
    const all = [player, ...rivals];
    for (let a = 0; a < 4; a++) for (let b = a + 1; b < 4; b++) {
      if (all[a].finished || all[b].finished) continue;
      const dx = all[b].x - all[a].x, dz = all[b].z - all[a].z, f = [Math.sin(all[a].yaw), Math.cos(all[a].yaw)];
      if (Math.abs(dx * f[0] + dz * f[1]) < 2.2 && Math.abs(dx * f[1] - dz * f[0]) < 1.1) overlaps += 1;
    }
    if (i > 300) for (const r of rivals) if (!r.finished) {
      const n = c.checkpoints.length, k = (r.nextCheckpointIndex - 1 + n) % n;
      off = Math.max(off, Math.min(legDistance(r, c.checkpoints[k], c.checkpoints[(k + 1) % n]), legDistance(r, c.checkpoints[(k - 1 + n) % n], c.checkpoints[k])));
    }
  }
  assert(player.finished && rivals.every(r => r.finished), `${event.id}@${pace} did not finish`);
  const times = Object.fromEntries(rivals.map(r => [r.id, r.finishMs / 1000]));
  return { you: player.finishMs / 1000, times, place: 1 + rivals.filter(r => r.finishMs < player.finishMs).length, overlaps, off };
}
for (const event of Progression.EVENTS) {
  const slow = raceAgainst(event, 16);
  const steady = raceAgainst(event, 23);
  const quick = raceAgainst(event, 33);
  // A beginner is never doomed to last, and a good player still has someone to race.
  assert(slow.place <= 3, `${event.id}: beginner finished P${slow.place}`);
  assert(steady.place <= 3, `${event.id}: steady player finished P${steady.place}`);
  assert(Math.min(...Object.values(quick.times)) < quick.you * 1.08 && Math.min(...Object.values(quick.times)) > quick.you * 0.9,
    `${event.id}: no contest for a quick player ${JSON.stringify(quick)}`);
  for (const run of [slow, steady, quick]) {
    assert(run.overlaps < 45, `${event.id}: rivals drove through someone (${run.overlaps} frames)`);
    // Themed scenery starts 19.5 m from the line.
    assert(run.off < 18, `${event.id}: rival strayed ${run.off.toFixed(1)} m`);
  }
}

// Progress in metres only needs ordered gates: a loop, or a course that ends elsewhere.
const open = { laps: 1, checkpoints: [{ x: 0, z: 0 }, { x: 0, z: 100 }, { x: 0, z: 250 }] };
assert.equal(AI.courseDistanceM({ x: 0, z: 0, lap: 1, nextCheckpointIndex: 1 }, open), 0);
assert.equal(AI.courseDistanceM({ x: 0, z: 40, lap: 1, nextCheckpointIndex: 1 }, open), 40);
assert.equal(AI.courseDistanceM({ x: 0, z: 200, lap: 1, nextCheckpointIndex: 2 }, open), 200);
assert.equal(AI.courseDistanceM({ x: 0, z: 0, lap: 2, nextCheckpointIndex: 1 }, open), 500);
assert.equal(AI.courseDistanceM(null, open), 0);

// Traffic: pull out behind a slower craft, lean away when alongside, ignore the empty sea.
const mover = AI.createAgent({ id: 'm', styleId: 'coral', speedMps: 30 }, course);
mover.currentSpeedMps = 30;
assert.equal(AI.readTraffic(mover, []).steer, 0);
assert(AI.readTraffic(mover, [{ id: 'x', x: 1, z: 14, yaw: 0, speedMps: 15 }]).steer < 0);
assert(AI.readTraffic(mover, [{ id: 'x', x: -1, z: 14, yaw: 0, speedMps: 15 }]).steer > 0);
assert(AI.readTraffic(mover, [{ id: 'x', x: 1.5, z: 0, yaw: 0, speedMps: 30 }]).steer < 0);
assert.equal(AI.readTraffic(mover, [{ id: 'x', x: 60, z: 60, yaw: 0, speedMps: 30 }]).steer, 0);
// Ahead of the player rivals ease off, and sooner for a slower player.
for (const id of Object.keys(AI.STYLES)) {
  assert(AI.paceAssist(id, 200, 31) < 1 && AI.paceAssist(id, -200, 31) > 1);
  assert(AI.paceAssist(id, 20, 15) < AI.paceAssist(id, 20, 31));
  assert(AI.paceAssist(id, 500, 5) >= 0.4 - 1e-9);
}
console.log('T18 racecraft: every course, three player paces, traffic and yielding PASS');
console.log('V0.11.1 race AI regression PASS');

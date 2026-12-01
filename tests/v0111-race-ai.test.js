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
  { id: 'coral', speedMps: 10.1, steeringResponse: 2.8, lane: -6.4 },
  { id: 'tide', speedMps: 10.7, steeringResponse: 3.0, lane: 0 },
  { id: 'mango', speedMps: 9.7, steeringResponse: 2.65, lane: 6.4 }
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
    assert(a.currentSpeedMps >= 0 && a.currentSpeedMps <= config.speedMps * 1.035 + 1e-9);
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
console.log('Award A5 rival styles: all four courses, three rivals, two step sizes PASS');
console.log('V0.11.1 race AI regression PASS');

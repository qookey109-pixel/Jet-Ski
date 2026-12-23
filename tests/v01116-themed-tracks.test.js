// V0.11.16 T17 themed tracks: catalog, course geometry, AI completion, progression
// isolation from the Championship, deterministic visual-only scenery and theme identity.
const assert = require('assert');
const Progression = require('../src/game/progression-core.js');
const Race = require('../src/game/race-course.js');
const AI = require('../src/ai/race-ai-core.js');
const Themed = require('../src/rendering/themed-track-core.js');
const Art = require('../src/rendering/art-direction-core.js');
const Arcade = require('../src/rendering/tropical-arcade-core.js');
const Islands = require('../src/rendering/tropical-island-core.js');
const Polish = require('../src/rendering/tropical-polish-core.js');
const Landmarks = require('../src/rendering/route-landmark-core.js');
const Audio = require('../src/audio/audio-core.js');
const Presentation = require('../src/ui/race-presentation-core.js');

const EXPECTED = {
  'harbor-city-sprint': 'harbor',
  'jungle-canyon-run': 'jungle',
  'volcano-isle-loop': 'volcano',
  'sunset-coast-cruise': 'sunset',
  'glacier-drift': 'glacier'
};

// Catalog: Championship untouched, five themed tracks added beside it.
assert.equal(Themed.VERSION, 'V0.11.16-T17');
assert.equal(Progression.THEMED_VERSION, 'V0.11.16-T17');
assert.equal(Progression.EVENTS.length, 4, 'Championship must stay at four events');
assert.deepEqual(Progression.EVENTS.map(e => e.id), ['open-sea-circuit', 'waikiki-offshore', 'qixingtan-bluewater', 'pacific-crown-final']);
assert.equal(Progression.THEMED_EVENTS.length, 5);
assert.equal(Progression.ALL_EVENTS.length, 9);
assert.deepEqual(Object.keys(Themed.THEMES).sort(), Object.values(EXPECTED).sort());
for (const event of Progression.THEMED_EVENTS) {
  assert.equal(EXPECTED[event.id], event.theme, event.id + ' theme');
  assert.equal(event.worldMode, 'open-sea', 'themed tracks need no coast data');
  assert.equal(event.relative, false);
  assert.equal(event.themed, true);
  assert(!event.finale);
  assert(event.laps >= 2 && event.laps <= 3);
  assert.equal(event.checkpointRadiusM, 16);
  assert(['calm', 'normal'].includes(event.seaState));
  assert.equal(Progression.getEvent(event.id), event);
  assert(Progression.isThemed(event.id));
  assert(Progression.isUnlocked(Progression.createProfile(), event.id), 'themed tracks are open from the start');
  assert.equal(new Set(event.points.map(p => p.id)).size, event.points.length);
  assert.equal(event.points[0].label, 'START / FINISH');
}
for (const event of Progression.EVENTS) assert(!Progression.isThemed(event.id));

// Course geometry: larger than the Championship, no self-crossing, readable turns.
function segmentDistance(a, b, c, d) {
  const T = Themed.distancePointToSegment;
  return Math.min(T(a.x, a.z, c.x, c.z, d.x, d.z), T(b.x, b.z, c.x, c.z, d.x, d.z), T(c.x, c.z, a.x, a.z, b.x, b.z), T(d.x, d.z, a.x, a.z, b.x, b.z));
}
function crosses(a, b, c, d) {
  const o = (p, q, r) => Math.sign((q.x - p.x) * (r.z - p.z) - (q.z - p.z) * (r.x - p.x));
  return o(a, b, c) !== o(a, b, d) && o(c, d, a) !== o(c, d, b);
}
const lapLengths = {};
for (const event of Progression.THEMED_EVENTS) {
  const course = Progression.buildCourse(event, { x: 400, z: -600 }, 0.7);
  assert.equal(course.theme, event.theme);
  const cps = course.checkpoints;
  const n = cps.length;
  assert(n >= 8 && n <= 9, event.id + ' gate count');
  let lap = 0;
  for (let i = 0; i < n; i++) {
    const a = cps[i], b = cps[(i + 1) % n], c = cps[(i + 2) % n];
    const length = Math.hypot(b.x - a.x, b.z - a.z);
    lap += length;
    assert(length >= 75, `${event.id} segment ${i} too short (${length.toFixed(1)} m)`);
    let turn = Math.abs(Math.atan2(c.x - b.x, c.z - b.z) - Math.atan2(b.x - a.x, b.z - a.z));
    if (turn > Math.PI) turn = Math.PI * 2 - turn;
    assert(turn <= Math.PI * 100 / 180, `${event.id} turn at gate ${(i + 1) % n} too sharp`);
    for (let j = 0; j < n; j++) {
      if (j === i || j === (i + 1) % n || (j + 1) % n === i) continue;
      const p = cps[j], q = cps[(j + 1) % n];
      assert(!crosses(a, b, p, q), `${event.id} segments ${i}/${j} cross`);
      assert(segmentDistance(a, b, p, q) >= 2 * Arcade.DEFAULTS.laneHalfWidth + 50, `${event.id} corridors ${i}/${j} too close`);
    }
  }
  lapLengths[event.id] = lap;
  assert(lap >= 880 && lap <= 1100, `${event.id} lap ${lap.toFixed(1)} m`);
  const xs = cps.map(p => p.x), zs = cps.map(p => p.z);
  assert(Math.max(...xs) - Math.min(...xs) >= 240 && Math.max(...zs) - Math.min(...zs) >= 200, event.id + ' footprint');
}

// Race rules: every themed course is driveable start→finish with ordered gates.
for (const event of Progression.THEMED_EVENTS) {
  const course = Progression.buildCourse(event);
  const state = Race.createRaceState(course);
  Race.beginRace(state, 0);
  let now = 0;
  for (let lap = 0; lap < course.laps; lap++) {
    for (let k = 1; k <= course.checkpoints.length; k++) {
      const index = k % course.checkpoints.length;
      now += 9000;
      assert(Race.isInsideTarget(state, course.checkpoints[index], course));
      assert(Race.passCheckpoint(state, index, now, course).accepted);
    }
  }
  assert.equal(state.phase, 'finished', event.id + ' race should finish');
  assert.equal(state.lap, course.laps);
}

// Reduced-order AI: all three rival styles finish every themed course at two step sizes.
const configs = [
  { id: 'coral', speedMps: 10.1, steeringResponse: 2.8, lane: -6.4 },
  { id: 'tide', speedMps: 10.7, steeringResponse: 3.0, lane: 0 },
  { id: 'mango', speedMps: 9.7, steeringResponse: 2.65, lane: 6.4 }
];
function runAgent(event, config, index, dt) {
  const course = Progression.buildCourse(event);
  const before = JSON.stringify(course);
  const start = course.checkpoints[0], next = course.checkpoints[1];
  const yaw = AI.targetYaw(start, next);
  const agent = AI.createAgent({
    ...config, styleId: config.id, yaw,
    x: start.x - Math.sin(yaw) * (5 + index * 2.6) + Math.cos(yaw) * config.lane,
    z: start.z - Math.cos(yaw) * (5 + index * 2.6) - Math.sin(yaw) * config.lane
  }, course);
  for (let i = 0; i < 900 / dt && !agent.finished; i++) {
    AI.advanceAgent(agent, dt, course, i * dt * 1000);
    assert(Number.isFinite(agent.x) && Number.isFinite(agent.z) && Number.isFinite(agent.yaw));
  }
  assert(agent.finished && agent.lap === course.laps, `${event.id}/${config.id} AI failed to finish`);
  assert.equal(JSON.stringify(course), before, 'AI must not mutate the course');
  return agent.finishMs;
}
for (const event of Progression.THEMED_EVENTS) {
  configs.forEach((config, i) => {
    const fine = runAgent(event, config, i, 1 / 60);
    const coarse = runAgent(event, config, i, 1 / 20);
    assert(Math.abs(fine - coarse) / fine < 0.06, `${event.id}/${config.id} frame-step drift`);
    assert(fine / 1000 < 300, `${event.id}/${config.id} race too long (${(fine / 1000).toFixed(0)} s)`);
  });
}

// Progression: themed results keep PB/stars but never touch the Championship chain.
let profile = Progression.createProfile();
const themedResult = Progression.recordResult(profile, { eventId: 'volcano-isle-loop', elapsedMs: 201234, placement: 1, finished: true });
profile = themedResult.profile;
assert.equal(themedResult.unlockedEventId, null);
assert.equal(themedResult.starsEarned, 3);
assert.equal(profile.bestTimes['volcano-isle-loop'], 201234);
assert.deepEqual(profile.unlocked, ['open-sea-circuit']);
assert.equal(Progression.totalStars(profile), 0, 'themed stars stay out of the 12-star Championship total');
assert.equal(Progression.championshipTier(profile), 'QUALIFYING');
assert.equal(Progression.campaignComplete(profile), false);
const reloaded = Progression.sanitizeProfile(JSON.parse(JSON.stringify(profile)));
assert.equal(reloaded.bestTimes['volcano-isle-loop'], 201234);
assert.equal(reloaded.stars['volcano-isle-loop'], 3);
assert.deepEqual(reloaded.unlocked, ['open-sea-circuit'], 'themed ids are never stored as Championship unlocks');
assert.deepEqual(Progression.sanitizeProfile({ unlocked: ['glacier-drift'] }).unlocked, ['open-sea-circuit']);
const chain = [];
for (let id = Progression.THEMED_EVENTS[0].id; id; id = Progression.nextEventId(profile, id)) chain.push(id);
assert.deepEqual(chain, Object.keys(EXPECTED));
assert.equal(Progression.nextEventId(Progression.createProfile(), 'open-sea-circuit'), null, 'Championship next-race chain is unchanged');
const champ = Progression.recordResult(Progression.createProfile(), { eventId: 'open-sea-circuit', elapsedMs: 90000, placement: 2, finished: true });
assert.equal(champ.unlockedEventId, 'waikiki-offshore');

// Scenery: deterministic, budgeted, outside the race corridor, course never mutated.
for (const event of Progression.THEMED_EVENTS) {
  const course = Progression.buildCourse(event);
  const before = JSON.stringify(course);
  const desktop = Themed.derivePlacements(event, course, { mobile: false });
  const again = Themed.derivePlacements(event, course, { mobile: false });
  const mobile = Themed.derivePlacements(event, course, { mobile: true });
  const low = Themed.derivePlacements(event, course, { mobile: false, budgetScale: 0.6 });
  assert.equal(JSON.stringify(course), before, 'placement must not mutate the course');
  assert.deepEqual(desktop, again, 'placement must be deterministic');
  assert.equal(desktop.length, Themed.THEMES[event.theme].props.length);
  const budgetDesktop = Themed.budget(event.theme, false);
  const budgetMobile = Themed.budget(event.theme, true);
  assert(budgetDesktop.parts <= 18, event.id + ' draw-call budget');
  assert(budgetDesktop.instances <= 110 && budgetMobile.instances <= 60, event.id + ' instance budget');
  let desktopProps = 0, mobileProps = 0, lowProps = 0;
  desktop.forEach((entry, i) => {
    const expected = entry.prop.placement === 'center' ? 1 : entry.prop.desktop;
    assert.equal(entry.placements.length, expected, `${event.id}/${entry.prop.id} should place its full desktop budget`);
    assert(mobile[i].placements.length <= entry.placements.length);
    assert(mobile[i].placements.length >= 1, `${event.id}/${entry.prop.id} missing on mobile`);
    desktopProps += entry.placements.length;
    mobileProps += mobile[i].placements.length;
    lowProps += low[i].placements.length;
    for (const p of entry.placements.concat(mobile[i].placements)) {
      assert(Number.isFinite(p.x) && Number.isFinite(p.z) && Number.isFinite(p.yaw) && p.scale > 0);
      const edge = Themed.minDistanceToCourse(p.x, p.z, course) - p.radius;
      assert(edge >= Arcade.DEFAULTS.laneHalfWidth + 8, `${event.id}/${entry.prop.id} intrudes on the race corridor (${edge.toFixed(1)} m)`);
    }
  });
  assert(mobileProps < desktopProps && lowProps < desktopProps, event.id + ' mobile/low budgets');
  for (const entry of desktop) for (const part of entry.prop.parts) {
    assert(['box', 'cylinder', 'cone', 'sphere', 'ico', 'arch'].includes(part.shape), 'primitive shapes only');
    assert(part.size.length === 3 && part.size.every(v => v > 0));
  }
}
const volcanoCourse = Progression.buildCourse('volcano-isle-loop');
const volcano = Themed.derivePlacements(Progression.getEvent('volcano-isle-loop'), volcanoCourse, {})[0];
assert.equal(volcano.prop.id, 'volcano');
assert.equal(volcano.placements.length, 1, 'the volcano stands inside the lava ring');
assert(Themed.shouldShowForEvent(Progression.getEvent('glacier-drift'), false));
assert(!Themed.shouldShowForEvent(Progression.getEvent('glacier-drift'), true), 'Google 3D preview layer is respected');
for (const event of Progression.EVENTS) {
  assert(!Themed.shouldShowForEvent(event, false));
  assert.deepEqual(Themed.derivePlacements(event, Progression.buildCourse(event), {}), []);
}

// Theme identity: sky/water, gate colors, ambience and UI accent per track; tropical
// islands stay on the original Open Sea events, the route beacon stays on all open-sea events.
const gateColors = new Set(Progression.ALL_EVENTS.map(e => Arcade.coursePalette(e.id).gateA));
assert.equal(gateColors.size, 9, 'every event has its own gate palette');
const profiles = new Set();
for (const event of Progression.THEMED_EVENTS) {
  assert(Art.hasEventProfile(event.id));
  const art = Art.profileFor(event.worldMode, event.id);
  assert.notEqual(art, Art.PROFILES['open-sea']);
  profiles.add(art.horizon);
  assert.equal(Arcade.coursePalette(event.id).id, event.id);
  const ambience = Audio.atmosphereProfile(event.worldMode, event.id);
  assert.notDeepEqual(ambience, Audio.atmosphereProfile('open-sea', 'open-sea-circuit'));
  const identity = Presentation.identity(event);
  assert.equal(identity.accent, Presentation.ACCENTS[event.theme]);
  assert(!Islands.shouldShowForEvent(event, false));
  assert(!Polish.shouldShowForEvent(event, false));
  assert(Landmarks.shouldShowForEvent(event, false));
}
assert.equal(profiles.size, 5);
assert.equal(Art.profileFor('open-sea', 'open-sea-circuit'), Art.PROFILES['open-sea']);
assert.equal(Art.profileFor('hawaii-coast', 'waikiki-offshore'), Art.PROFILES['hawaii-coast']);
assert.equal(Art.profileFor('open-sea', 'pacific-crown-final'), Art.PROFILES['pacific-crown-final']);
assert(!Art.hasEventProfile('open-sea'));
assert(Islands.shouldShowForEvent(Progression.getEvent('open-sea-circuit'), false));
assert(Polish.shouldShowForEvent(Progression.getEvent('open-sea-circuit'), false));
assert.equal(Presentation.identity(Progression.getEvent('open-sea-circuit')).accent, Presentation.ACCENTS.open);

console.log('V0.11.16 T17 themed tracks: ' + Object.entries(lapLengths).map(([id, m]) => `${id} ${m.toFixed(0)} m`).join(' · '));
console.log('V0.11.16 T17 themed tracks regression PASS');

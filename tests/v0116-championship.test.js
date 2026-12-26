const assert = require('assert');
const Core = require('../src/game/progression-core.js');
const Ghost = require('../src/game/ghost-core.js');

assert.equal(Core.VERSION, 'V0.11.6');
const finalEvent = Core.getEvent('pacific-crown-final');
assert.equal(finalEvent.finale, true);
assert.equal(finalEvent.worldMode, 'open-sea');
assert.equal(finalEvent.seaState, 'rough');
assert.equal(finalEvent.format, 'loop');
assert.equal(finalEvent.laps, 3);
assert.equal(Core.buildCourse(finalEvent).finale, true);

// Tier follows the share of all stars, once the finale is finished.
function tour(places) {
  let profile = Core.createProfile();
  Core.EVENTS.forEach((event, i) => {
    profile = Core.recordResult(profile, { eventId: event.id, elapsedMs: 100000, placement: places[i % places.length], finished: true }).profile;
    if (!event.finale) assert.equal(Core.championshipTier(profile), 'QUALIFYING');
  });
  assert.equal(Core.campaignComplete(profile), true);
  return profile;
}
assert.equal(Core.championshipTier(tour([1])), 'PACIFIC CROWN');
assert.equal(Core.championshipTier(tour([1, 1, 2, 1])), 'PACIFIC CROWN');
assert.equal(Core.championshipTier(tour([2, 1])), 'GOLD');
assert.equal(Core.championshipTier(tour([2])), 'SILVER');
assert.equal(Core.championshipTier(tour([4])), 'BRONZE');

// --- Saves from before the tour (profile version 2, four-race Championship) ---
const oldSave = {
  version: 2,
  unlocked: ['open-sea-circuit', 'waikiki-offshore', 'qixingtan-bluewater', 'pacific-crown-final'],
  bestTimes: {
    'open-sea-circuit': 61000, 'waikiki-offshore': 62000, 'qixingtan-bluewater': 63000, 'pacific-crown-final': 99000,
    'harbor-city-sprint': 71000, 'jungle-canyon-run': 72000, 'volcano-isle-loop': 73000, 'sunset-coast-cruise': 74000, 'glacier-drift': 75000
  },
  completions: { 'open-sea-circuit': 3, 'waikiki-offshore': 1, 'qixingtan-bluewater': 1, 'pacific-crown-final': 2, 'harbor-city-sprint': 1 },
  stars: { 'open-sea-circuit': 3, 'waikiki-offshore': 3, 'qixingtan-bluewater': 3, 'pacific-crown-final': 2, 'harbor-city-sprint': 2 },
  totalFinishes: 8
};
const migrated = Core.sanitizeProfile(JSON.parse(JSON.stringify(oldSave)));
assert.deepEqual(migrated.unlocked, Core.EVENTS.map(event => event.id), 'everything that was open stays open');
assert.deepEqual(migrated.stars, oldSave.stars);
assert.deepEqual(migrated.completions, oldSave.completions);
assert.equal(migrated.totalFinishes, 8);
assert.equal(Core.championshipTier(migrated), 'PACIFIC CROWN', 'a crown won before the tour is kept');
// Times from when a gate counted from 16 m away are archived on every track, also where the
// route itself is the same: the width of the arches is part of the key.
for (const event of Core.EVENTS) {
  assert.notEqual(event.routeKey, Core.LEGACY.routeKeys[event.id], `${event.id} rule change`);
  assert.equal(migrated.bestTimes[event.id], undefined, `${event.id} record`);
  assert.equal(migrated.retiredTimes[event.id], oldSave.bestTimes[event.id], `${event.id} old time is archived`);
}
// The same goes for a save from the tour before the arches: its keys no longer match.
const tourSave = Core.sanitizeProfile({ version: 3, stars: { 'volcano-isle-loop': 3 }, completions: { 'volcano-isle-loop': 2 },
  bestTimes: { 'volcano-isle-loop': 63000 }, bestRoutes: { 'volcano-isle-loop': Core.LEGACY.routeKeys['volcano-isle-loop'] } });
assert.equal(tourSave.bestTimes['volcano-isle-loop'], undefined);
assert.equal(tourSave.retiredTimes['volcano-isle-loop'], 63000);
assert.equal(tourSave.stars['volcano-isle-loop'], 3, 'stars stay');
// A slower first run on a new route is a new record, and the save survives a reload.
const rerun = Core.recordResult(migrated, { eventId: 'open-sea-circuit', elapsedMs: 88000, placement: 1, finished: true });
assert.equal(rerun.newBest, true);
const reloaded = Core.sanitizeProfile(JSON.parse(JSON.stringify(rerun.profile)));
assert.deepEqual(reloaded, rerun.profile);
assert.equal(reloaded.bestTimes['open-sea-circuit'], 88000);
assert.equal(reloaded.retiredTimes['open-sea-circuit'], 61000);
// The next route change retires that record without any extra bookkeeping.
const stale = JSON.parse(JSON.stringify(rerun.profile));
stale.bestRoutes['open-sea-circuit'] = 'older-route';
assert.equal(Core.sanitizeProfile(stale).bestTimes['open-sea-circuit'], undefined);

// A beginner's old save keeps the five tracks that were always open.
const beginner = Core.sanitizeProfile({ version: 2, unlocked: ['open-sea-circuit'] });
for (const id of Core.LEGACY.alwaysOpen) assert(Core.isUnlocked(beginner, id));
assert.equal(Core.isUnlocked(beginner, 'pacific-crown-final'), false);
assert.equal(Core.championshipTier(beginner), 'QUALIFYING');

// Ghosts follow the same rule.
const samples = [[0, 0, 0, 0, 1, 1], [80, 1, 1, 0, 1, 1]];
const load = (eventId, extra) => Ghost.sanitizeGhost({ eventId, timeMs: 60000, samples, ...extra }, eventId,
  Core.getEvent(eventId).routeKey, Core.LEGACY.routeKeys[eventId]);
assert.equal(load('waikiki-offshore'), null, 'an old loop ghost never races on the new route');
assert.equal(load('volcano-isle-loop'), null, 'nor does a ghost that could cut past the gates');
const key = Core.getEvent('waikiki-offshore').routeKey;
assert(load('waikiki-offshore', { routeKey: key }));
assert.equal(Ghost.createRecording('waikiki-offshore', 80, key).routeKey, key);

// Corrupt or hostile saves never crash and never leave the valid range.
for (const junk of [null, 7, [], { unlocked: 'x' }, { version: 'x', stars: { 'open-sea-circuit': 'NaN' } }, { bestTier: 'EMPEROR' }, { unlocked: ['nope'], bestTimes: { nope: 1 } }]) {
  const p = Core.sanitizeProfile(junk);
  assert.equal(Core.totalStars(p), 0);
  assert.equal(Core.championshipTier(p), 'QUALIFYING');
}
for (let i = 0; i < 2000; i++) {
  const stars = {}, completions = {};
  Core.EVENTS.forEach((event, k) => { stars[event.id] = (i + k) % 5; completions[event.id] = (i >> k) & 1; });
  const p = Core.sanitizeProfile({ version: 3, stars, completions });
  assert(Core.totalStars(p) >= 0 && Core.totalStars(p) <= Core.MAX_STARS);
  assert(Core.TIERS.includes(Core.championshipTier(p)));
}

console.log('Championship tour, old-save migration and record keeping PASS');

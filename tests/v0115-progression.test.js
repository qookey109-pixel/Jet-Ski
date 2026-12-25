const assert = require('assert');
const Core = require('../src/game/progression-core.js');
const Race = require('../src/game/race-course.js');

// One tour: every track in one list, finale last.
const ids = Core.EVENTS.map(event => event.id);
assert.equal(Core.EVENTS[0].id, 'open-sea-circuit');
assert.equal(new Set(ids).size, ids.length);
assert.equal(Core.MAX_STARS, ids.length * 3);
assert.deepEqual(Core.EVENTS.filter(event => event.finale).map(event => event.id), [ids[ids.length - 1]]);
assert.equal(Core.getEvent('waikiki-offshore').worldMode, 'hawaii-coast');
assert.equal(Core.getEvent('qixingtan-bluewater').worldMode, 'taiwan-coast');
assert.deepEqual(new Set(Core.EVENTS.map(event => event.format)), new Set(['loop', 'sprint']), 'the tour mixes both formats');

const open = Core.buildCourse('open-sea-circuit');
assert.equal(open.checkpointRadiusM, 16);
assert(Race.routeLengthM(open) > 900 && Race.routeLengthM(open) < 1200, 'Open Sea is a larger loop than the original 735 m');

// Fallback layout of a coast track, without coastline data: starts at the anchor, stays rigid.
const anchor = { x: 100, z: -50 };
for (const heading of [0, 1, Math.PI / 2, -2.4]) {
  const course = Core.buildCourse('waikiki-offshore', anchor, heading);
  assert(Math.hypot(course.checkpoints[0].x - anchor.x, course.checkpoints[0].z - anchor.z) < 1e-9);
  const flat = Core.buildCourse('waikiki-offshore', { x: 0, z: 0 }, 0);
  assert(Math.abs(Race.routeLengthM(course) - Race.routeLengthM(flat)) < 1e-6);
}

// Unlocks: three stops open, one more for every track finished for the first time, the
// finale when all the others are finished.
let profile = Core.createProfile();
const stops = Core.EVENTS.filter(event => !event.finale);
const finale = Core.EVENTS[Core.EVENTS.length - 1];
assert.deepEqual(profile.unlocked, ids.slice(0, Core.OPEN_AT_START));
assert.equal(Core.recordResult(profile, { eventId: finale.id, elapsedMs: 1, placement: 1, finished: true }).starsEarned, 0, 'locked tracks record nothing');
stops.forEach((event, i) => {
  assert(Core.isUnlocked(profile, event.id), `${event.id} open when reached`);
  assert.equal(Core.isUnlocked(profile, finale.id), false);
  assert.equal(Core.tracksToUnlock(profile, finale.id), stops.length - i);
  const recorded = Core.recordResult(profile, { eventId: event.id, elapsedMs: 91000 + i, placement: 2, finished: true });
  const opened = stops[Core.OPEN_AT_START + i];
  assert.equal(recorded.unlockedEventId, opened ? opened.id : i === stops.length - 1 ? finale.id : null);
  assert.equal(recorded.newBest, true);
  assert.equal(recorded.starsEarned, 2);
  profile = recorded.profile;
  assert.equal(Core.nextEventId(profile, event.id), (stops[i + 1] || finale).id);
  const replay = Core.recordResult(profile, { eventId: event.id, elapsedMs: 95000 + i, placement: 1, finished: true });
  assert.equal(replay.unlockedEventId, null, 'a replay opens nothing');
  assert.equal(replay.newBest, false);
  assert.equal(replay.profile.bestTimes[event.id], 91000 + i);
  assert.equal(replay.profile.stars[event.id], 3);
});
assert.equal(Core.isUnlocked(profile, finale.id), true);
assert.equal(Core.campaignComplete(profile), false);
assert.equal(Core.nextEventId(profile, finale.id), null);
// The three open stops can be raced in any order.
const third = Core.recordResult(Core.createProfile(), { eventId: ids[2], elapsedMs: 90000, placement: 4, finished: true });
assert.equal(third.unlockedEventId, ids[3]);
assert.equal(Core.nextEventId(third.profile, ids[2]), ids[3]);

console.log('Tour progression regression PASS');


// A1: test the shared real coast loader separately from synthetic race flow.
const Coast = require('../src/real-world-coast.js');
async function coastReliability() {
  const now = 100000000;
  const site = { origin: { lat: 24, lon: 121 }, bounds: { south: 23.9, west: 120.9, north: 24.1, east: 121.1 } };
  const json = { elements: [{ id: 123, type: 'way', tags: { natural: 'coastline' }, geometry: [{ lat: 24, lon: 121 }, { lat: 24.01, lon: 121.01 }] }] };
  const stale = JSON.stringify({ savedAt: now - Coast.CACHE_FRESH_MS - 1, json });
  const fresh = JSON.stringify({ savedAt: now - 1, json });
  assert.equal(Coast.validatedCoastlines(json, site.origin).length, 1);
  assert.equal(Coast.validatedCoastlines({ ...json, remark: 'timeout' }, site.origin).length, 0);
  assert.equal(Coast.validatedCoastlines({ elements: [null] }, site.origin).length, 0);
  assert.equal(Coast.readCachedCoast('not-json', site.origin, now), null);
  assert.equal(Coast.readCachedCoast(JSON.stringify({ savedAt: now+1, json }), site.origin, now), null);
  assert.equal(Coast.readCachedCoast(stale, site.origin, now).fresh, false);
  let saved = fresh;
  const storage = { getItem: () => saved, setItem: (_, value) => { saved = value; } };
  const base = { site, endpoints: ['https://primary.invalid/?data=', 'https://secondary.invalid/?data='], cacheKey: 'test', storage, now: () => now, timeoutMs: 20 };
  let calls = 0;
  const cacheResult = await Coast.loadCoastData({ ...base, fetcher: async () => { calls++; throw Error('unexpected fetch'); } });
  assert(cacheResult.fromCache && cacheResult.fresh);
  assert.equal(calls, 0);
  saved = stale;
  const failover = await Coast.loadCoastData({ ...base, fetcher: async () => {
    calls++;
    return calls === 1 ? { ok: false, status: 503 } : { ok: true, json: async () => json };
  } });
  assert.equal(calls, 2);
  assert.equal(failover.endpoint, base.endpoints[1]);
  assert.equal(failover.fromCache, false);
  assert.equal(JSON.parse(saved).savedAt, now);
  saved = stale;
  calls = 0;
  const fallback = await Coast.loadCoastData({ ...base, fetcher: async () => { calls++; throw Error('offline'); } });
  assert.equal(calls, 2);
  assert(fallback.fromCache && !fallback.fresh);
  assert.deepStrictEqual(fallback.coastlines, failover.coastlines);
  assert.equal(saved, stale);
  saved = null;
  calls = 0;
  await assert.rejects(Coast.loadCoastData({ ...base, fetcher: async () => { calls++; return new Promise(() => {}); } }), /deadline/);
  assert.equal(calls, 2);
  assert.equal(saved, null);
  // Shared materials and geometries are disposed exactly once.
  let g = 0, m = 0, cleared = 0;
  const geometry = { dispose: () => g++ }, material = { dispose: () => m++ };
  Coast.disposeCoastVisuals({ traverse: fn => { fn({ geometry, material }); fn({ geometry, material: [material] }); }, clear: () => cleared++ });
  assert.deepStrictEqual([g, m, cleared], [1, 1, 1]);
  console.log('A1 real coast cache, bounded failover and geometry disposal PASS');
}
coastReliability().catch(error => { console.error(error); process.exitCode = 1; });

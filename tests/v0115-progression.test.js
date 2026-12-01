const assert = require('assert');
const Core = require('../src/game/progression-core.js');

assert.equal(Core.EVENTS.length >= 4, true);
assert.equal(Core.EVENTS[0].id, 'open-sea-circuit');
assert.equal(Core.EVENTS[1].worldMode, 'hawaii-coast');
assert.equal(Core.EVENTS[2].worldMode, 'taiwan-coast');

const open = Core.buildCourse('open-sea-circuit');
assert.equal(open.checkpoints.length, 8);
assert.equal(open.checkpoints[0].x, 0);
assert.equal(open.checkpoints[0].z, 115);
assert.equal(open.checkpointRadiusM, 16);
const openLength = open.checkpoints.reduce((sum, cp, i) => {
  const next = open.checkpoints[(i + 1) % open.checkpoints.length];
  return sum + Math.hypot(next.x - cp.x, next.z - cp.z);
}, 0);
assert(openLength > 700 && openLength < 780, 'Open Sea event should be a larger grand loop');

const anchor = { x: 100, z: -50 };
const north = Core.buildCourse('waikiki-offshore', anchor, 0);
assert.equal(north.checkpoints[0].x, anchor.x);
assert.equal(north.checkpoints[0].z, anchor.z);
assert(north.checkpoints.slice(1).every(cp => cp.z >= anchor.z - 1e-9));

const east = Core.buildCourse('qixingtan-bluewater', anchor, Math.PI / 2);
assert(east.checkpoints.slice(1).every(cp => cp.x >= anchor.x - 1e-9));

let profile = Core.createProfile();
assert.equal(Core.isUnlocked(profile, 'open-sea-circuit'), true);
assert.equal(Core.isUnlocked(profile, 'waikiki-offshore'), false);

let recorded = Core.recordResult(profile, {
  eventId: 'open-sea-circuit', elapsedMs: 91000, placement: 2, finished: true
});
profile = recorded.profile;
assert.equal(recorded.unlockedEventId, 'waikiki-offshore');
assert.equal(recorded.newBest, true);
assert.equal(recorded.starsEarned, 2);
assert.equal(profile.bestTimes['open-sea-circuit'], 91000);
assert.equal(profile.stars['open-sea-circuit'], 2);
assert.equal(Core.isUnlocked(profile, 'waikiki-offshore'), true);

recorded = Core.recordResult(profile, {
  eventId: 'open-sea-circuit', elapsedMs: 95000, placement: 1, finished: true
});
profile = recorded.profile;
assert.equal(recorded.newBest, false);
assert.equal(profile.bestTimes['open-sea-circuit'], 91000);
assert.equal(profile.stars['open-sea-circuit'], 3);

recorded = Core.recordResult(profile, {
  eventId: 'waikiki-offshore', elapsedMs: 103000, placement: 3, finished: true
});
profile = recorded.profile;
assert.equal(recorded.unlockedEventId, 'qixingtan-bluewater');
assert.equal(Core.nextEventId(profile, 'waikiki-offshore'), 'qixingtan-bluewater');

recorded = Core.recordResult(profile, {
  eventId: 'qixingtan-bluewater', elapsedMs: 111000, placement: 1, finished: true
});
profile = recorded.profile;
assert.equal(recorded.unlockedEventId, 'pacific-crown-final');
assert.equal(Core.isUnlocked(profile, 'pacific-crown-final'), true);
assert.equal(Core.campaignComplete(profile), false);
assert.equal(profile.totalFinishes, 4);

for (let i = 0; i < 20000; i++) {
  const heading = (i * 0.017) % (Math.PI * 2) - Math.PI;
  const a = { x: Math.sin(i * 0.013) * 10000, z: Math.cos(i * 0.011) * 10000 };
  const event = i % 2 ? Core.EVENTS[1] : Core.EVENTS[2];
  const course = Core.buildCourse(event, a, heading);
  const fx = Math.sin(heading), fz = Math.cos(heading);
  for (const cp of course.checkpoints) {
    assert(Number.isFinite(cp.x));
    assert(Number.isFinite(cp.z));
    const forwardDot = (cp.x - a.x) * fx + (cp.z - a.z) * fz;
    assert(forwardDot >= -1e-7);
  }
}

console.log('V0.11.5 progression regression PASS');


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

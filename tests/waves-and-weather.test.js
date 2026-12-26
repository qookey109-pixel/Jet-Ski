'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');

const Core = require('../src/game/conditions-core.js');
const Tour = require('../src/game/progression-core.js');
const Art = require('../src/rendering/art-direction-core.js');
const Save = require('../src/ui/save-recovery-core.js');
const { createFastIrregularHeightSampler } = require('../src/v0982-fast-ocean-sampler.js');

const box = { window: {} };
vm.runInNewContext(read('src/config.js'), box);
const seas = box.window.GAME_CONFIG.water.seaStates;

// Every choice exists, and every sea state has the same fields to blend between.
const fields = Object.keys(seas.normal).sort().join();
for (const [key, sea] of Object.entries(seas)) assert.equal(Object.keys(sea).sort().join(), fields, `${key} fields`);
for (const wave of Core.WAVES) if (wave.id !== 'track') assert(seas[wave.id], wave.id);
for (const event of Tour.EVENTS) assert(Core.SEA_NAMES[event.seaState], event.id);
for (const id of ['clear', 'rain', 'downpour', 'thunder', 'snow', 'blizzard']) assert(Core.WEATHER_BY_ID[id], id);

// Bad saved data falls back; a device that asks for less motion starts without flashes.
assert.deepEqual(Core.sanitize(null), { waves: 'track', freeWaves: 'normal', weather: 'clear', flash: true });
assert.deepEqual(Core.sanitize({ waves: '__proto__', weather: 7, flash: 'x' }, false), { waves: 'track', freeWaves: 'normal', weather: 'clear', flash: false });
assert.equal(Core.sanitize({ freeWaves: 'track' }).freeWaves, 'normal', 'Free Ride has no track size');
for (const id of Core.FREE_WAVES) assert.equal(Core.sanitize({ freeWaves: id }).freeWaves, id);
assert.deepEqual(Core.PLACES.map(place => place.id), ['open-sea', 'taiwan-coast', 'hawaii-coast', 'sun-moon-lake']);
assert.equal(Core.sanitize({ flash: true }, false).flash, true, 'the player overrides the device default');

// The chosen sizes really differ in height, in order.
function height(sea) {
  const sampler = createFastIrregularHeightSampler({ getSeaProfile: () => sea, getWorldOffset: () => ({ x: 0, y: 0 }) });
  let sum = 0;
  for (let i = 0; i < 4000; i++) sum += sampler.getHeight((i * 37) % 900, (i * 91) % 1100, i * 0.05) ** 2;
  return 4 * Math.sqrt(sum / 4000);
}
const heights = ['gentle', 'normal', 'rough', 'storm'].map(id => height(seas[id]));
for (let i = 1; i < heights.length; i++) assert(heights[i] > heights[i - 1] * 1.15, `wave heights ${heights}`);
const plain = Object.assign({}, seas.normal);
delete plain.swellScale;
assert.equal(height(plain), height(seas.normal), 'track waves keep their accepted height');

// Records: only the track's own waves count, stars always do.
for (const event of Tour.EVENTS) {
  assert(Core.countsForRecord(event, Core.seaStateFor(event, 'track')));
  assert(!Core.countsForRecord(event, Core.seaStateFor(event, 'storm')));
}
const opening = Tour.EVENTS[0].id;
const chosen = Tour.recordResult(Tour.createProfile(), { eventId: opening, elapsedMs: 50000, placement: 1, finished: true, recordEligible: false });
assert.equal(chosen.newBest, false);
assert.equal(chosen.profile.bestTimes[opening], undefined);
assert.equal(chosen.profile.stars[opening], 3);
assert.equal(chosen.profile.completions[opening], 1);
assert.equal(Tour.recordResult(chosen.profile, { eventId: opening, elapsedMs: 60000, placement: 2, finished: true }).newBest, true);

// Weather keeps gates readable on every track, blends with its palette, and allocates once.
const looks = [...Object.values(Art.PROFILES), ...Object.values(Art.EVENT_PROFILES)];
for (const look of looks) {
  assert.equal(Core.weatherProfile(look, 'clear'), look);
  for (const { id } of Core.WEATHERS.slice(1)) {
    const seen = Core.weatherProfile(look, id);
    assert.equal(Core.weatherProfile(look, id), seen);
    assert(seen.fogFar >= Core.MIN_FOG_FAR_M && seen.fogNear < seen.fogFar, `${id} fog`);
    assert(Object.values(seen).every(Number.isFinite));
  }
}
const storms = new Set(looks.map(look => Core.weatherProfile(look, 'thunder').horizon));
assert(storms.size > 5, 'tracks stay different in a storm');
for (const { id } of Core.WEATHERS) for (const level of ['low', 'medium', 'high', 'ultra']) {
  assert(Core.dropCount(id, level, true) <= Core.dropCount(id, level, false));
  assert(Core.dropCount(id, level, false) <= Core.MAX_DROPS);
}

// Photosensitivity: one rise and one fall per strike, no flicker, strikes seconds apart.
let turns = 0, rising = true, last = 0, peak = 0;
for (let t = 0; t <= 1.3; t += 0.005) {
  const v = Core.flashLevel(t);
  if (rising ? v < last - 1e-9 : v > last + 1e-9) { rising = !rising; turns++; }
  last = v; peak = Math.max(peak, v);
}
assert.equal(turns, 1);
assert(peak <= 1 && Core.FLASH_PEAK <= 0.35);
assert(Core.STRIKE_GAP_S[0] >= 5);

assert(Save.PREFERENCE_KEYS.includes(Core.STORAGE_KEY));
assert(/uSwellScale;/.test(read('src/v093-irregular-infinite-ocean.js')));
console.log('Waves and weather PASS', heights.map(h => h.toFixed(1) + ' m').join(' / '));

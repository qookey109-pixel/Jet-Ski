const assert = require('assert');
const Audio = require('../src/audio/audio-core.js');

assert.equal(Audio.VERSION, 'V0.11.16-T13');
assert.deepEqual(
  Audio.sanitizePreferences({ master: 2, music: -1, ambience: 0.5, effects: 9 }),
  { master: 1, music: 0, ambience: 0.5, effects: 1, engine: 1, weather: 0.5 }
);
assert.equal(Audio.sanitizePreferences({}).effects, Audio.DEFAULT_PREFS.effects);

const legacy = Audio.sanitizePreferences({ effects: 0, ambience: 0 });
assert.equal(legacy.engine, 0);
assert.equal(legacy.weather, 0);
assert.deepStrictEqual(Audio.sanitizePreferences(legacy), legacy);
assert.deepStrictEqual(Audio.sanitizePreferences({}), Audio.DEFAULT_PREFS);
const solo = prefs => Audio.computeMix({ phase: 'racing', speedRatio: 1, preferences: prefs });
const silentMotor = solo({ engine: 0, effects: 1, ambience: 1, weather: 0 });
assert(!silentMotor.motor && !silentMotor.engine && !silentMotor.weather);
assert(silentMotor.sfx && silentMotor.waterRush && silentMotor.ocean);
const silentCues = solo({ effects: 0, engine: 1, weather: 1, ambience: 0 });
assert(!silentCues.sfx && !silentCues.waterRush && !silentCues.wind && !silentCues.ocean);
assert(silentCues.motor && silentCues.engine && silentCues.weather);
for (let time = 0; time < 60; time += 0.1) {
  const levels = ['gentle', 'calm', 'normal', 'rough', 'storm'].map(sea => Audio.surfProfile(sea, time));
  assert(levels.every((v, i) => v.level > 0 && v.level < 1.7 && v.rate > 0.8 && v.rate < 1.2 &&
    (!i || v.level > levels[i-1].level && v.cutoff > levels[i-1].cutoff)));
}
assert.notEqual(Audio.surfProfile('normal', 0).level, Audio.surfProfile('normal', 2).level);
for (const cue of ['countdown','go','checkpoint','missed','lap','final-lap','finish']) {
  const duck = Audio.cueDuck(cue);
  assert(duck.music > 0 && duck.music < 1 && duck.background > 0 && duck.background < 1);
  assert(duck.hold > 0 && duck.hold < 0.6);
}
assert.equal(Audio.cueDuck('up'), null);
assert.equal(Audio.cueDuck('boost'), null);

const menu = Audio.computeMix({
  preferences: { master: 1, music: 1, ambience: 1, effects: 1 },
  worldMode: 'open-sea', eventId: 'open-sea-circuit', phase: 'menu',
  speedRatio: 0, boostActive: false
});
const race = Audio.computeMix({
  preferences: { master: 1, music: 1, ambience: 1, effects: 1 },
  worldMode: 'open-sea', eventId: 'open-sea-circuit', phase: 'racing',
  speedRatio: 1, boostActive: true
});
assert(race.wind > menu.wind);
assert(race.music > menu.music);
assert(race.engine > menu.engine);
assert(race.waterRush > menu.waterRush);
assert(race.effects > 0);
assert(race.intensity >= 1);

const idleEngine = Audio.engineProfile(0, 0, false);
const fastEngine = Audio.engineProfile(1, 1, false);
const boostEngine = Audio.engineProfile(1, 1, true);
assert(fastEngine.fundamentalHz > idleEngine.fundamentalHz);
assert(fastEngine.filterHz > idleEngine.filterHz);
assert(boostEngine.fundamentalHz > fastEngine.fundamentalHz);
assert(boostEngine.waterGain > fastEngine.waterGain);

for (const type of ['countdown','go','checkpoint','lap','final-lap','finish','boost']) {
  const cue = Audio.cueProfile(type);
  assert(Array.isArray(cue.tones) && cue.tones.length >= 1);
  assert(cue.duration > 0 && cue.gain > 0);
}

const hawaii = Audio.atmosphereProfile('hawaii-coast', 'waikiki-offshore');
const qix = Audio.atmosphereProfile('taiwan-coast', 'qixingtan-bluewater');
const final = Audio.atmosphereProfile('open-sea', 'pacific-crown-final');
assert(hawaii.warmth > qix.warmth);
assert(qix.wind > hawaii.wind);
assert.equal(final.tension, 1);

for (let i = 0; i < 20000; i++) {
  const mix = Audio.computeMix({
    preferences: {
      master: (i % 101) / 100,
      music: ((i * 3) % 101) / 100,
      ambience: ((i * 7) % 101) / 100,
      effects: ((i * 11) % 101) / 100
    },
    worldMode: ['open-sea','hawaii-coast','taiwan-coast','sun-moon-lake'][i % 4],
    eventId: i % 17 === 0 ? 'pacific-crown-final' : 'open-sea-circuit',
    phase: ['menu','preparing','countdown','racing','paused','finished','free-ride'][i % 7],
    speedRatio: (Math.sin(i * 0.013) + 1) * 0.5,
    boostActive: i % 11 === 0
  });
  for (const value of [
    mix.master,mix.wind,mix.ocean,mix.music,mix.effects,mix.engine,mix.waterRush,mix.sfx,
    mix.warmth,mix.tension,mix.intensity
  ]) assert(Number.isFinite(value) && value >= 0);
}

console.log('V0.11.16 T13 race audio regression PASS');

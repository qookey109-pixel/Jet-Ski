// Music data, sound bank and the pure mixing helpers.
const assert = require('assert');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const Score = require('../src/audio/score-core.js');
const Audio = require('../src/audio/audio-core.js');
const Bank = require('../src/audio/audio-bank.js');
const Progression = require('../src/game/progression-core.js');

const root = path.resolve(__dirname, '..');

// Every bank entry points inside the shipped file it names, and entries do not overlap.
let audioBytes = 0;
for (const kind of ['sfx', 'music']) {
  const bank = Bank[kind];
  const data = fs.readFileSync(path.join(root, bank.file));
  audioBytes += data.length;
  assert.equal(data.length, bank.bytes, `${kind}: file and table were built apart`);
  assert.equal(crypto.createHash('sha256').update(data).digest('hex').slice(0, 10), bank.version);
  let end = 0;
  for (const [name, row] of Object.entries(bank.sounds)) {
    assert(row[0] >= end && row[1] > 0, `${kind}/${name} overlaps the sound before it`);
    end = row[0] + row[1];
    assert(end < bank.seconds, `${kind}/${name} runs past the end`);
    if (row[3]) assert(row[1] >= 0.8, `${name}: loop too short`);
  }
}
assert(audioBytes < 520000, `audio grew to ${audioBytes} bytes`);

// The strips of the player, read from its source, so a renamed recording cannot go silent unnoticed.
global.window = global;
require('../src/audio/score-player.js');
const { STRIPS } = global.JETSKI_SCORE_PLAYER;
for (const [name, strip] of Object.entries(STRIPS)) {
  for (const sample of strip.samples || [name]) assert(Bank.music.sounds[sample], `${name}: no recording ${sample}`);
}

const events = (Progression.EVENTS || Progression.events || []).map(event => event.id);
assert(events.length >= 9, 'championship events not found');
const used = new Set();
for (const id of events) {
  const song = Score.songFor('racing', id);
  assert(Score.EVENT_SONG[id], `${id} has no song of its own`);
  used.add(song);
}
assert.equal(used.size, events.length, 'every track has its own song');
// Each live song has a complete, distinct recording matching its cache key.
assert.deepEqual(Object.keys(Bank.tracks).sort(), Object.keys(Score.SONGS).sort());
const versions = new Set();
for (const [id, meta] of Object.entries(Bank.tracks)) {
  const data = fs.readFileSync(path.join(root, 'assets/audio/tour', id + '.mp3'));
  assert.equal(data.length, meta.bytes);
  assert.equal(crypto.createHash('sha256').update(data).digest('hex').slice(0, 10), meta.version);
  assert(!versions.has(meta.version), id + ' duplicates another recording');
  versions.add(meta.version);
  assert.equal(meta.loop, !['win', 'done'].includes(id));
  if (used.has(id)) assert(meta.seconds >= 24 && data.length < 250000);
}
for (const id of ['rain', 'wind', 'sea', 'jet', 'rush', 'engineLow', 'engineHigh']) {
  assert(Bank.sfx.sounds[id][3], id + ' must loop');
}
for (const id of ['gate', 'finish', 'thunder', 'boost']) assert(Bank.sfx.sounds[id][1] > 0);
const crown = Score.compile(Score.songFor('racing', 'pacific-crown-final'));
const volcano = Score.compile(Score.songFor('racing', 'volcano-isle-loop'));
const phrases = piece => Object.values(piece.song.sections).map(s => s.mel).filter(Boolean);
assert(phrases(crown).length && phrases(crown).every(mel => !phrases(volcano).includes(mel)),
  'the championship final needs a melody distinct from the volcano course');
assert.equal(Score.songFor('menu', 'open-sea-circuit'), 'menu');
assert.equal(Score.songFor('countdown', 'glacier-drift'), 'grid');
assert.equal(Score.songFor('paused', 'glacier-drift'), 'glacier');
assert.equal(Score.songFor('racing', 'some-new-track'), 'surf');

for (const id of Object.keys(Score.SONGS)) {
  const piece = Score.compile(id);
  const song = piece.song;
  assert(song.level > 0 && song.level <= 1 && Number.isInteger(song.major), `${id}: level or key missing`);
  for (const section of Object.values(song.sections)) {
    const bars = section.chords.split(/\s+/).length;
    if (section.mel) assert.equal(section.mel.split('|').length, bars, `${id}: melody and chords differ in length`);
  }
  const step = Score.secondsPerStep(piece);
  if (piece.loopBar >= 0 && id !== 'grid') assert(piece.bars.length * 16 * step > 55, `${id} repeats too soon`);
  for (let bar = 0; bar < piece.bars.length; bar++) {
    for (const finalLap of [false, true]) {
      const notes = Score.notesInBar(piece, bar, { finalLap });
      assert(notes.length > 0 && notes.length < 110, `${id} bar ${bar}: ${notes.length} notes`);
      for (const note of notes) {
        const strip = STRIPS[note.inst];
        assert(strip, `${id} bar ${bar}: unknown instrument ${note.inst}`);
        assert(note.step >= 0 && note.step < 16 && note.vel > 0 && note.vel <= 1 && note.len > 0);
        assert.equal(note.midi != null, Boolean(strip.samples), `${id}: ${note.inst} pitch`);
        if (note.midi != null) {
          const near = Math.min(...strip.samples.map(name => Math.abs(Bank.music.sounds[name][2] - note.midi - (strip.shift || 0))));
          assert(near <= 9, `${id} bar ${bar}: ${note.inst} ${note.midi} is ${near.toFixed(1)} semitones from any recording`);
        }
      }
    }
  }
  // After the last bar a looping song goes on, a finish piece ends.
  const after = Score.barIndex(piece, piece.bars.length);
  if (song.loop < 0) assert.equal(after, -1);
  else assert.equal(after, piece.loopBar);
  assert(Score.secondsPerStep(piece, { finalLap: true }) < step, 'the final lap is faster');
}
assert.throws(() => Score.parseMelody('C4:8'), /8 steps/);
assert.equal(Score.noteToMidi('A4'), 69);

// Race cues move into the key of the song by the shorter way.
assert.deepEqual([0, 2, 5, 7, 10].map(Audio.cueShift), [0, 2, 5, -5, -2]);

// Engine: the low loop leads when idling, the high one at speed; both follow the same firing rate.
const idle = Audio.engineLayers(Audio.engineProfile(0, 0, false).fundamentalHz, 65, 170);
const fast = Audio.engineLayers(Audio.engineProfile(1, 1, true).fundamentalHz, 65, 170);
assert(idle.low > 0.99 && idle.high < 0.01 && fast.high > 0.99 && fast.low < 0.01);
assert(idle.lowRate > 0.7 && fast.highRate < 1.6);
for (let hz = 40; hz < 260; hz += 5) {
  const layer = Audio.engineLayers(hz, 65, 170);
  assert(Math.abs(layer.low ** 2 + layer.high ** 2 - 1) < 1e-9, 'equal-power crossfade');
}

// Rivals: facing +z, the right-hand side is -x.
const me = { x: 0, z: 0, yaw: 0, speed: 20 };
const rightSide = Audio.rivalVoice(me, { x: -10, z: 0, speed: 20 });
const ahead = Audio.rivalVoice(me, { x: 0, z: 12, speed: 10 });
const behind = Audio.rivalVoice(me, { x: 0, z: -12, speed: 10 });
assert(rightSide.pan > 0.8 && Audio.rivalVoice(me, { x: 10, z: 0, speed: 20 }).pan < -0.8);
assert(ahead.rate > 1 && behind.rate < 1, 'higher while closing in, lower once passed');
assert(ahead.gain > Audio.rivalVoice(me, { x: 0, z: 30, speed: 10 }).gain);
assert.equal(Audio.rivalVoice(me, { x: 0, z: 90, speed: 10 }).gain, 0);

console.log(`Audio score and bank PASS (${Object.keys(Score.SONGS).length} songs, ${audioBytes} audio bytes)`);

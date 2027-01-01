// Original music for the menu and the races, kept as note data. Pure: no Web Audio, no game state.
// score-player.js plays it with the recorded instruments in assets/audio/music.mp3.
(function (root) {
  'use strict';

  const STEPS = 16;                       // steps in a bar (sixteenth notes)
  const PITCH = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  const CHORDS = {
    '': [0, 4, 7], m: [0, 3, 7], 5: [0, 7], 7: [0, 4, 7, 10], m7: [0, 3, 7, 10],
    maj7: [0, 4, 7, 11], m9: [0, 3, 7, 10, 14], 9: [0, 4, 7, 10, 14], sus: [0, 5, 7]
  };
  const HIT = { X: 1, x: 0.8, o: 0.55, '-': 0.36 };

  function noteToMidi(name) {
    const m = /^([A-G])([#b]?)(-?\d)$/.exec(name);
    if (!m) throw new Error('Bad note ' + name);
    return PITCH[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + (Number(m[3]) + 1) * 12;
  }

  function parseChord(name) {
    const m = /^([A-G])([#b]?)(.*)$/.exec(name);
    if (!m || !CHORDS[m[3]]) throw new Error('Bad chord ' + name);
    return { pc: (PITCH[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + 12) % 12, tones: CHORDS[m[3]] };
  }

  // "E5:3 G5:1 r:4 | ..." -> [{ step, midi, len }]; every bar has to add up to 16 steps.
  function parseMelody(text) {
    const notes = [];
    text.split('|').forEach((bar, index) => {
      let step = 0;
      for (const token of bar.trim().split(/\s+/)) {
        const [name, len] = token.split(':');
        if (name !== 'r') notes.push({ step: index * STEPS + step, midi: noteToMidi(name), len: Number(len) });
        step += Number(len);
      }
      if (step !== STEPS) throw new Error('Bar ' + (index + 1) + ' has ' + step + ' steps: ' + bar.trim());
    });
    return notes;
  }

  // Chord tones placed upwards from `low`, so neighbouring chords stay close together.
  function voicing(chord, low, count) {
    const out = [];
    for (let midi = low; out.length < count && midi < low + 24; midi++) {
      if (chord.tones.some(tone => (chord.pc + tone) % 12 === midi % 12)) out.push(midi);
    }
    return out;
  }

  function bassNote(chord, low) {
    let midi = low + ((chord.pc - low) % 12 + 12) % 12;
    return midi;
  }

  // ------------------------------------------------------------------ grooves (one bar each, two when 32 long)
  const DRUMS = {
    crown: { kick: 'X..x..x.X...x.x.', snare: '....X.......X...', ride: 'x.o.x.o.x.o.x.o.', tomlo: 'x.....o.........', open: '..........x...x.' },
    beach: { kick: 'x.....x.x.......', stick: '....x.......x...', shaker: 'x-o-x-o-x-o-x-o-', conga: '..o...x...o..xo.', tumba: '.......x........' },
    surf: { kick: 'X.......X.x.....', snare: '....X.x.....X...', ride: 'x.o.x.o.x.o.x.o.', tamb: '....o.......o...' },
    surfBig: { kick: 'X.......X.x.....', snare: '....X.x.....X...', open: '..x...x...x...x.', hat: 'x.......x.......', tamb: '-.o.-.o.-.o.-.o.' },
    soca: { kick: 'X...X...X...X...', snare: '...o..x....o..x.', hat: '..x...x...x...x.', shaker: 'x-o-x-o-x-o-x-o-', conga: 'x..o..x...o.x...', tumba: '........x.....x.' },
    funk: { kick: 'X..x..x...X..x..', snare: '....X.......X...', ghost: '.x.....x.x.....x', hat: 'x.ooxoo.x.ooxoo.', open: '..............x.', clap: '............o...' },
    funkBig: { kick: 'X..x..x...X..x..', snare: '....X.......X...', ghost: '.x.....x.x.....x', open: '..x...x...x...x.', hat: 'x...x...x...x...', tamb: 'o.-.o.-.o.-.o.-.', clap: '....o.......o...' },
    jungle: { kick: 'X.....x...x.....', conga: 'x.ox.ox.x.ox..xo', tumba: '....x..x....x..x', slap: '..x.....x....o..', shaker: 'x-o-x-o-x-o-x-o-', clave: 'x..x...x..x.x...', stick: '....x.......x...' },
    jungleBig: { kick: 'X...X...X...X...', snare: '....x.......x...', conga: 'x.ox.ox.x.ox..xo', tumba: '....x..x....x..x', slap: '..x.....x....o..', shaker: 'x-o-x-o-x-o-x-o-', tomlo: 'x.....x.........', tomhi: '..........x..x..' },
    rock: { kick: 'X.x...X.X.x...x.', snare: '....X.......X...', hat: 'x.x.x.x.x.x.x.x.' },
    rockBig: { kick: 'X.x.X.x.X.x.X.x.', snare: '....X.......X...', open: 'x...x...x...x...', ride: '..o...o...o...o.', tamb: '..o...o...o...o.' },
    ice: { kick: 'X.....x...x.....', snare: '........X.......', hat: 'x.o.x.oox.o.x.oo', tamb: '....-.......-...', stick: '......o.......o.' },
    iceBig: { kick: 'X..x..x.X..x..x.', snare: '....X.......X...', hat: 'x.o.x.o.x.o.x.o.', open: '..............x.', tamb: 'o.-.o.-.o.-.o.-.' },
    disco: { kick: 'X...X...X...X...', snare: '....x.......x...', clap: '....x.......x...', open: '..x...x...x...x.', hat: 'x..ox..ox..ox..o' },
    light: { kick: 'x.......x.......', shaker: 'x-o-x-o-x-o-x-o-', stick: '....o.......o..o' },
    pulse: { tomlo: 'x...o...x...o...', hat2: 'x.o.x.o.x.o.x.o.' }
  };
  const FILL = { kick: 'X...x...x...X...', snare: 'x.xx....x...xxXX', tomhi: '....x.xx........', tomlo: '........x.xx....' };

  const BASS = {
    beach: 'R.....r.5...3...', drive: 'R.R.R.R.R.R.5.a.', soca: 'R..R..5.R..R..5.', funk: 'R..r..8...R.7.a.',
    jungle: 'R.....R.8..5..r.', rock: 'R.R.R.R.R.R.R.R.', ice: 'R.......r.R...5.', disco: 'R.8.R.8.R.8.R.8.', hold: 'R...............'
  };
  const COMP = {
    offbeat: '..x...x...x...x.', beach: '..x..x....x..x..', funk: 'x.-xo.x.-x.xo.x.', skank: '....x.......x...', pop: 'x..x..x...x..x..',
    long: 'X...............', half: 'X.......X.......'
  };
  const RIFF = { chug: 'P..ccc..P..cccc.', hits: 'P.....P.....P...', gallop: 'P.ccc.ccc.ccP...' };
  const ARP = { up: '0.1.2.3.2.1.2.1.', roll: '0.2.1.2.3.2.1.2.', tide: '0...2...1...3...', sparkle: '..3...2...3...1.' };

  // ------------------------------------------------------------------ songs
  // form: the section order; the player loops from `loop` after the last one.
  // major: pitch class of the (relative) major key, so race cues can follow it. level: trim that brings
  // every song to the same measured loudness (-16 LUFS before the music slider).
  const SONGS = {
    menu: {
      title: 'Harbour Morning', major: 0, level: 0.71, bpm: 104, loop: 1, form: ['I', 'A', 'B', 'A2', 'B'],
      sections: {
        I: { chords: 'Cmaj7 Am7 Fmaj7 G', drums: 'light', bass: 'hold', comp: ['chank', 'beach', 60, 3], arp: ['bell', 'tide', 72] },
        A: { chords: 'Cmaj7 Am7 Fmaj7 G Cmaj7 Em7 Fmaj7 G7', drums: 'beach', bass: 'beach', comp: ['chank', 'beach', 60, 3], lead: 'pan',
          mel: 'E5:3 G5:3 C6:4 B5:2 G5:4 | A5:6 G5:2 E5:8 | F5:3 A5:3 C6:4 A5:2 F5:4 | G5:6 D5:2 G5:8 | E5:3 G5:3 C6:4 D6:2 E6:4 | D6:6 B5:2 G5:8 | A5:3 G5:3 F5:4 E5:2 F5:4 | D5:6 F5:2 G5:4 r:4' },
        A2: { chords: 'Cmaj7 Am7 Fmaj7 G Cmaj7 Em7 Fmaj7 G7', drums: 'beach', bass: 'beach', comp: ['chank', 'beach', 60, 3], lead: 'lead', arp: ['bell', 'sparkle', 72],
          mel: 'E5:3 G5:3 C6:4 B5:2 G5:4 | A5:6 G5:2 E5:8 | F5:3 A5:3 C6:4 A5:2 F5:4 | G5:6 D5:2 G5:8 | E5:3 G5:3 C6:4 D6:2 E6:4 | D6:6 B5:2 G5:8 | A5:3 G5:3 F5:4 E5:2 F5:4 | D5:6 F5:2 G5:4 r:4' },
        B: { chords: 'Fmaj7 G Em7 Am7 Dm7 G Cmaj7 C', drums: 'light', bass: 'beach', pad: 57, arp: ['bell', 'up', 72], lead: 'pan',
          mel: 'C6:8 A5:8 | B5:8 G5:8 | r:4 G5:4 B5:4 E6:4 | C6:12 r:4 | D6:8 A5:8 | B5:6 A5:2 G5:8 | E5:4 G5:4 C6:8 | r:16' }
      }
    },
    surf: {
      title: 'Blue Swell', major: 7, level: 0.57, bpm: 156, loop: 0, form: ['A', 'B', 'C', 'A2', 'B', 'B2'],
      sections: {
        A: { chords: 'Em Em G G Am Am B7 B7', drums: 'surf', bass: 'drive', comp: ['chank', 'offbeat', 59, 3], lead: 'lead',
          mel: 'E5:2 E5:2 G5:2 E5:2 B5:4 A5:2 G5:2 | E5:2 E5:2 G5:2 A5:2 G5:4 E5:4 | G5:2 G5:2 B5:2 G5:2 D6:4 B5:2 A5:2 | G5:2 A5:2 B5:2 A5:2 G5:8 | A5:2 A5:2 C6:2 A5:2 E6:4 D6:2 C6:2 | A5:2 B5:2 C6:2 B5:2 A5:4 C6:4 | B5:2 B5:2 D#6:2 B5:2 F#6:4 E6:2 D#6:2 | B5:4 A5:4 F#5:4 D#5:4' },
        A2: { chords: 'Em Em G G Am Am B7 B7', drums: 'surfBig', bass: 'drive', comp: ['chank', 'offbeat', 59, 3], lead: 'lead', hits: 'horn',
          mel: 'E5:2 E5:2 G5:2 E5:2 B5:4 A5:2 G5:2 | E5:2 E5:2 G5:2 A5:2 G5:4 E5:4 | G5:2 G5:2 B5:2 G5:2 D6:4 B5:2 A5:2 | G5:2 A5:2 B5:2 A5:2 G5:8 | A5:2 A5:2 C6:2 A5:2 E6:4 D6:2 C6:2 | A5:2 B5:2 C6:2 B5:2 A5:4 C6:4 | B5:2 B5:2 D#6:2 B5:2 F#6:4 E6:2 D#6:2 | B5:4 A5:4 F#5:4 D#5:4' },
        B: { chords: 'C D G Em C D G D7', drums: 'surfBig', bass: 'drive', comp: ['chank', 'offbeat', 60, 3], lead: 'pan',
          mel: 'E6:6 D6:2 C6:4 G5:4 | F#6:6 E6:2 D6:4 A5:4 | G6:4 F#6:2 D6:2 B5:4 D6:4 | E6:8 r:2 D6:2 E6:4 | E6:6 D6:2 C6:4 E6:4 | D6:4 F#6:4 A6:4 F#6:4 | G6:12 r:4 | r:8 D6:2 E6:2 F#6:4' },
        B2: { chords: 'C D G Em C D G D7', drums: 'surfBig', bass: 'drive', comp: ['chank', 'offbeat', 60, 3], lead: 'horn',
          mel: 'E5:6 D5:2 C5:4 G4:4 | F#5:6 E5:2 D5:4 A4:4 | G5:4 F#5:2 D5:2 B4:4 D5:4 | E5:8 r:2 D5:2 E5:4 | E5:6 D5:2 C5:4 E5:4 | D5:4 F#5:4 A5:4 F#5:4 | G5:12 r:4 | r:8 D5:2 E5:2 F#5:4' },
        C: { chords: 'Am C G D Am C B7 B7', drums: 'light', bass: 'hold', pad: 57, arp: ['bell', 'roll', 72], lead: 'lead',
          mel: 'E5:8 C5:8 | G5:8 E5:8 | D5:12 r:4 | A5:4 F#5:4 D5:8 | E5:8 C6:8 | B5:4 G5:4 E5:8 | D#5:4 F#5:4 A5:4 B5:4 | r:16' }
      }
    },
    lagoon: {
      title: 'Lagoon Parade', major: 5, level: 0.54, bpm: 134, loop: 0, form: ['A', 'B', 'A2', 'C', 'A', 'B'],
      sections: {
        A: { chords: 'F Bb C F Dm Bb C C7', drums: 'soca', bass: 'soca', comp: ['chank', 'offbeat', 60, 3], lead: 'pan',
          mel: 'C6:3 A5:3 C6:2 F6:4 C6:4 | D6:3 Bb5:3 D6:2 F6:4 D6:4 | E6:3 C6:3 E6:2 G6:4 E6:4 | F6:6 C6:2 A5:4 r:4 | A5:3 D6:3 F6:2 E6:4 D6:4 | D6:3 C6:3 Bb5:2 D6:8 | C6:3 D6:3 E6:2 G6:4 E6:4 | C6:6 Bb5:2 G5:4 C6:4' },
        A2: { chords: 'F Bb C F Dm Bb C C7', drums: 'soca', bass: 'soca', comp: ['chank', 'offbeat', 60, 3], lead: 'pan', hits: 'horn', arp: ['wood', 'up', 65],
          mel: 'C6:3 A5:3 C6:2 F6:4 C6:4 | D6:3 Bb5:3 D6:2 F6:4 D6:4 | E6:3 C6:3 E6:2 G6:4 E6:4 | F6:6 C6:2 A5:4 r:4 | A5:3 D6:3 F6:2 E6:4 D6:4 | D6:3 C6:3 Bb5:2 D6:8 | C6:3 D6:3 E6:2 G6:4 E6:4 | C6:6 Bb5:2 G5:4 C6:4' },
        B: { chords: 'Bb C Am Dm Bb C F F', drums: 'soca', bass: 'soca', comp: ['chank', 'pop', 60, 3], lead: 'horn',
          mel: 'D5:6 F5:2 F5:8 | E5:6 G5:2 G5:8 | E5:3 C5:3 E5:2 A5:8 | A5:3 G5:3 F5:2 D5:8 | D5:4 F5:4 Bb5:4 A5:4 | G5:4 E5:4 C5:4 E5:4 | F5:12 r:4 | r:16' },
        C: { chords: 'Dm Bb F C Dm Bb C C', drums: 'light', bass: 'beach', pad: 57, arp: ['wood', 'roll', 65], lead: 'lead',
          mel: 'A5:8 F5:8 | D6:8 Bb5:8 | A5:4 C6:4 F5:8 | G5:12 r:4 | A5:8 D6:8 | F6:4 D6:4 Bb5:8 | C6:4 E6:4 G5:8 | r:16' }
      }
    },
    harbor: {
      title: 'Neon Quay', major: 5, level: 0.55, bpm: 122, swing: 0.10, loop: 0, form: ['A', 'B', 'A2', 'C', 'B'],
      sections: {
        A: { chords: 'Dm7 G7 Dm7 G7 Dm7 G7 Dm7 G7', drums: 'funk', bass: 'funk', comp: ['chank', 'funk', 60, 3], lead: 'horn',
          mel: 'r:2 D5:1 r:1 F5:2 D5:1 r:1 A5:3 G5:1 F5:2 r:2 | G5:3 F5:1 D5:2 r:10 | r:2 D5:1 r:1 F5:2 D5:1 r:1 C6:3 A5:1 G5:2 r:2 | A5:2 G5:2 F5:2 G5:4 r:6 | r:2 D5:1 r:1 F5:2 D5:1 r:1 A5:3 G5:1 F5:2 r:2 | G5:3 F5:1 D5:2 r:10 | r:2 D5:1 r:1 F5:2 G5:1 r:1 A5:2 C6:2 D6:4 | r:16' },
        A2: { chords: 'Dm7 G7 Dm7 G7 Dm7 G7 Dm7 G7', drums: 'funkBig', bass: 'funk', comp: ['chank', 'funk', 60, 3], lead: 'lead',
          mel: 'A5:4 F5:2 G5:2 A5:2 C6:2 A5:4 | B5:6 G5:2 D5:8 | A5:4 F5:2 G5:2 A5:2 C6:2 D6:4 | F6:4 D6:4 B5:8 | D6:3 C6:1 A5:4 C6:3 A5:1 G5:4 | B5:3 A5:1 G5:4 F5:8 | D5:2 F5:2 G5:2 A5:2 C6:4 D6:4 | r:16' },
        B: { chords: 'Bb C Dm7 Dm7 Bb C F A7', drums: 'funkBig', bass: 'disco', comp: ['chank', 'pop', 60, 3], pad: 57, lead: 'pan',
          mel: 'D6:4 C6:2 Bb5:2 F5:4 Bb5:4 | E6:4 D6:2 C6:2 G5:4 C6:4 | F6:6 E6:2 D6:8 | r:4 A5:2 C6:2 D6:4 r:4 | D6:4 C6:2 Bb5:2 D6:4 F6:4 | E6:4 C6:4 G5:4 E6:4 | F6:4 E6:4 C6:4 A5:4 | E6:6 C#6:2 A5:8' },
        C: { chords: 'Gm7 C7 F Bb Gm7 A7 Dm7 Dm7', drums: 'light', bass: 'funk', pad: 55, arp: ['bell', 'up', 72], lead: 'horn',
          mel: 'D5:6 Bb4:2 G4:8 | E5:6 C5:2 G4:8 | A4:4 C5:4 F5:8 | D5:12 r:4 | Bb4:4 D5:4 G5:8 | E5:4 C#5:4 A4:8 | D5:12 r:4 | r:16' }
      }
    },
    jungle: {
      title: 'Green Canyon', major: 0, level: 0.53, bpm: 138, loop: 0, form: ['A', 'B', 'A2', 'C', 'B'],
      sections: {
        A: { chords: 'Am Am F G Am Am F E7', drums: 'jungle', bass: 'jungle', arp: ['wood', 'roll', 57], lead: 'wood',
          mel: 'A5:2 C6:2 r:2 E6:2 D6:2 C6:2 A5:4 | G5:2 A5:2 r:2 C6:2 A5:8 | F5:2 A5:2 r:2 C6:2 D6:2 C6:2 A5:4 | G5:2 B5:2 r:2 D6:2 B5:8 | A5:2 C6:2 r:2 E6:2 G6:2 E6:2 D6:4 | C6:2 A5:2 r:2 C6:2 E6:8 | F6:2 E6:2 C6:2 A5:2 C6:4 A5:4 | E5:2 G#5:2 B5:2 D6:2 E6:8' },
        A2: { chords: 'Am Am F G Am Am F E7', drums: 'jungleBig', bass: 'jungle', arp: ['wood', 'roll', 57], comp: ['chank', 'offbeat', 57, 3], lead: 'pan',
          mel: 'A5:2 C6:2 r:2 E6:2 D6:2 C6:2 A5:4 | G5:2 A5:2 r:2 C6:2 A5:8 | F5:2 A5:2 r:2 C6:2 D6:2 C6:2 A5:4 | G5:2 B5:2 r:2 D6:2 B5:8 | A5:2 C6:2 r:2 E6:2 G6:2 E6:2 D6:4 | C6:2 A5:2 r:2 C6:2 E6:8 | F6:2 E6:2 C6:2 A5:2 C6:4 A5:4 | E5:2 G#5:2 B5:2 D6:2 E6:8' },
        B: { chords: 'Dm Am Dm E7 Dm Am F E7', drums: 'jungleBig', bass: 'drive', comp: ['chank', 'offbeat', 57, 3], arp: ['wood', 'up', 62], lead: 'horn',
          mel: 'D5:6 F5:2 A5:8 | C5:6 E5:2 A5:8 | F5:6 E5:2 D5:4 F5:4 | E5:8 G#5:8 | A5:6 F5:2 D5:8 | E5:6 C5:2 A4:8 | F5:4 A5:4 C6:4 A5:4 | B5:12 r:4' },
        C: { chords: 'Am Am F F Dm Dm E7 E7', drums: 'jungle', bass: 'hold', pad: 57, arp: ['bell', 'roll', 72], lead: 'lead',
          mel: 'E5:12 r:4 | C6:8 B5:8 | A5:12 r:4 | r:4 A5:4 C6:4 F6:4 | D6:12 r:4 | A5:8 F5:8 | E5:4 G#5:4 B5:4 D6:4 | r:16' }
      }
    },
    volcano: {
      title: 'Magma Line', major: 7, level: 0.49, bpm: 162, loop: 0, form: ['A', 'B', 'A2', 'C', 'B2'],
      sections: {
        A: { chords: 'Em C D Em Em C D B7', drums: 'rock', bass: 'rock', riff: 'chug', lead: 'lead',
          mel: 'E5:4 G5:2 A5:2 B5:6 A5:2 | G5:4 E5:4 C6:4 B5:4 | A5:4 F#5:4 D6:4 C6:4 | B5:12 r:4 | E6:4 D6:2 B5:2 G5:6 A5:2 | B5:4 G5:4 E6:4 D6:4 | C6:4 A5:4 F#5:4 A5:4 | B5:8 D#6:4 F#6:4' },
        A2: { chords: 'Em C D Em Em C D B7', drums: 'rockBig', bass: 'rock', riff: 'gallop', lead: 'horn',
          mel: 'E5:4 G5:2 A5:2 B5:6 A5:2 | G5:4 E5:4 C6:4 B5:4 | A5:4 F#5:4 D6:4 C6:4 | B5:12 r:4 | E5:4 D5:2 B4:2 G5:6 A5:2 | B5:4 G5:4 E5:4 D5:4 | C5:4 A5:4 F#5:4 A5:4 | B5:8 D#5:4 F#5:4' },
        B: { chords: 'Am D G C Am B7 Em Em', drums: 'rockBig', bass: 'rock', riff: 'hits', comp: ['chank', 'offbeat', 59, 3], lead: 'horn',
          mel: 'C5:6 B4:2 A4:8 | D5:6 C5:2 A4:8 | B4:6 A4:2 G4:4 B4:4 | E5:8 C5:8 | C5:6 B4:2 A4:4 E5:4 | B4:6 C5:2 D#5:8 | E5:16 | r:8 B4:2 D5:2 E5:4' },
        B2: { chords: 'Am D G C Am B7 Em Em', drums: 'rockBig', bass: 'rock', riff: 'hits', comp: ['chank', 'offbeat', 59, 3], lead: 'lead', hits: 'horn',
          mel: 'C6:6 B5:2 A5:8 | D6:6 C6:2 A5:8 | B5:6 A5:2 G5:4 B5:4 | E6:8 C6:8 | C6:6 B5:2 A5:4 E5:4 | B5:6 C6:2 D#6:8 | E6:16 | r:8 B5:2 D6:2 E6:4' },
        C: { chords: 'Em Em C C Am Am B7 B7', drums: 'pulse', bass: 'rock', pad: 55, arp: ['bell', 'tide', 76], lead: 'horn',
          mel: 'B4:12 r:4 | G4:8 B4:8 | C5:12 r:4 | E5:8 G5:8 | A5:8 E5:8 | C5:8 A4:8 | B4:4 D#5:4 F#5:4 A5:4 | r:16' }
      }
    },
    glacier: {
      title: 'Blue Ice', major: 2, level: 0.51, bpm: 144, loop: 0, form: ['A', 'B', 'A2', 'C', 'B'],
      sections: {
        A: { chords: 'Bm7 Gmaj7 D A Bm7 Gmaj7 Em7 F#m7', drums: 'ice', bass: 'ice', pad: 57, comp: ['chank', 'skank', 62, 3], lead: 'bell',
          mel: 'F#6:6 D6:2 B5:8 | D6:6 B5:2 A5:8 | A5:4 D6:4 F#6:8 | E6:12 r:4 | F#6:4 G6:2 F#6:2 D6:8 | B5:4 D6:4 G6:8 | E6:4 G6:4 F#6:4 E6:4 | C#6:12 r:4' },
        A2: { chords: 'Bm7 Gmaj7 D A Bm7 Gmaj7 Em7 F#m7', drums: 'iceBig', bass: 'drive', pad: 57, arp: ['bell', 'roll', 74], comp: ['chank', 'pop', 62, 3], lead: 'lead',
          mel: 'F#5:6 D5:2 B5:8 | D6:6 B5:2 A5:8 | A5:4 D6:4 F#6:8 | E6:12 r:4 | F#6:4 G6:2 F#6:2 D6:8 | B5:4 D6:4 G6:8 | E6:4 G6:4 F#6:4 E6:4 | C#6:12 r:4' },
        B: { chords: 'Gmaj7 A Bm7 F#m7 Gmaj7 A D D', drums: 'iceBig', bass: 'drive', pad: 57, arp: ['bell', 'up', 74], lead: 'horn',
          mel: 'B4:6 D5:2 G5:8 | A5:6 G5:2 E5:8 | F#5:6 E5:2 D5:8 | C#5:8 A4:8 | B4:4 D5:4 G5:4 B5:4 | A5:4 E5:4 C#5:4 E5:4 | F#5:16 | r:16' },
        C: { chords: 'Em7 Gmaj7 D A Em7 Gmaj7 A A', drums: 'light', bass: 'hold', pad: 55, arp: ['bell', 'roll', 74], lead: 'pan',
          mel: 'G5:8 B5:8 | D6:8 B5:8 | A5:8 F#5:8 | E5:12 r:4 | G5:4 B5:4 E6:8 | D6:8 B5:8 | C#6:4 E6:4 A5:8 | r:16' }
      }
    },
    sunset: {
      title: 'Last Light', major: 7, level: 0.52, bpm: 120, loop: 0, form: ['A', 'B', 'A2', 'C', 'B'],
      sections: {
        A: { chords: 'Cmaj7 D Bm7 Em7 Cmaj7 D G G7', drums: 'disco', bass: 'disco', comp: ['chank', 'funk', 60, 3], pad: 57, lead: 'pan',
          mel: 'B5:3 G5:3 E6:6 D6:4 | A5:3 F#5:3 D6:6 C6:4 | D6:3 B5:3 F#5:4 A5:2 B5:4 | B5:6 G5:2 E5:8 | E6:3 D6:3 B5:2 G5:4 B5:4 | A5:3 B5:3 D6:2 F#6:8 | G6:6 D6:2 B5:8 | r:4 D6:4 F6:4 D6:4' },
        A2: { chords: 'Cmaj7 D Bm7 Em7 Cmaj7 D G G7', drums: 'disco', bass: 'disco', comp: ['chank', 'funk', 60, 3], pad: 57, lead: 'lead', arp: ['bell', 'sparkle', 72],
          mel: 'B5:3 G5:3 E6:6 D6:4 | A5:3 F#5:3 D6:6 C6:4 | D6:3 B5:3 F#5:4 A5:2 B5:4 | B5:6 G5:2 E5:8 | E6:3 D6:3 B5:2 G5:4 B5:4 | A5:3 B5:3 D6:2 F#6:8 | G6:6 D6:2 B5:8 | r:4 D6:4 F6:4 D6:4' },
        B: { chords: 'Am7 D Bm7 E7 Am7 D G G', drums: 'disco', bass: 'disco', comp: ['chank', 'pop', 60, 3], pad: 57, lead: 'horn',
          mel: 'C5:4 E5:4 A5:6 G5:2 | F#5:4 D5:4 A4:8 | D5:4 F#5:4 A5:6 F#5:2 | G#5:8 E5:8 | A5:4 G5:4 E5:4 C5:4 | D5:4 F#5:4 A5:4 C6:4 | B5:12 r:4 | r:16' },
        C: { chords: 'Em7 Cmaj7 G D Em7 Cmaj7 D D7', drums: 'light', bass: 'beach', pad: 55, arp: ['bell', 'up', 72], lead: 'lead',
          mel: 'G5:8 B5:8 | E5:12 r:4 | D5:4 G5:4 B5:8 | A5:12 r:4 | G5:8 E6:8 | B5:8 G5:8 | A5:4 D6:4 F#5:8 | r:16' }
      }
    },
    bluewater: {
      title: 'Seven Star Water', major: 0, level: 0.54, bpm: 146, loop: 0, form: ['A', 'B', 'A2', 'C', 'B'],
      sections: {
        A: { chords: 'C Am F G C Em Am G', drums: 'surf', bass: 'drive', comp: ['chank', 'offbeat', 60, 3], lead: 'pan',
          mel: 'E5:2 G5:2 A5:4 G5:2 E5:2 G5:4 | A5:2 C6:2 D6:4 C6:2 A5:2 C6:4 | D6:2 C6:2 A5:4 G5:2 A5:2 C6:4 | D6:12 r:4 | E6:2 D6:2 C6:4 A5:2 C6:2 D6:4 | E6:4 D6:2 E6:2 G5:8 | A5:2 C6:2 D6:2 E6:2 D6:4 C6:4 | D6:4 B5:4 G5:8' },
        A2: { chords: 'C Am F G C Em Am G', drums: 'surfBig', bass: 'drive', comp: ['chank', 'offbeat', 60, 3], arp: ['wood', 'roll', 60], lead: 'lead',
          mel: 'E5:2 G5:2 A5:4 G5:2 E5:2 G5:4 | A5:2 C6:2 D6:4 C6:2 A5:2 C6:4 | D6:2 C6:2 A5:4 G5:2 A5:2 C6:4 | D6:12 r:4 | E6:2 D6:2 C6:4 A5:2 C6:2 D6:4 | E6:4 D6:2 E6:2 G5:8 | A5:2 C6:2 D6:2 E6:2 D6:4 C6:4 | D6:4 B5:4 G5:8' },
        B: { chords: 'F G Em Am F G C C', drums: 'surfBig', bass: 'drive', comp: ['chank', 'pop', 60, 3], pad: 57, lead: 'horn',
          mel: 'C5:6 A4:2 F5:8 | D5:6 B4:2 G5:8 | E5:4 G5:4 E5:4 D5:4 | C5:6 D5:2 A4:8 | A4:4 C5:4 D5:4 C5:4 | D5:4 E5:4 G5:8 | E5:4 D5:4 C5:8 | r:16' },
        C: { chords: 'Am F C G Am F G G', drums: 'light', bass: 'hold', pad: 57, arp: ['bell', 'roll', 72], lead: 'pan',
          mel: 'E5:8 A5:8 | C6:8 A5:8 | G5:4 E5:4 G5:8 | D5:12 r:4 | A5:4 C6:4 E6:8 | D6:8 C6:8 | D6:4 G5:4 B5:8 | r:16' }
      }
    },
    // A four-note call in D, answered by guitar and steel pan. Leave the downbeat for GO.
    crown: {
      title: 'Beyond the Breakers', major: 2, level: 0.515, bpm: 160, loop: 0, form: ['A', 'B', 'C', 'D', 'B2', 'A2'],
      sections: {
        A: { chords: 'D A Bm7 G D F#m7 G A7', drums: 'crown', bass: 'drive', comp: ['chank', 'pop', 60, 3], lead: 'horn',
          mel: 'r:4 A4:2 D5:3 F#5:3 E5:4 | C#5:6 B4:2 A4:4 r:4 | r:2 A4:2 D5:3 F#5:3 B5:6 | A5:2 G5:4 D5:6 r:4 | r:4 A4:2 D5:3 F#5:3 A5:4 | F#5:2 A5:4 E5:2 C#5:6 r:2 | B4:2 D5:2 G5:4 F#5:2 E5:2 D5:4 | E5:8 r:4 A4:2 C#5:2' },
        B: { chords: 'Bm7 G D A Bm7 G Em7 A7', drums: 'iceBig', bass: 'drive', arp: ['wood', 'tide', 65], lead: 'lead',
          mel: 'B5:3 D6:3 F#6:4 E6:2 D6:4 | B5:4 G5:4 r:2 A5:2 B5:4 | A5:3 D6:3 F#6:4 A6:2 F#6:4 | E6:8 C#6:4 r:4 | B5:2 D6:2 F#6:4 E6:2 F#6:2 D6:4 | G6:6 F#6:2 D6:6 r:2 | E6:4 B5:4 G5:4 A5:2 B5:2 | C#6:6 B5:2 A5:4 r:4' },
        C: { chords: 'G A F#m7 Bm7 G A D D7', drums: 'soca', bass: 'soca', comp: ['chank', 'offbeat', 60, 3], lead: 'pan',
          mel: 'B5:3 D6:3 G6:4 F#6:2 D6:4 | E6:6 C#6:2 A5:4 r:4 | A5:3 C#6:3 E6:4 C#6:2 A5:4 | F#5:4 B5:4 D6:6 r:2 | B5:3 D6:3 G6:4 A6:2 G6:4 | E6:2 C#6:2 A5:4 C#6:4 E6:4 | F#6:6 E6:2 D6:8 | C6:4 A5:4 r:8' },
        D: { chords: 'Gmaj7 D Em7 Bm7 Gmaj7 D Esus A7', drums: 'pulse', bass: 'hold', pad: 57, arp: ['bell', 'tide', 72], lead: 'horn',
          mel: 'B4:8 r:8 | A4:6 D5:2 F#5:8 | E5:12 r:4 | D5:8 B4:4 r:4 | B4:4 D5:4 G5:8 | F#5:8 D5:8 | E5:4 B4:4 E5:4 A5:4 | G5:4 E5:4 r:8' },
        B2: { chords: 'Bm7 G D A Bm7 G Em7 A7', drums: 'crown', bass: 'drive', hits: 'horn', lead: 'lead',
          mel: 'B5:3 D6:3 F#6:4 E6:2 D6:4 | B5:4 G5:4 A5:2 B5:2 D6:4 | A5:3 D6:3 F#6:4 A6:2 F#6:4 | E6:6 C#6:2 A5:4 r:4 | F#6:4 D6:4 B5:4 A5:4 | B5:2 D6:2 G6:6 F#6:2 D6:4 | E6:6 D6:2 B5:4 G5:4 | A5:4 C#6:4 E6:6 r:2' },
        A2: { chords: 'D A Bm7 G D A G A7', drums: 'surfBig', bass: 'drive', lead: 'horn', double: 'pan',
          mel: 'D5:4 A4:2 D5:3 F#5:3 E5:4 | C#5:6 B4:2 A4:4 r:4 | r:2 A4:2 D5:3 F#5:3 B5:6 | A5:2 G5:4 D5:6 r:4 | A4:2 D5:2 F#5:4 A5:8 | E5:4 C#5:4 A4:4 C#5:4 | D5:4 B4:4 G4:4 B4:4 | A4:8 r:8' }
      }
    },
    grid: {
      title: 'On the Grid', major: 0, level: 0.72, bpm: 120, loop: 0, form: ['A'],
      sections: { A: { chords: 'Am Am F G', drums: 'pulse', bass: 'rock', pad: 57, plain: true } }
    },
    win: {
      title: 'First Across', major: 0, level: 0.52, bpm: 132, loop: -1, form: ['A'],
      sections: { A: { chords: 'C F G C', drums: 'surfBig', bass: 'drive', comp: ['chank', 'offbeat', 60, 3], lead: 'horn', double: 'pan', plain: true, crash: true,
        mel: 'G4:2 C5:2 E5:2 G5:6 E5:2 G5:2 | A5:4 F5:2 A5:2 C6:8 | B5:3 A5:3 G5:2 B5:4 D6:4 | C6:14 r:2' } }
    },
    done: {
      title: 'Back at the Dock', major: 0, level: 0.7, bpm: 112, loop: -1, form: ['A'],
      sections: { A: { chords: 'F G C C', drums: 'light', bass: 'beach', comp: ['chank', 'beach', 60, 3], pad: 57, lead: 'pan', plain: true,
        mel: 'A5:3 C6:3 F6:2 E6:4 C6:4 | B5:3 D6:3 G5:2 A5:4 B5:4 | C6:14 r:2 | r:16' } }
    }
  };
  const EVENT_SONG = {
    'open-sea-circuit': 'surf', 'harbor-city-sprint': 'harbor', 'sunset-coast-cruise': 'sunset', 'waikiki-offshore': 'lagoon',
    'glacier-drift': 'glacier', 'jungle-canyon-run': 'jungle', 'qixingtan-bluewater': 'bluewater', 'volcano-isle-loop': 'volcano',
    'pacific-crown-final': 'crown'
  };

  // Which song belongs to a moment of the game.
  function songFor(phase, eventId) {
    if (phase === 'racing' || phase === 'paused') return EVENT_SONG[eventId] || 'surf';
    if (phase === 'countdown' || phase === 'preparing') return 'grid';
    return 'menu';
  }

  const compiled = {};
  function compile(id) {
    if (compiled[id]) return compiled[id];
    const song = SONGS[id];
    if (!song) return null;
    const bars = [];
    const starts = [];
    song.form.forEach(name => {
      const section = song.sections[name];
      const chords = section.chords.split(/\s+/).map(parseChord);
      const melody = section.mel ? parseMelody(section.mel) : [];
      starts.push(bars.length);
      chords.forEach((chord, index) => bars.push({
        section, chord, index, count: chords.length, next: chords[(index + 1) % chords.length],
        melody: melody.filter(note => note.step >= index * STEPS && note.step < (index + 1) * STEPS)
      }));
    });
    return (compiled[id] = { id, song, bars, transpose: song.transpose || 0, loopBar: song.loop < 0 ? -1 : starts[song.loop] });
  }

  // Bar number in the song for the n-th bar played; -1 once a piece that plays once is over.
  function barIndex(piece, played) {
    if (played < piece.bars.length) return played;
    if (piece.loopBar < 0) return -1;
    return piece.loopBar + (played - piece.bars.length) % (piece.bars.length - piece.loopBar);
  }

  // Every note of one bar: { step, inst, midi, vel, len }. len counts steps; drums have no midi.
  function notesInBar(piece, bar, options) {
    const { section, chord, next, index, count, melody } = piece.bars[bar];
    const extra = options && options.finalLap;
    const out = [];
    const add = (step, inst, vel, midi, len) => out.push({ step, inst, vel, midi: midi == null ? null : midi + piece.transpose, len: len || 1 });
    const pattern = (text, fn) => { for (let i = 0; i < STEPS; i++) { const c = text[i % text.length]; if (c !== '.') fn(i, c); } };

    const fill = !section.plain && index === count - 1 && section.drums !== 'light';
    const drums = fill ? FILL : DRUMS[section.drums];
    for (const inst of Object.keys(drums)) pattern(drums[inst], (i, c) => add(i, inst, HIT[c]));
    if (index === 0 && (!section.plain || section.crash)) add(0, 'crash', 0.8);
    if (extra && !fill) pattern('o.-.x.-.o.-.x.-.', (i, c) => add(i, 'tamb', HIT[c]));

    const low = bassNote(chord, 28);
    const steps = BASS[section.bass];
    for (let i = 0; i < STEPS; i++) {
      const c = steps[i];
      if (c === '.') continue;
      let len = 1; while (i + len < STEPS && steps[i + len] === '.' && len < 4) len += 1;
      if (section.bass === 'hold') len = 14;
      const third = chord.tones[1] === 7 ? 0 : chord.tones[1];
      const midi = c === '5' ? low + (low > 35 ? -5 : 7) : c === '8' ? low + 12 : c === '3' ? low + third : c === '7' ? low + 10 : c === 'a' ? bassNote(next, 28) - 1 : low;
      add(i, 'bass', c === 'r' ? 0.7 : 0.9, midi, len);
    }

    if (section.comp) {
      const [inst, name, from, voices] = section.comp;
      const tones = voicing(chord, from, voices);
      pattern(COMP[name], (i, c) => tones.forEach((midi, k) => add(i, inst, HIT[c] * (k === 0 ? 0.8 : 0.95), midi, 2)));
    }
    if (section.pad) voicing(chord, section.pad, 3).forEach(midi => add(0, 'pad', 0.8, midi, STEPS));
    if (section.riff) {
      // Low strings only, including transposed parts.
      const base = 40 + ((chord.pc + piece.transpose - 4) % 12 + 12) % 12;
      const riffRoot = (base > 48 ? base - 12 : base) - piece.transpose;
      const text = RIFF[section.riff];
      for (let i = 0; i < STEPS; i++) {
        if (text[i] === '.') continue;
        let len = 1; while (i + len < STEPS && text[i + len] === '.') len += 1;
        add(i, text[i] === 'P' ? 'power' : 'chug', text[i] === 'P' ? 0.9 : 0.75, riffRoot, len);
      }
    }
    if (section.arp) {
      const [inst, name, from] = section.arp;
      const tones = voicing(chord, from, 4);
      pattern(ARP[name], (i, c) => add(i, inst + 'Arp', 0.6, tones[Number(c)], 3));
    }
    if (section.hits) voicing(chord, 60, 3).forEach(midi => { add(0, section.hits + 'Hit', 0.7, midi, 2); add(6, section.hits + 'Hit', 0.55, midi, 2); });
    for (const note of melody) {
      add(note.step % STEPS, section.lead, note.step % 4 === 0 ? 0.95 : 0.85, note.midi, note.len);
      if (section.double) add(note.step % STEPS, section.double, 0.7, note.midi + 12, note.len);
    }
    return out;
  }

  function secondsPerStep(piece, options) {
    return 60 / (piece.song.bpm * (options && options.finalLap ? 1.05 : 1)) / 4;
  }

  const api = { STEPS, SONGS, EVENT_SONG, songFor, compile, barIndex, notesInBar, secondsPerStep, noteToMidi, parseChord, parseMelody, voicing };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.JETSKI_SCORE = api;
})(typeof window !== 'undefined' ? window : globalThis);

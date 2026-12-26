// Plays score-core.js songs with the recorded instruments. Works on any BaseAudioContext, so
// scripts/audio/render-preview.js renders exactly what the game plays.
(function (root) {
  'use strict';

  const Score = root.JETSKI_SCORE;
  if (!Score) return;

  // Channel strips. samples: recordings to choose from, the nearest pitch wins.
  const STRIPS = {
    kick: { gain: 0.55 }, snare: { gain: 0.48 }, ghost: { gain: 0.24 }, stick: { gain: 0.37, pan: 0.15 },
    hat: { gain: 0.25, pan: 0.28 }, hat2: { gain: 0.23, pan: 0.28 }, open: { gain: 0.22, pan: 0.28 }, ride: { gain: 0.22, pan: -0.3 },
    crash: { gain: 0.26, pan: -0.2 }, tomhi: { gain: 0.38, pan: 0.22 }, tomlo: { gain: 0.45, pan: -0.22 },
    conga: { gain: 0.67, pan: -0.34 }, tumba: { gain: 0.74, pan: -0.2 }, slap: { gain: 0.58, pan: -0.34 },
    shaker: { gain: 0.41, pan: 0.4 }, clave: { gain: 0.31, pan: 0.45, echo: 0.2 }, clap: { gain: 0.41, pan: 0.1 }, tamb: { gain: 0.32, pan: -0.4 },
    bass: { gain: 0.60, samples: ['bass28', 'bass33', 'bass39', 'bass45'], release: 0.05 },
    chank: { gain: 0.68, pan: 0.42, samples: ['chank52', 'chank57', 'chank62', 'chank67', 'chank72'], release: 0.06 },
    lead: { gain: 1.00, pan: -0.12, samples: ['lead64', 'lead71', 'lead79'], shift: -12, release: 0.12, echo: 0.22 },
    power: { gain: 0.66, pan: -0.38, samples: ['power40', 'power45'], release: 0.08 },
    chug: { gain: 0.62, pan: -0.38, samples: ['chug40'], release: 0.04 },
    pan: { gain: 1.05, pan: 0.10, samples: ['pan60', 'pan67', 'pan72', 'pan79'], shift: -12, ring: 0.35, echo: 0.24 },
    horn: { gain: 0.66, pan: 0.06, samples: ['horn60', 'horn67', 'horn74', 'horn80'], release: 0.09, echo: 0.16 },
    hornHit: { gain: 0.34, pan: -0.25, samples: ['horn60', 'horn67', 'horn74', 'horn80'], release: 0.06, echo: 0.10 },
    bell: { gain: 0.68, pan: -0.08, samples: ['bell72', 'bell84'], ring: 0.6, echo: 0.34 },
    bellArp: { gain: 0.26, pan: -0.45, samples: ['bell72', 'bell84'], ring: 0.4, echo: 0.3 },
    wood: { gain: 0.92, pan: 0.05, samples: ['wood60', 'wood74'], shift: -12, ring: 0.2, echo: 0.2 },
    woodArp: { gain: 0.38, pan: -0.42, samples: ['wood60', 'wood74'], ring: 0.1, echo: 0.12 },
    pad: { gain: 0.11, samples: ['pad55', 'pad67'], release: 0.35, attack: 0.09 }
  };
  const HUMAN = [0, 0.004, -0.003, 0.002, 0.005, -0.004, 0.001, 0.003];   // small, repeatable timing drift

  function createPlayer(context, bank, destination) {
    const mix = context.createGain();
    const glue = context.createDynamicsCompressor();
    glue.threshold.value = -20; glue.knee.value = 14; glue.ratio.value = 2.6; glue.attack.value = 0.012; glue.release.value = 0.18;
    const trim = context.createGain();
    mix.connect(glue); glue.connect(trim); trim.connect(destination);

    const echoIn = context.createGain();
    const delay = context.createDelay(1);
    const echoTone = context.createBiquadFilter();
    const feedback = context.createGain();
    echoTone.type = 'lowpass'; echoTone.frequency.value = 3200; feedback.gain.value = 0.34;
    echoIn.connect(delay); delay.connect(echoTone); echoTone.connect(feedback); feedback.connect(delay); echoTone.connect(mix);

    const strips = {};
    for (const name of Object.keys(STRIPS)) {
      const spec = STRIPS[name];
      const input = context.createGain();
      input.gain.value = spec.gain;
      let out = input;
      if (spec.pan && context.createStereoPanner) {
        const panner = context.createStereoPanner(); panner.pan.value = spec.pan; input.connect(panner); out = panner;
      }
      out.connect(mix);
      if (spec.echo) { const send = context.createGain(); send.gain.value = spec.echo; input.connect(send); send.connect(echoIn); }
      strips[name] = { spec, input };
    }

    const state = { songId: '', bar: 0, played: 0, step: 0, nextTime: 0, playing: false, finalLap: false, notes: 0, late: 0 };
    let piece = null;
    let barNotes = null;
    let onEnd = null;
    let voices = [];

    function pick(spec, midi) {
      let best = null;
      for (const name of spec.samples) {
        const row = bank.sounds[name];
        if (row && (!best || Math.abs(row[2] - midi) < Math.abs(best.row[2] - midi))) best = { row };
      }
      return best && best.row;
    }

    function play(note, when, seconds) {
      const strip = strips[note.inst];
      if (!strip) return;
      const spec = strip.spec;
      const midi = note.midi == null ? null : note.midi + (spec.shift || 0);
      const row = midi == null ? bank.sounds[note.inst] : pick(spec, midi);
      if (!row) return;
      const source = context.createBufferSource();
      const gain = context.createGain();
      const rate = midi == null ? 1 : Math.pow(2, (midi - row[2]) / 12);
      const offset = bank.click + row[0];
      source.buffer = bank.buffer;
      source.playbackRate.value = rate;
      source.connect(gain); gain.connect(strip.input);
      const full = row[1] / rate;
      let end;
      if (row[3]) {
        source.loop = true; source.loopStart = offset; source.loopEnd = offset + row[1];
        end = when + seconds;
        gain.gain.setValueAtTime(0.0001, when);
        gain.gain.linearRampToValueAtTime(note.vel, when + spec.attack);
        gain.gain.setValueAtTime(note.vel, Math.max(when + spec.attack, end));
        gain.gain.linearRampToValueAtTime(0.0001, end + spec.release);
        source.start(when, offset);
        source.stop(end + spec.release + 0.02);
        end += spec.release;
      } else {
        const held = midi == null ? full : Math.min(full, seconds + (spec.ring || 0));
        const release = Math.min(spec.release || 0.08, held * 0.5);
        gain.gain.setValueAtTime(note.vel, when);
        if (held < full - 0.001) {
          gain.gain.setValueAtTime(note.vel, when + held - release);
          gain.gain.linearRampToValueAtTime(0.0001, when + held);
        }
        source.start(when, offset, held * rate + 0.005);
        end = when + held;
      }
      state.notes += 1;
      voices.push({ source, gain, end });
    }

    function start(songId, when, options) {
      piece = Score.compile(songId);
      if (!piece) return false;
      Object.assign(state, { songId, bar: 0, played: 0, step: 0, nextTime: when, playing: true, finalLap: Boolean(options && options.finalLap) });
      onEnd = options && options.onEnd || null;
      trim.gain.setValueAtTime(piece.song.level || 0.5, when);
      barNotes = null;
      delay.delayTime.setValueAtTime(Math.min(0.95, Score.secondsPerStep(piece, state) * 3), when);
      return true;
    }

    // Stops at `when` with a short fade. Notes already queued after that moment are dropped.
    function stop(when, fade) {
      state.playing = false; piece = null; barNotes = null; state.songId = '';
      const length = fade == null ? 0.25 : fade;
      for (const voice of voices) {
        if (voice.end < when) continue;
        try {
          voice.gain.gain.cancelScheduledValues(when);
          voice.gain.gain.setTargetAtTime(0.0001, when, length / 3);
          voice.source.stop(when + length);
        } catch (_) {}
      }
      voices = [];
    }

    // Queues every note that starts before `until`. Call it often; the audio clock keeps time.
    function schedule(until) {
      const now = context.currentTime;
      if (voices.length > 64) voices = voices.filter(voice => voice.end > now);
      while (state.playing && state.nextTime < until) {
        if (!barNotes) {
          const bar = Score.barIndex(piece, state.played);
          if (bar < 0) { state.playing = false; state.songId = ''; if (onEnd) onEnd(state.nextTime); return; }
          state.bar = bar;
          barNotes = Score.notesInBar(piece, bar, state);
          state.step = 0;
        }
        const seconds = Score.secondsPerStep(piece, state);
        const swing = (piece.song.swing || 0) * seconds * (state.step % 2 ? 1 : 0);
        const when = state.nextTime + swing;
        // After a long stall (a loading hitch) keep the beat and drop what is already past.
        if (when > now - 0.02 || !(context.currentTime > 0)) {
          for (const note of barNotes) {
            if (note.step !== state.step) continue;
            const drift = note.inst === 'kick' ? 0 : HUMAN[(state.step * 3 + note.inst.length) % HUMAN.length];
            play(note, Math.max(now, when + drift), note.len * seconds * 0.94);
          }
        } else state.late += 1;
        state.nextTime += seconds;
        state.step += 1;
        if (state.step >= Score.STEPS) { barNotes = null; state.played += 1; }
      }
    }

    return { state, start, stop, schedule, setFinalLap(value) { state.finalLap = Boolean(value); }, get voiceCount() { return voices.length; } };
  }

  root.JETSKI_SCORE_PLAYER = { createPlayer, STRIPS };
})(typeof window !== 'undefined' ? window : globalThis);

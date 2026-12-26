// V0.11.16 T13 centralized race-audio runtime.
// Plays recorded music and effects (assets/audio, see docs/AUDIO_ASSETS.md). They download after the menu is
// up; without them (offline, file://) the original synthesised sounds take over.
// Reads game state for sound only; never writes gameplay/physics authority.
(function (root) {
  'use strict';

  const Core = root.JETSKI_AUDIO_CORE;
  const Manager = root.JETSKI_RACE_MANAGER;
  if (!Core || !Manager || typeof document === 'undefined') return;

  const VERSION = 'V0.11.16-T13';
  const STORAGE = 'swimRing.audio.v0117';
  let preferences = Core.sanitizePreferences(null);
  try { preferences = Core.sanitizePreferences(JSON.parse(localStorage.getItem(STORAGE) || 'null')); } catch (_) {}

  // Loaded after the menu, so the first screen never waits for sound.
  const SCRIPTS = ['audio-bank', 'score-core', 'score-player'];
  const ASSET_VERSION = 'music-1';
  const LOOKAHEAD = 0.4;                    // seconds of music queued ahead, to ride out slow frames
  const COAST_EVENTS = ['sunset-coast-cruise', 'waikiki-offshore', 'harbor-city-sprint', 'qixingtan-bluewater'];
  const CUE_SOUNDS = { countdown: 'count', go: 'go', checkpoint: 'gate', lap: 'lap', 'final-lap': 'finalLap', finish: 'lap', boost: 'boost', up: 'up', down: 'down', missed: 'down' };
  const CUE_LEVEL = { countdown: 0.62, go: 0.62, checkpoint: 0.46, lap: 0.52, 'final-lap': 0.62, finish: 0.5, boost: 0.72, up: 0.34, down: 0.34, missed: 0.55 };
  const CUE_SEMITONES = { missed: -5 };
  const GATE_STEPS = [0, 2, 4, 7];          // gates climb a little, so progress can be heard

  let audio = null;
  let samples = null;                       // { sfx, music }: decoded banks
  let files = null;                         // downloaded bytes, waiting for a sound context
  let loading = null;
  let loadFailed = false;
  let player = null;
  let musicTimer = 0;
  let oneShot = '';                         // song that plays once after the finish
  let oneShotEnd = 0;
  let lastMixAt = 0;
  let lastPhase = Manager.state && Manager.state.phase || 'menu';
  let lastEventId = '';
  let lastLap = Manager.state && Manager.state.lap || 1;
  let lastCheckpoint = Manager.state && Manager.state.nextCheckpointIndex || 1;
  let lastCountdownText = '';
  let lastBoostActivationCount = 0;
  let wasAirborne = false;
  let fallSpeed = 0;
  let nextSplashAt = 0;
  let nextCarveAt = 0;
  let nextGullAt = 0;
  let rank = 0;
  let rankSince = 0;
  let heardRank = 0;
  const rivalSide = new Map();

  const state = {
    centralMix: true,
    engineLoopReady: false,
    waterRushReady: false,
    unlocked: false,
    assets: 'waiting',
    song: '',
    cueCount: 0,
    previewCueCount: 0,
    boostCueCount: 0,
    splashCount: 0,
    cues: {},                               // how often each cue was asked for
    lastCue: '',
    lastEngineHz: 0,
    lastEngineGain: 0,
    lastWaterGain: 0,
    raceCueDetection: true,
    boostCueDetection: true,
    physicsWrites: false,
    gameplayWrites: false,
    raceRuleWrites: false,
    boostWrites: false
  };

  function persist() {
    try { localStorage.setItem(STORAGE, JSON.stringify(preferences)); } catch (_) {}
  }

  // ------------------------------------------------------------ download ----
  function script(name) {
    return new Promise((resolve, reject) => {
      const node = document.createElement('script');
      node.src = './src/audio/' + name + '.js?v=' + ASSET_VERSION;
      node.async = false;
      node.onload = resolve;
      node.onerror = () => reject(new Error(name));
      document.head.appendChild(node);
    });
  }

  function loadAssets() {
    if (loading) return loading;
    state.assets = 'loading';
    loading = Promise.all(SCRIPTS.map(script)).then(() => {
      const bank = root.JETSKI_AUDIO_BANK;
      const get = item => root.fetch('./' + item.file + '?v=' + item.version).then(response => {
        if (!response.ok) throw new Error('HTTP ' + response.status);
        return response.arrayBuffer();
      });
      // Effects first: the music can join a moment later.
      return get(bank.sfx).then(sfx => get(bank.music).then(music => ({ sfx, music })));
    }).then(result => {
      files = result;
      state.assets = 'downloaded';
      decodeAssets();
    }).catch(() => {
      loadFailed = true;
      state.assets = 'fallback';
      if (audio) startSynth();
    });
    return loading;
  }

  function decodeBank(kind) {
    const table = root.JETSKI_AUDIO_BANK[kind];
    const bytes = files[kind];
    return new Promise((resolve, reject) => {
      const pending = audio.context.decodeAudioData(bytes, resolve, reject);   // older Safari has callbacks only
      if (pending && pending.catch) pending.catch(reject);
    }).then(buffer => {
      // The files open with a click. Decoders add different delays, so every position counts from it.
      const data = buffer.getChannelData(0);
      const limit = Math.min(data.length, buffer.sampleRate);
      let at = 0;
      while (at < limit && Math.abs(data[at]) < 0.25) at += 1;
      if (at >= limit) throw new Error('no marker');
      return { buffer, click: at / buffer.sampleRate, sounds: table.sounds };
    });
  }

  function decodeAssets() {
    if (!files || !audio || samples || state.assets === 'decoding') return;
    state.assets = 'decoding';
    Promise.all([decodeBank('sfx'), decodeBank('music')]).then(([sfx, music]) => {
      files = null;
      samples = { sfx, music };
      state.assets = 'ready';
      startLoops();
      player = root.JETSKI_SCORE_PLAYER.createPlayer(audio.context, music, audio.musicFilter);
      stopSynth();
      startMusicClock();
    }).catch(() => {
      files = null;
      loadFailed = true;
      state.assets = 'fallback';
      startSynth();
    });
  }

  // ------------------------------------------------------------ graph ----
  function makeNoiseBuffer(context, seconds) {
    const length = Math.max(1, Math.floor(context.sampleRate * seconds));
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const data = buffer.getChannelData(0);
    let prev = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      prev = prev * 0.86 + white * 0.14;
      data[i] = prev * 0.72 + white * 0.28;
    }
    return buffer;
  }

  function gainNode(context, value, target) {
    const node = context.createGain();
    node.gain.value = value;
    if (target) node.connect(target);
    return node;
  }

  function filterNode(context, type, frequency, q, target) {
    const node = context.createBiquadFilter();
    node.type = type;
    node.frequency.value = frequency;
    node.Q.value = q;
    node.connect(target);
    return node;
  }

  function resumeContext() {
    const context = audio && audio.context;
    if (!context || context.state === 'running' || context.state === 'closed' || document.hidden) return;
    const pending = context.resume();
    if (pending && pending.catch) pending.catch(() => {});
  }

  function ensureAudio() {
    if (audio) {
      resumeContext();
      state.unlocked = true;
      return audio;
    }

    const AudioCtx = root.AudioContext || root.webkitAudioContext;
    if (!AudioCtx) return null;

    try {
      const context = new AudioCtx();
      const output = gainNode(context, 0.84, context.destination);
      const limiter = context.createDynamicsCompressor();
      limiter.threshold.value = -4;
      limiter.knee.value = 3;
      limiter.ratio.value = 20;
      limiter.attack.value = 0.002;
      limiter.release.value = 0.12;
      limiter.connect(output);

      const master = gainNode(context, 0.0001, limiter);
      const ambienceBus = gainNode(context, 1, master);
      const musicBus = gainNode(context, 0.0001, master);
      const effectsBus = gainNode(context, 1, master);
      const sfxBus = gainNode(context, 1, effectsBus);
      const musicFilter = filterNode(context, 'lowpass', 18000, 0.35, musicBus);

      const windGain = gainNode(context, 0.0001, ambienceBus);
      const windFilter = filterNode(context, 'bandpass', 700, 0.55, windGain);
      const oceanGain = gainNode(context, 0.0001, ambienceBus);
      const oceanFilter = filterNode(context, 'lowpass', 460, 0.35, oceanGain);
      const engineGain = gainNode(context, 0.0001, effectsBus);
      const engineFilter = filterNode(context, 'lowpass', 900, 0.65, engineGain);
      const waterGain = gainNode(context, 0.0001, effectsBus);
      const waterFilter = filterNode(context, 'bandpass', 1250, 0.42, waterGain);

      const wind = context.createBufferSource();
      wind.buffer = makeNoiseBuffer(context, 3.7);
      wind.loop = true;
      wind.connect(windFilter);
      wind.start();

      audio = {
        context, master, ambienceBus, musicBus, effectsBus, sfxBus, output,
        windGain, oceanGain, windFilter, oceanFilter, musicFilter,
        engineGain, engineFilter, waterGain, waterFilter
      };
      state.unlocked = true;
      resumeContext();
      loadAssets();
      if (loadFailed) startSynth();
      else decodeAssets();
      return audio;
    } catch (_) {
      return null;
    }
  }

  // ------------------------------------------------------------ recorded loops ----
  function sampleSource(name, target, rate) {
    const bank = samples.sfx;
    const row = bank.sounds[name];
    const source = audio.context.createBufferSource();
    source.buffer = bank.buffer;
    source.playbackRate.value = rate || 1;
    source.connect(target);
    const from = bank.click + row[0];
    if (row[3]) { source.loop = true; source.loopStart = from; source.loopEnd = from + row[1]; }
    return { source, from, length: row[1], root: row[2] || 0 };
  }

  function startLoop(name, target) {
    const voice = sampleSource(name, target);
    voice.source.start(0, voice.from);
    return voice;
  }

  function startLoops() {
    const context = audio.context;
    const layer = { rivals: [] };
    layer.lowGain = gainNode(context, 0.0001, audio.engineFilter);
    layer.highGain = gainNode(context, 0.0001, audio.engineFilter);
    layer.low = startLoop('engineLow', layer.lowGain);
    layer.high = startLoop('engineHigh', layer.highGain);
    layer.jetGain = gainNode(context, 0.0001, audio.effectsBus);
    layer.jet = startLoop('jet', layer.jetGain);
    layer.rush = startLoop('rush', audio.waterFilter);
    layer.sea = startLoop('sea', audio.oceanFilter);
    // Two rival voices: the two nearest craft.
    for (let i = 0; i < 2; i++) {
      const gain = gainNode(context, 0.0001);
      if (context.createStereoPanner) {
        const pan = context.createStereoPanner();
        gain.connect(pan);
        pan.connect(audio.effectsBus);
        layer.rivals.push({ gain, pan, voice: startLoop('engineHigh', gain) });
      } else {
        gain.connect(audio.effectsBus);
        layer.rivals.push({ gain, pan: null, voice: startLoop('engineHigh', gain) });
      }
    }
    audio.loops = layer;
    state.engineLoopReady = true;
    state.waterRushReady = true;
  }

  // ------------------------------------------------------------ synthesised fallback ----
  function startSynth() {
    if (!audio || audio.synth || samples) return;
    const context = audio.context;
    const noise = (seconds, target) => {
      const source = context.createBufferSource();
      source.buffer = makeNoiseBuffer(context, seconds);
      source.loop = true;
      source.connect(target);
      return source;
    };
    const tone = (type, frequency, target) => {
      const osc = context.createOscillator();
      osc.type = type;
      osc.frequency.value = frequency;
      osc.connect(target);
      return osc;
    };
    const padGain = gainNode(context, 0.0001, audio.musicFilter);
    const synth = {
      padGain,
      padA: tone('sine', 110, padGain),
      padB: tone('triangle', 164.81, padGain),
      engineA: tone('sawtooth', 58, audio.engineFilter),
      engineB: tone('triangle', 108, audio.engineFilter),
      ocean: noise(5.3, audio.oceanFilter),
      waterRush: noise(2.9, audio.waterFilter)
    };
    synth.nodes = [synth.padA, synth.padB, synth.engineA, synth.engineB, synth.ocean, synth.waterRush];
    synth.nodes.forEach(node => node.start());
    audio.synth = synth;
    state.engineLoopReady = true;
    state.waterRushReady = true;
  }

  function stopSynth() {
    if (!audio || !audio.synth) return;
    audio.synth.nodes.forEach(node => { try { node.stop(); node.disconnect(); } catch (_) {} });
    audio.synth = null;
  }

  // ------------------------------------------------------------ mix ----
  function currentContext() {
    const event = Manager.selectedEvent || {};
    const phase = Manager.state && Manager.state.phase || 'menu';
    const worldMode = root.V097_WORLD_MODES && root.V097_WORLD_MODES.mode || event.worldMode || 'open-sea';
    const maxSpeed = typeof physics !== 'undefined' && physics.maxSpeed ? physics.maxSpeed : 36;
    const speedRatio = typeof speed === 'number'
      ? Math.max(0, Math.min(1, speed / Math.max(0.1, maxSpeed)))
      : 0;
    const throttleRatio = typeof throttleValue === 'number'
      ? Core.clamp01(throttleValue)
      : (typeof input !== 'undefined' && input && input.gas ? 1 : 0);
    const boostActive = Boolean(root.JETSKI_BOOST && root.JETSKI_BOOST.state && root.JETSKI_BOOST.state.active);
    return { preferences, worldMode, eventId: event.id || '', phase, speedRatio, throttleRatio, boostActive };
  }

  function glide(param, value, seconds) {
    param.setTargetAtTime(value, audio.context.currentTime, seconds);
  }

  function applyMix(mix, info) {
    const a = audio;
    if (!a || a.context.state === 'closed') return;
    const recorded = Boolean(a.loops);
    const driving = info.phase === 'racing' || info.phase === 'free-ride';
    const flying = driving && typeof airborne !== 'undefined' && Boolean(airborne);

    glide(a.master.gain, Math.max(0.0001, mix.master), 0.12);
    glide(a.windGain.gain, Math.max(0.0001, mix.wind * 0.16 * (recorded ? 0.7 + info.speedRatio * 0.9 : 1)), 0.16);
    glide(a.oceanGain.gain, Math.max(0.0001, mix.ocean * (recorded ? 0.46 : 0.20)), 0.2);
    glide(a.musicBus.gain, Math.max(0.0001, mix.music * (recorded ? 1.6 : 1)), 0.25);
    glide(a.windFilter.frequency, 500 + mix.intensity * 900, 0.22);

    const engine = Core.engineProfile(info.speedRatio, info.throttleRatio, info.boostActive);
    // Out of the water the pump spins free and the hull goes quiet.
    const hz = engine.fundamentalHz * (flying ? 1.22 : 1);
    const engineGain = mix.engine * engine.engineGain;
    const waterGain = mix.waterRush * engine.waterGain * (flying ? 0.12 : 1);

    if (recorded) {
      const L = a.loops;
      const layers = Core.engineLayers(hz, L.low.root, L.high.root);
      glide(L.lowGain.gain, Math.max(0.0001, layers.low), 0.06);
      glide(L.highGain.gain, Math.max(0.0001, layers.high * 0.8), 0.06);
      glide(L.low.source.playbackRate, layers.lowRate, flying ? 0.05 : 0.09);
      glide(L.high.source.playbackRate, layers.highRate, flying ? 0.05 : 0.09);
      glide(a.engineGain.gain, Math.max(0.0001, engineGain * 0.36), 0.07);
      glide(a.engineFilter.frequency, 1500 + info.speedRatio * 2600 + info.throttleRatio * 900 + (info.boostActive ? 1500 : 0), 0.08);
      glide(a.waterGain.gain, Math.max(0.0001, waterGain * 0.55), 0.09);
      glide(a.waterFilter.frequency, 900 + info.speedRatio * 1700 + (info.boostActive ? 500 : 0), 0.09);
      glide(L.jetGain.gain, Math.max(0.0001, info.boostActive && driving ? mix.sfx * 0.30 : 0), info.boostActive ? 0.08 : 0.22);
      glide(a.oceanFilter.frequency, 2600 + mix.intensity * 1600, 0.3);
      glide(a.musicFilter.frequency, info.phase === 'paused' ? 620 : 18000, 0.18);
      applyRivals(L, mix, info);
    } else {
      glide(a.engineGain.gain, Math.max(0.0001, engineGain * 0.13), 0.07);
      glide(a.engineFilter.frequency, engine.filterHz, 0.075);
      glide(a.waterGain.gain, Math.max(0.0001, waterGain * 0.11), 0.09);
      glide(a.waterFilter.frequency, 820 + info.speedRatio * 1600 + (info.boostActive ? 520 : 0), 0.09);
      glide(a.oceanFilter.frequency, 320 + mix.intensity * 520, 0.22);
      glide(a.musicFilter.frequency, 720 + mix.warmth * 1150 + mix.intensity * 420, 0.32);
      if (a.synth) {
        const final = info.eventId === 'pacific-crown-final';
        const base = final ? 98 : info.worldMode === 'hawaii-coast' ? 123.47 : info.worldMode === 'taiwan-coast' ? 110 : 116.54;
        glide(a.synth.padGain.gain, Math.max(0.0001, mix.music * 0.16), 0.32);
        glide(a.synth.padA.frequency, base, 0.45);
        glide(a.synth.padB.frequency, base * (final ? 1.5 : mix.warmth > 0.65 ? 1.4983 : 1.3333), 0.45);
        glide(a.synth.engineA.frequency, hz, 0.055);
        glide(a.synth.engineB.frequency, hz * engine.harmonicRatio, 0.055);
      }
    }

    state.lastEngineHz = hz;
    state.lastEngineGain = engineGain;
    state.lastWaterGain = waterGain;
  }

  function applyRivals(layer, mix, info) {
    const AI = root.JETSKI_RACE_AI;
    const active = info.phase === 'racing' && AI && Array.isArray(AI.racers) && typeof ski !== 'undefined';
    const near = [];
    if (active) {
      const me = { x: ski.position.x, z: ski.position.z, yaw, speed };
      for (const entry of AI.racers) {
        const agent = entry.agent;
        if (!agent || agent.finished) continue;
        const heard = Core.rivalVoice(me, { x: agent.x, z: agent.z, speed: agent.currentSpeedMps });
        near.push(heard);
        const side = heard.ahead > 1.5 ? 1 : heard.ahead < -1.5 ? -1 : 0;
        const before = rivalSide.get(agent.id);
        if (side && before && side !== before && heard.distance < 13 && Math.abs(speed - (agent.currentSpeedMps || 0)) > 2) {
          playSample('flyby', 0.5 * mix.sfx, 0.94 + Math.random() * 0.14, heard.pan);
        }
        if (side) rivalSide.set(agent.id, side);
      }
      near.sort((p, q) => q.gain - p.gain);
    } else rivalSide.clear();
    layer.rivals.forEach((slot, index) => {
      const heard = near[index];
      glide(slot.gain.gain, Math.max(0.0001, heard ? heard.gain * mix.sfx * 0.17 : 0), 0.12);
      if (!heard) return;
      if (slot.pan) glide(slot.pan.pan, heard.pan, 0.12);
      glide(slot.voice.source.playbackRate, (0.92 + index * 0.13) * heard.rate, 0.12);
    });
  }

  // ------------------------------------------------------------ one-shot effects ----
  function playSample(name, level, rate, pan) {
    if (!samples || !audio || audio.context.state !== 'running' || level < 0.004) return false;
    try {
      const context = audio.context;
      const gain = gainNode(context, level);
      if (pan && context.createStereoPanner) {
        const panner = context.createStereoPanner();
        panner.pan.value = pan;
        gain.connect(panner);
        panner.connect(audio.sfxBus);
      } else gain.connect(audio.sfxBus);
      const voice = sampleSource(name, gain, rate);
      voice.source.start(context.currentTime, voice.from, voice.length);
      return true;
    } catch (_) {
      return false;
    }
  }

  function playSynthCue(type, level) {
    const a = audio;
    const cue = Core.cueProfile(type);
    const cueGain = Math.max(0.0001, cue.gain * level);
    const now = a.context.currentTime;
    try {
      if (cue.sweep) {
        const osc = a.context.createOscillator();
        const gain = a.context.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(cue.tones[0], now);
        osc.frequency.exponentialRampToValueAtTime(cue.tones[cue.tones.length - 1], now + cue.duration);
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.exponentialRampToValueAtTime(cueGain, now + 0.022);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + cue.duration);
        osc.connect(gain);
        gain.connect(a.sfxBus);
        osc.start(now);
        osc.stop(now + cue.duration + 0.03);
      } else {
        cue.tones.forEach((frequency, index) => {
          const start = now + index * (cue.spacing || 0);
          const osc = a.context.createOscillator();
          const gain = a.context.createGain();
          osc.type = type === 'finish' || type === 'final-lap' ? 'triangle' : 'sine';
          osc.frequency.setValueAtTime(frequency, start);
          gain.gain.setValueAtTime(0.0001, start);
          gain.gain.exponentialRampToValueAtTime(cueGain, start + 0.012);
          gain.gain.exponentialRampToValueAtTime(0.0001, start + cue.duration);
          osc.connect(gain);
          gain.connect(a.sfxBus);
          osc.start(start);
          osc.stop(start + cue.duration + 0.03);
        });
      }
      return true;
    } catch (_) {
      return false;
    }
  }

  function songKeyShift() {
    const Score = root.JETSKI_SCORE;
    if (!Score) return 0;
    const song = Score.SONGS[Score.songFor('racing', currentContext().eventId)];
    return Core.cueShift(song && song.major);
  }

  function playCue(type, options) {
    state.lastCue = String(type || 'checkpoint');
    state.cueCount += 1;
    state.cues[state.lastCue] = (state.cues[state.lastCue] || 0) + 1;

    const a = audio;
    if (!a || a.context.state === 'closed') return false;
    const mix = Core.computeMix(currentContext());
    let played;
    if (samples) {
      const name = CUE_SOUNDS[type] || 'gate';
      const tuned = type !== 'boost';
      const semitones = (tuned ? songKeyShift() : 0) + (CUE_SEMITONES[type] || 0) + (options && options.semitones || 0);
      played = playSample(name, (CUE_LEVEL[type] || 0.46) * mix.sfx, Math.pow(2, semitones / 12));
      // At the line the fanfare is music; without music the players still hear a short tune.
      if (type === 'finish') playSample('cheer', 0.6 * mix.sfx, 1);
    } else played = playSynthCue(type, mix.sfx);
    if (played && type === 'boost') state.boostCueCount += 1;
    return played;
  }

  function previewCue(type) {
    state.previewCueCount += 1;
    return playCue(type || 'checkpoint');
  }

  function playerRank() {
    const AI = root.JETSKI_RACE_AI;
    return AI && typeof AI.getPlayerRank === 'function' ? AI.getPlayerRank() : 0;
  }

  function syncRaceState() {
    const race = Manager.state || {};
    lastPhase = race.phase || 'menu';
    lastLap = race.lap || 1;
    lastCheckpoint = race.nextCheckpointIndex == null ? 1 : race.nextCheckpointIndex;
    lastCountdownText = '';
    rank = heardRank = 0;
    rivalSide.clear();
    oneShot = '';
    oneShotEnd = 0;
  }

  function detectRaceCues() {
    const race = Manager.state || {};
    const phase = race.phase || 'menu';

    if (phase === 'countdown' && lastPhase !== 'countdown') syncRaceState();
    if (phase === 'countdown') {
      const countdown = document.querySelector('.jr-countdown.show');
      const text = countdown ? String(countdown.textContent || '').trim() : '';
      if (text !== lastCountdownText && /^[321]$/.test(text)) playCue('countdown', { semitones: text === '3' ? 0 : text === '2' ? 2 : 4 });
      lastCountdownText = text;
    } else lastCountdownText = '';
    // The phase, not the word on screen: the interface translates GO.
    if (phase === 'racing' && lastPhase === 'countdown') playCue('go');

    if (phase === 'racing') {
      const lap = race.lap || 1;
      const checkpoint = race.nextCheckpointIndex == null ? 1 : race.nextCheckpointIndex;
      if (lap > lastLap) {
        playCue(lap >= (race.totalLaps || 1) ? 'final-lap' : 'lap');
      } else if (lastPhase === 'racing' && checkpoint !== lastCheckpoint) {
        playCue('checkpoint', { semitones: GATE_STEPS[Math.max(0, lastCheckpoint - 1) % GATE_STEPS.length] });
      }
      lastLap = lap;
      lastCheckpoint = checkpoint;
      detectOvertakes();
    }

    const boost = root.JETSKI_BOOST && root.JETSKI_BOOST.state;
    const activationCount = boost && Number.isFinite(boost.activationCount) ? boost.activationCount : 0;
    if (activationCount > lastBoostActivationCount) playCue('boost');
    lastBoostActivationCount = activationCount;
    lastPhase = phase;
  }

  // A place gained or lost, once it has held for a moment.
  function detectOvertakes() {
    const now = performance.now();
    const current = playerRank();
    if (!current) return;
    if (current !== rank) { rank = current; rankSince = now; return; }
    if (now - rankSince < 700 || rank === heardRank) return;
    if (heardRank) playCue(rank < heardRank ? 'up' : 'down');
    heardRank = rank;
  }

  function detectWater() {
    const info = currentContext();
    const driving = info.phase === 'racing' || info.phase === 'free-ride';
    const flying = driving && typeof airborne !== 'undefined' && Boolean(airborne);
    const now = performance.now();
    if (driving) {
      const mix = Core.computeMix(info);
      if (flying) fallSpeed = Math.max(0, -verticalVelocity);
      else if (wasAirborne && now > nextSplashAt) {
        const hard = typeof physics !== 'undefined' && fallSpeed >= physics.landingVerticalThreshold;
        const strength = Math.min(1, 0.35 + fallSpeed / 9);
        playSample(hard ? 'splashBig' : fallSpeed > 1.6 ? 'splashMid' : 'splashSmall', strength * 0.8 * mix.sfx, 0.92 + Math.random() * 0.16);
        state.splashCount += 1;
        nextSplashAt = now + 260;
      }
      if (!flying && typeof steeringValue === 'number' && Math.abs(steeringValue) > 0.7 && info.speedRatio > 0.5 && now > nextCarveAt) {
        playSample('spray', 0.34 * info.speedRatio * mix.sfx, 0.9 + Math.random() * 0.2, steeringValue > 0 ? 0.35 : -0.35);
        nextCarveAt = now + 1100 + Math.random() * 500;
      }
      fallSpeed = flying ? fallSpeed : 0;
    }
    wasAirborne = flying;
    if (now > nextGullAt) {
      if (nextGullAt && (info.phase === 'menu' || COAST_EVENTS.includes(info.eventId))) {
        const mix = Core.computeMix(info);
        playSample(Math.random() < 0.5 ? 'gullA' : 'gullB', 0.10 * mix.ocean, 0.92 + Math.random() * 0.16, Math.random() * 1.4 - 0.7);
      }
      nextGullAt = now + 11000 + Math.random() * 16000;
    }
  }

  // ------------------------------------------------------------ music ----
  function wantedSong(info, mix) {
    if (mix.master * mix.music < 0.002) return '';      // music or everything is off: play and compute nothing
    if (oneShot && info.phase !== 'finished') oneShot = '';
    if (oneShot) return oneShot;
    return root.JETSKI_SCORE.songFor(info.phase, info.eventId);
  }

  function updateMusic() {
    if (!player || !audio || audio.context.state !== 'running') return;
    const context = audio.context;
    const info = currentContext();
    const race = Manager.state || {};
    const wanted = wantedSong(info, Core.computeMix(info));
    const current = player.state.playing ? player.state.songId : '';
    if (wanted !== current) {
      const now = context.currentTime;
      const cut = info.phase === 'racing' || oneShot;           // the start and the finish hit at once
      if (current) player.stop(now + 0.01, cut ? 0.12 : 0.7);
      const begin = Math.max(oneShotEnd, now + (cut || !current ? 0.05 : 0.45));
      oneShotEnd = 0;
      if (wanted) player.start(wanted, begin, { onEnd: end => { oneShot = ''; oneShotEnd = end; } });
    }
    const loops = (race.totalLaps || 1) > 1;
    const course = Manager.course;
    const gates = course && course.checkpoints ? course.checkpoints.length : 0;
    player.setFinalLap(info.phase === 'racing' && (loops
      ? race.lap >= race.totalLaps
      : gates > 4 && race.nextCheckpointIndex >= Math.ceil(gates * 0.75)));
    player.schedule(context.currentTime + LOOKAHEAD);
    state.song = player.state.songId;
  }

  function startMusicClock() {
    if (!musicTimer) musicTimer = root.setInterval(updateMusic, 70);
    updateMusic();
  }

  function tick(nowMs) {
    if (audio && !document.hidden) {
      detectRaceCues();
      detectWater();
      if (nowMs - lastMixAt >= 80) {
        const info = currentContext();
        applyMix(Core.computeMix(info), info);
        lastMixAt = nowMs;
        lastEventId = info.eventId;
      }
    }
    root.requestAnimationFrame(tick);
  }

  const panel = document.createElement('div');
  panel.style.cssText = 'position:fixed;inset:0;z-index:75;display:none;align-items:center;justify-content:center;background:rgba(1,8,16,.72);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);font-family:Inter,-apple-system,sans-serif;color:#fff';
  panel.innerHTML = '<div style="width:min(500px,88vw);padding:26px;border:1px solid rgba(255,255,255,.18);border-radius:22px;background:rgba(3,20,34,.96)"><div style="font-size:11px;font-weight:900;letter-spacing:.22em;color:#8fe9ff">AUDIO</div><h2 style="margin:8px 0 18px">聲音與氛圍</h2><div data-audio-controls></div><div style="margin-top:20px;display:flex;justify-content:flex-end"><button data-audio-close class="jr-btn primary">完成</button></div></div>';
  document.body.appendChild(panel);
  const controls = panel.querySelector('[data-audio-controls]');

  function addSlider(key, label) {
    const row = document.createElement('label');
    row.style.cssText = 'display:block;margin:14px 0;font-size:12px;font-weight:800';
    row.innerHTML = '<div style="display:flex;justify-content:space-between;margin-bottom:7px"><span>' + label + '</span><span data-audio-value>' + Math.round(preferences[key] * 100) + '%</span></div><input type="range" min="0" max="1" step="0.05" value="' + preferences[key] + '" style="width:100%">';
    const input = row.querySelector('input');
    const value = row.querySelector('[data-audio-value]');
    input.addEventListener('input', () => {
      preferences[key] = Core.clamp01(input.value);
      value.textContent = Math.round(preferences[key] * 100) + '%';
      persist();
      ensureAudio();
    });
    controls.appendChild(row);
  }

  addSlider('master', '主音量');
  addSlider('music', '音樂');
  addSlider('ambience', '海洋／風聲');
  addSlider('effects', '引擎／賽事音效');

  panel.querySelector('[data-audio-close]').addEventListener('click', () => panel.style.display = 'none');
  panel.addEventListener('click', event => { if (event.target === panel) panel.style.display = 'none'; });

  function openPanel() {
    ensureAudio();
    panel.style.display = 'flex';
  }

  function installButtons() {
    for (const actions of document.querySelectorAll('[data-jr-screen="menu"] .jr-actions,[data-jr-screen="pause"] .jr-actions')) {
      if (actions.querySelector('[data-audio-open]')) continue;
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'jr-btn';
      button.dataset.audioOpen = '1';
      button.textContent = '音效';
      button.addEventListener('click', openPanel);
      actions.appendChild(button);
    }
  }

  // Touch browsers allow sound at the end of a tap, and a call or an app switch can stop it again,
  // so every tap makes sure it is running.
  const unlock = () => { if (!audio || audio.context.state !== 'running') ensureAudio(); };
  for (const type of ['pointerup', 'touchend', 'click', 'keydown']) {
    root.addEventListener(type, unlock, { capture: true, passive: true });
  }
  document.addEventListener('visibilitychange', () => {
    if (!audio) return;
    if (document.hidden) {
      const pending = audio.context.suspend();
      if (pending && pending.catch) pending.catch(() => {});
    } else resumeContext();
  });

  root.addEventListener('jetski:race-ready', syncRaceState);
  root.addEventListener('jetski:race-finished', () => {
    playCue('finish');
    oneShot = playerRank() === 1 ? 'win' : 'done';
  });
  root.addEventListener('jetski:race-selected', syncRaceState);

  installButtons();
  syncRaceState();
  root.requestAnimationFrame(tick);

  // The menu comes first: start the download once the page has settled, or at the first tap.
  const whenIdle = () => {
    const connection = navigator.connection;
    if (connection && connection.saveData) return;           // data saver: wait for the first tap
    if (root.requestIdleCallback) root.requestIdleCallback(loadAssets, { timeout: 4000 });
    else root.setTimeout(loadAssets, 1200);
  };
  if (document.readyState === 'complete') root.setTimeout(whenIdle, 1500);
  else root.addEventListener('load', () => root.setTimeout(whenIdle, 1500), { once: true });

  const versionNode = document.querySelector('#version');
  if (versionNode) versionNode.textContent = VERSION;
  document.title = `Swim Ring Racing ${VERSION}`;

  root.JETSKI_AUDIO = {
    version: VERSION,
    state,
    get preferences() { return Object.assign({}, preferences); },
    openPanel,
    ensureAudio,
    playCue,
    previewCue,
    computeCurrentMix() { return Core.computeMix(currentContext()); },
    loadAssets,
    proceduralOnly: false,
    externalAssets: true,
    synthFallback: true,
    centralizedMix: true,
    handlesRaceCues: true,
    handlesBoostAudio: true,
    engineAudio: true,
    waterRushAudio: true,
    physicsUntouched: true,
    gameplayUntouched: true,
    raceRulesUntouched: true,
    boostAuthorityUntouched: true,
    get lastPhase() { return lastPhase; },
    get lastEventId() { return lastEventId; }
  };
})(typeof window !== 'undefined' ? window : globalThis);

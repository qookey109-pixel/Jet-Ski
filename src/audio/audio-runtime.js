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
  let preferences = Core.playerPreferences(null);
  try { preferences = Core.playerPreferences(JSON.parse(localStorage.getItem(STORAGE) || 'null')); } catch (_) {}

  // Loaded after the menu, so the first screen never waits for sound.
  const SCRIPTS = ['audio-bank', 'score-core'];
  const ASSET_VERSION = 'tour-mix-3';
  const COAST_EVENTS = ['sunset-coast-cruise', 'waikiki-offshore', 'harbor-city-sprint', 'qixingtan-bluewater'];
  const CUE_SOUNDS = { countdown: 'count', go: 'go', checkpoint: 'gate', lap: 'lap', 'final-lap': 'finalLap', finish: 'finish', boost: 'boost', up: 'up', down: 'down', missed: 'down' };
  const CUE_LEVEL = { countdown: 0.54, go: 0.52, checkpoint: 0.48, lap: 0.50, 'final-lap': 0.34, finish: 0.47, boost: 0.36, up: 0.28, down: 0.28, missed: 0.55 };
  const CUE_SEMITONES = { missed: -5 };
  const GATE_STEPS = [0, 2, 4, 7];          // gates climb a little, so progress can be heard

  let audio = null;
  let samples = null;                       // Decoded effects bank
  let files = null;                         // downloaded bytes, waiting for a sound context
  let loading = null;
  let loadFailed = false;
  let playing = null;
  let nextTrack = null;
  let gridTrack = null;  // One small reusable countdown, independent of the race download.
  let musicTimer = 0;
  let oneShot = '';                         // song that plays once after the finish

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
    musicError: '',
    finalLap: false,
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
      return get(bank.sfx);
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

  function decodeBank() {
    const table = root.JETSKI_AUDIO_BANK.sfx;
    const bytes = files;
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
    decodeBank().then(sfx => {
      files = null;
      samples = { sfx };
      state.assets = 'ready';
      startLoops();
      audio.weatherSample = sampleSource;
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
      limiter.threshold.value = -5;
      limiter.knee.value = 3;
      limiter.ratio.value = 20;
      limiter.attack.value = 0.002;
      limiter.release.value = 0.12;
      limiter.connect(output);

      const master = gainNode(context, 0.0001, limiter);
      const background = gainNode(context, 1, master);
      const musicDuck = gainNode(context, 1, master);
      const ambienceBus = gainNode(context, 1, background);
      const weatherBus = gainNode(context, 0, background);
      const musicBus = gainNode(context, 0, musicDuck);
      const effectsBus = gainNode(context, preferences.effects, background);
      const motorBus = gainNode(context, 0, background);
      const sfxBus = gainNode(context, preferences.effects, master);
      const musicFilter = filterNode(context, 'lowpass', 18000, 0.35, musicBus);

      const windGain = gainNode(context, 0.0001, ambienceBus);
      const windFilter = filterNode(context, 'bandpass', 700, 0.55, windGain);
      const oceanGain = gainNode(context, 0.0001, ambienceBus);
      const oceanFilter = filterNode(context, 'lowpass', 460, 0.35, oceanGain);
      const engineGain = gainNode(context, 0, motorBus);
      const engineFilter = filterNode(context, 'lowpass', 900, 0.65, engineGain);
      const waterGain = gainNode(context, 0.0001, effectsBus);
      const waterFilter = filterNode(context, 'bandpass', 1250, 0.42, waterGain);

      audio = {
        context, master, background, musicDuck, ambienceBus, weatherBus, musicBus, motorBus, effectsBus, sfxBus, output,
        windGain, oceanGain, windFilter, oceanFilter, musicFilter,
        engineGain, engineFilter, waterGain, waterFilter
      };
      state.unlocked = true;
      refreshMix();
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
    layer.jetGain = gainNode(context, 0, audio.motorBus);
    layer.jet = startLoop('jet', layer.jetGain);
    layer.rush = startLoop('rush', audio.waterFilter);
    layer.wind = startLoop('wind', audio.windFilter);
    layer.sea = startLoop('sea', audio.oceanFilter);
    // Two rival voices: the two nearest craft.
    for (let i = 0; i < 2; i++) {
      const gain = gainNode(context, 0.0001);
      if (context.createStereoPanner) {
        const pan = context.createStereoPanner();
        gain.connect(pan);
        pan.connect(audio.motorBus);
        layer.rivals.push({ gain, pan, voice: startLoop('engineHigh', gain) });
      } else {
        gain.connect(audio.motorBus);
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
      wind: noise(3.7, audio.windFilter),
      ocean: noise(5.3, audio.oceanFilter),
      waterRush: noise(2.9, audio.waterFilter)
    };
    synth.nodes = [synth.padA, synth.padB, synth.engineA, synth.engineB, synth.wind, synth.ocean, synth.waterRush];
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
    const weather = root.JETSKI_WEATHER && root.JETSKI_WEATHER.state.weather;
    const preset = root.JETSKI_CONDITIONS_CORE && root.JETSKI_CONDITIONS_CORE.WEATHER_BY_ID[weather];
    const sea = typeof activeSeaKey === 'string' ? activeSeaKey : event.seaState;
    return { preferences, worldMode, eventId: event.id || '', phase, speedRatio, throttleRatio, boostActive,
      sea, time: audio ? audio.context.currentTime : 0, weatherWind: preset && preset.sound && preset.sound.wind };
  }

  function refreshMix() {
    const info = currentContext();
    applyMix(Core.computeMix(info), info);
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

    glide(a.master.gain, mix.master, mix.master ? 0.08 : 0.012);
    glide(a.sfxBus.gain, preferences.effects, 0.018);
    glide(a.effectsBus.gain, preferences.effects, 0.018);
    glide(a.motorBus.gain, mix.motorLevel, 0.018);
    glide(a.ambienceBus.gain, preferences.ambience, 0.018);
    glide(a.weatherBus.gain, mix.weather, mix.weather ? 0.16 : 0.018);
    glide(a.windGain.gain, mix.windLevel * (recorded ? 0.34 : 0.13) * (0.75 + info.speedRatio * 0.68), mix.wind ? 0.16 : 0.018);
    glide(a.oceanGain.gain, mix.oceanLevel * (recorded ? 0.52 : 0.20), mix.ocean ? 0.2 : 0.018);
    const raceMusic = driving || info.phase === 'countdown' || info.phase === 'preparing';
    const trim = state.finalLap ? 1.10 : raceMusic ? 1.13 : 1.36;
    glide(a.musicBus.gain, mix.music * (recorded ? trim : 1), mix.music ? 0.18 : 0.018);
    glide(a.windFilter.frequency, 500 + mix.intensity * 900, 0.22);

    const engine = Core.engineProfile(info.speedRatio, info.throttleRatio, info.boostActive);
    // Out of the water the pump spins free and the hull goes quiet.
    const hz = engine.fundamentalHz * (flying ? 1.22 : 1);
    // Keep the low-speed pulse audible, soften a sustained high rev and ease off on lift.
    const load = 1 + 0.25 * (1 - info.speedRatio) - (info.boostActive ? 0.12 : 0);
    // Sliders live on the buses so an edit also reaches sounds already in progress.
    const engineGain = mix.engineLevel * engine.engineGain * load * (flying ? 0.82 : 1);
    const waterGain = mix.waterLevel * engine.waterGain * (flying ? 0.12 : 1);

    if (recorded) {
      const L = a.loops;
      const layers = Core.engineLayers(hz, L.low.root, L.high.root);
      glide(L.lowGain.gain, Math.max(0.0001, layers.low), 0.06);
      glide(L.highGain.gain, Math.max(0.0001, layers.high * 0.8), 0.06);
      glide(L.low.source.playbackRate, layers.lowRate, flying ? 0.05 : 0.09);
      glide(L.high.source.playbackRate, layers.highRate, flying ? 0.05 : 0.09);
      glide(a.engineGain.gain, Math.max(0.0001, engineGain * 0.38), info.throttleRatio > 0.4 ? 0.055 : 0.13);
      glide(a.engineFilter.frequency, 1080 + info.speedRatio * 1850 + info.throttleRatio * 1200 + (info.boostActive ? 520 : 0), 0.08);
      glide(a.waterGain.gain, Math.max(0.0001, waterGain * 0.36), 0.09);
      glide(a.waterFilter.frequency, 900 + info.speedRatio * 1700 + (info.boostActive ? 500 : 0), 0.09);
      glide(L.jetGain.gain, Math.max(0.0001, info.boostActive && driving ? mix.effectLevel * 0.17 : 0), info.boostActive ? 0.08 : 0.22);
      glide(a.oceanFilter.frequency, mix.surf.cutoff, 0.3);
      glide(L.sea.source.playbackRate, mix.surf.rate, 0.4);
      glide(a.musicFilter.frequency, info.phase === 'paused' ? 620 : 18000, 0.18);
      applyRivals(L, mix, info);
    } else {
      glide(a.engineGain.gain, Math.max(0.0001, engineGain * 0.13), 0.07);
      glide(a.engineFilter.frequency, engine.filterHz, 0.075);
      glide(a.waterGain.gain, Math.max(0.0001, waterGain * 0.11), 0.09);
      glide(a.waterFilter.frequency, 820 + info.speedRatio * 1600 + (info.boostActive ? 520 : 0), 0.09);
      glide(a.oceanFilter.frequency, mix.surf.cutoff * 0.22, 0.22);
      glide(a.musicFilter.frequency, 720 + mix.warmth * 1150 + mix.intensity * 420, 0.32);
      if (a.synth) {
        const final = info.eventId === 'pacific-crown-final';
        const base = final ? 98 : info.worldMode === 'hawaii-coast' ? 123.47 : info.worldMode === 'taiwan-coast' ? 110 : 116.54;
        glide(a.synth.padGain.gain, 0.08, 0.32);
        glide(a.synth.padA.frequency, base, 0.45);
        glide(a.synth.padB.frequency, base * (final ? 1.5 : mix.warmth > 0.65 ? 1.4983 : 1.3333), 0.45);
        glide(a.synth.engineA.frequency, hz, 0.055);
        glide(a.synth.engineB.frequency, hz * engine.harmonicRatio, 0.055);
      }
    }

    state.lastEngineHz = hz;
    state.lastEngineGain = engineGain * mix.motorLevel;
    state.lastWaterGain = waterGain * preferences.effects;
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
          playSample('flyby', 0.5 * mix.effectLevel, 0.94 + Math.random() * 0.14, heard.pan);
        }
        if (side) rivalSide.set(agent.id, side);
      }
      near.sort((p, q) => q.gain - p.gain);
    } else rivalSide.clear();
    layer.rivals.forEach((slot, index) => {
      const heard = near[index];
      glide(slot.gain.gain, Math.max(0.0001, heard ? heard.gain * mix.effectLevel * 0.125 : 0), 0.12);
      if (!heard) return;
      if (slot.pan) glide(slot.pan.pan, heard.pan, 0.12);
      glide(slot.voice.source.playbackRate, (0.92 + index * 0.13) * heard.rate, 0.12);
    });
  }

  // ------------------------------------------------------------ one-shot effects ----
  function playSample(name, level, rate, pan, destination = audio && audio.effectsBus) {
    if (!samples || !audio || audio.context.state !== 'running' || level < 0.004) return false;
    try {
      const context = audio.context;
      const gain = gainNode(context, level);
      if (pan && context.createStereoPanner) {
        const panner = context.createStereoPanner();
        panner.pan.value = pan;
        gain.connect(panner);
        panner.connect(destination);
      } else gain.connect(destination);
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

  function makeRoom(type) {
    const profile = Core.cueDuck(type);
    if (!profile) return;
    const now = audio.context.currentTime;
    for (const [node, target] of [[audio.musicDuck, profile.music], [audio.background, profile.background]]) {
      const gain = node.gain;
      gain.cancelScheduledValues(now);
      gain.setTargetAtTime(target, now, 0.016);
      gain.setTargetAtTime(1, now + profile.hold, 0.16);
    }
  }

  function playCue(type, options) {
    state.lastCue = String(type || 'checkpoint');
    state.cueCount += 1;
    state.cues[state.lastCue] = (state.cues[state.lastCue] || 0) + 1;

    const a = audio;
    if (!a || a.context.state !== 'running') return false;
    if (!preferences.effects || !preferences.master) return false;
    const level = Core.phaseProfile(currentContext().phase).effects;
    let played;
    if (samples) {
      const name = CUE_SOUNDS[type] || 'gate';
      // Grid and finish pieces are in C, independent of the race key.
      const tuned = !['boost', 'finish', 'countdown'].includes(type);
      const semitones = (tuned ? songKeyShift() : 0) + (CUE_SEMITONES[type] || 0) + (options && options.semitones || 0);
      played = playSample(name, (CUE_LEVEL[type] || 0.46) * level, Math.pow(2, semitones / 12), 0, a.sfxBus);
      // At the line the fanfare is music; without music the players still hear a short tune.
      if (type === 'finish') playSample('cheer', 0.39 * level, 1, 0, a.sfxBus);
    } else played = playSynthCue(type, level);
    if (played) makeRoom(type);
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
        playSample(hard ? 'splashBig' : fallSpeed > 1.6 ? 'splashMid' : 'splashSmall', strength * 0.8 * mix.effectLevel, 0.92 + Math.random() * 0.16);
        state.splashCount += 1;
        nextSplashAt = now + 260;
      }
      if (!flying && typeof steeringValue === 'number' && Math.abs(steeringValue) > 0.7 && info.speedRatio > 0.5 && now > nextCarveAt) {
        playSample('spray', 0.34 * info.speedRatio * mix.effectLevel, 0.9 + Math.random() * 0.2, steeringValue > 0 ? 0.35 : -0.35);
        nextCarveAt = now + 1100 + Math.random() * 500;
      }
      fallSpeed = flying ? fallSpeed : 0;
    }
    wasAirborne = flying;
    if (now > nextGullAt) {
      if (nextGullAt && (info.phase === 'menu' || COAST_EVENTS.includes(info.eventId))) {
        const mix = Core.computeMix(info);
        playSample(Math.random() < 0.5 ? 'gullA' : 'gullB', 0.085 * mix.oceanLevel, 0.92 + Math.random() * 0.16, Math.random() * 1.4 - 0.7, audio.ambienceBus);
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

  // One active track, one pending full song, and the small countdown cache.
  // Async callbacks only decode; playback is decided by the current phase.
  function queueTrack(id) {
    if (!id || (playing && playing.id === id)) return;
    const isGrid = id === 'grid';
    const existing = isGrid ? gridTrack : nextTrack;
    if (existing && existing.id === id &&
        !(existing.retryAt <= audio.context.currentTime)) return;
    const meta = root.JETSKI_AUDIO_BANK.tracks[id];
    if (!meta) return;
    if (existing) existing.abort.abort();
    const item = { id, meta, abort: new AbortController() };
    if (isGrid) gridTrack = item;
    else nextTrack = item;
    const current = () => (isGrid ? gridTrack : nextTrack) === item;
    const timeout = root.setTimeout(() => item.abort.abort(), 12000);
    root.fetch('./assets/audio/tour/' + id + '.mp3?v=' + meta.version, { signal: item.abort.signal })
      .then(response => {
        if (!response.ok) throw new Error('HTTP ' + response.status);
        return response.arrayBuffer();
      })
      .then(bytes => new Promise((resolve, reject) => {
        const decoded = audio.context.decodeAudioData(bytes, resolve, reject);
        if (decoded && decoded.catch) decoded.catch(reject);
      }))
      .then(buffer => {
        if (buffer.duration < meta.seconds - 0.05) throw new Error('Incomplete recording');
        if (current()) item.buffer = buffer;
      })
      .catch(() => {
        if (!current()) return;
        state.musicError = id;
        item.retryAt = audio.context.currentTime + 15;
        if (oneShot === id) oneShot = '';
      }).finally(() => root.clearTimeout(timeout));
  }

  function cancelPendingMusic() {
    if (nextTrack) nextTrack.abort.abort();
    nextTrack = null;
    // Keep a decoded countdown, but stop in-flight downloads while muted.
    if (gridTrack && !gridTrack.buffer) {
      gridTrack.abort.abort();
      gridTrack = null;
    }
  }

  function fadeTrack() {
    const { source, gain } = playing;
    const now = audio.context.currentTime;
    gain.gain.cancelScheduledValues(now);
    gain.gain.setTargetAtTime(0, now, 0.04);
    source.stop(now + 0.24);
    playing = null;
    state.song = '';
  }

  function startTrack(item) {
    const { id, meta, buffer } = item;
    const ctx = audio.context;
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = meta.loop;
    // The MP3 has 120 ms of circular padding on each side of every loop.
    // Some decoders retain the encoder delay, some strip it.
    if (meta.loop) {
      source.loopStart = Math.max(0, (buffer.duration - meta.seconds) / 2);
      source.loopEnd = source.loopStart + meta.seconds;
    }
    const gain = gainNode(ctx, 0, audio.musicFilter);
    source.connect(gain);
    gain.gain.setTargetAtTime(1, ctx.currentTime, 0.026);
    source.onended = () => {
      gain.disconnect();
      source.disconnect();
      if (playing && playing.source === source) {
        playing = null;
        state.song = '';
        if (id === oneShot) oneShot = '';
      }
    };
    source.start(0, source.loopStart);
    playing = { id, gain, source, started: ctx.currentTime };
    state.song = id;
    state.musicError = '';
    if (nextTrack === item) nextTrack = null;
  }

  function updateMusic() {
    if (!samples || !audio || audio.context.state !== 'running') return;
    const info = currentContext();
    const race = Manager.state || {};
    const wanted = wantedSong(info, Core.computeMix(info));
    if (playing && playing.id !== wanted) fadeTrack();
    if (!wanted) {
      cancelPendingMusic();
      state.finalLap = false;
      if (oneShot) oneShot = '';
      return;
    }
    if (wanted === 'grid') {
      queueTrack('grid');
      // Do not wait for the countdown file before fetching the race.
      queueTrack(root.JETSKI_SCORE.songFor('racing', info.eventId));
      if (!playing && gridTrack && gridTrack.buffer) startTrack(gridTrack);
    } else {
      if (!playing) {
        queueTrack(wanted);
        if (nextTrack && nextTrack.id === wanted && nextTrack.buffer) startTrack(nextTrack);
      }
      // Warm the 66 KB countdown after menu playback, never before the menu.
      // Respect data saver, and never delay race state for a download.
      if (playing && wanted === 'menu' && info.phase === 'menu' &&
          audio.context.currentTime - playing.started >= 0.5 &&
          !(navigator.connection && navigator.connection.saveData)) {
        queueTrack('grid');
      }
    }
    const gates = Manager.course && Manager.course.checkpoints ? Manager.course.checkpoints.length : 0;
    const last = info.phase === 'racing' && ((race.totalLaps || 1) > 1
      ? race.lap >= race.totalLaps
      : gates > 4 && race.nextCheckpointIndex >= Math.ceil(gates * 0.75));
    state.finalLap = last;
    if (playing && playing.last !== last) {
      playing.last = last;
      glide(playing.source.playbackRate, last ? 1.05 : 1, 0.18);
    }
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

  // The sliders live in the settings dialog (quality-runtime.js).
  const controls = document.createElement('div');
  controls.dataset.audioControls = '';
  const soundSection = document.querySelector('[data-settings-sound]');
  if (soundSection) soundSection.appendChild(controls);

  function addSlider(key, label) {
    const row = document.createElement('label');
    row.className = 'jr-settings-slider';
    row.innerHTML = '<span><span>' + label + '</span><span data-audio-value>' + Math.round(preferences[key] * 100) + '%</span></span><input type="range" min="0" max="1" step="0.01" value="' + preferences[key] + '">';
    const input = row.querySelector('input');
    const value = row.querySelector('[data-audio-value]');
    input.addEventListener('input', () => {
      preferences[key] = Core.clamp01(input.value);
      if (key === 'effects') preferences.ambience = Core.ambienceForEffects(preferences.effects);
      value.textContent = Math.round(preferences[key] * 100) + '%';
      persist();
      ensureAudio();
      refreshMix();
    });
    controls.appendChild(row);
  }

  addSlider('effects', '音效');
  addSlider('music', '背景音樂');

  function openPanel() {
    ensureAudio();
    if (root.JETSKI_QUALITY) root.JETSKI_QUALITY.openPanel();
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
    oneShot = preferences.music && preferences.master ? (playerRank() === 1 ? 'win' : 'done') : '';
    updateMusic();
  });
  root.addEventListener('jetski:race-selected', syncRaceState);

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

// Rain, wind and thunder for the chosen weather, from the effects bank. Filtered noise is an offline fallback.
// Plays through the race audio's dedicated weather channel, so the player's volume settings apply.
(function (root) {
  'use strict';

  const Core = root.JETSKI_CONDITIONS_CORE;
  const Manager = root.JETSKI_RACE_MANAGER;
  if (!Core || !Manager || typeof document === 'undefined') return;

  const state = { ready: false, rain: 0, wind: 0, thunders: 0 };
  let sound = null;

  function weather() {
    const active = root.JETSKI_WEATHER && root.JETSKI_WEATHER.state.weather;
    return Core.WEATHER_BY_ID[active] || Core.WEATHER_BY_ID.clear;
  }

  function noise(context, seconds) {
    const buffer = context.createBuffer(1, Math.floor(context.sampleRate * seconds), context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    return buffer;
  }

  function filter(context, type, frequency, q) {
    const node = context.createBiquadFilter();
    node.type = type;
    node.frequency.value = frequency;
    if (q) node.Q.value = q;
    return node;
  }

  // Only once the player has already unlocked sound and picked a weather that makes some.
  function ensure() {
    if (sound) return sound;
    const audio = root.JETSKI_AUDIO;
    if (!audio || !audio.state || !audio.state.unlocked || document.hidden || typeof audio.ensureAudio !== 'function') return null;
    const graph = audio.ensureAudio();
    const out = graph && graph.weatherBus;
    if (!out) return null;
    const context = graph.context;
    if (graph.weatherSample) {
      function bed(name, rate) {
        const level = context.createGain();
        level.gain.value = 0;
        level.connect(out);
        const voice = graph.weatherSample(name, level, rate);
        voice.source.start(0, voice.from);
        return { level, source: voice.source };
      }
      sound = { context, out, sample: graph.weatherSample, rain: bed('rain', 1), wind: bed('wind', 0.81) };
      state.ready = true;
      state.recorded = true;
      return sound;
    }
    if (audio.state.assets !== 'fallback') return null;
    const buffer = noise(context, 3.1);
    function loop(chain) {
      const source = context.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      const gain = context.createGain();
      gain.gain.value = 0;
      [source, ...chain, gain, out].reduce((from, to) => { from.connect(to); return to; });
      source.start(0, Math.random() * 3);
      return gain;
    }
    const gust = filter(context, 'bandpass', 420, 0.75);
    const rainTone = filter(context, 'lowpass', 4800, 0.4);
    // One short, irregular pattern of droplets, generated once and reused.
    const drops = context.createBufferSource();
    drops.buffer = context.createBuffer(1, buffer.length, context.sampleRate);
    const data = drops.buffer.getChannelData(0);
    const white = buffer.getChannelData(0);
    for (let i = 0; i < data.length;) {
      const strength = 0.3 + 0.7 * Math.random();
      const length = Math.floor(context.sampleRate * (0.008 + Math.random() * 0.022));
      for (let j = 0; j < length && i + j < data.length; j++) {
        data[i + j] = white[i + j] * strength * Math.sin(Math.PI * j / length) * (1 - j / length);
      }
      i += length + Math.floor(context.sampleRate * Math.random() * 0.075);
    }
    const drip = context.createGain();
    drip.gain.value = 0;
    drops.loop = true;
    const dripTone = filter(context, 'bandpass', 2300, 1.4);
    drops.connect(dripTone); dripTone.connect(drip); drip.connect(out);
    drops.start();
    sound = {
      context, out, buffer, gust, drops, drip, rainTone,
      hiss: loop([filter(context, 'highpass', 1100), rainTone]),
      patter: loop([filter(context, 'bandpass', 520, 0.6)]),
      wind: loop([gust])
    };
    state.ready = true;
    return sound;
  }

  function thunder(detail) {
    if (!weather().lightning || !ensure() || !root.JETSKI_AUDIO.preferences.ambience) return;
    const { context, out, buffer } = sound;
    const near = 1 - Math.min(1, Math.max(0, (detail.distanceM - 380) / 480));
    const start = context.currentTime + Math.max(0, detail.thunderDelayS);
    if (sound.sample) {
      const level = context.createGain();
      level.gain.value = 0.31 + 0.21 * near;
      level.connect(out);
      const voice = sound.sample('thunder', level, 0.86 + 0.14 * near);
      if (sound.thunder) sound.thunder.stop();
      sound.thunder = voice.source;
      voice.source.onended = () => {
        if (sound.thunder === voice.source) sound.thunder = null;
        level.disconnect();
      };
      voice.source.start(start, voice.from, voice.length);
      state.thunders += 1;
      return;
    }
    const peak = 0.35 * (0.6 + 0.4 * near);
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    source.playbackRate.value = 0.5;
    const low = filter(context, 'lowpass', 420, 0.4);
    low.frequency.setValueAtTime(260 + 380 * near, start);
    low.frequency.exponentialRampToValueAtTime(70, start + 3.2);
    const gain = context.createGain();
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(peak, start + 0.12);
    // The rumble rolls away in three uneven swells.
    for (const [at, amount] of [[0.5, 0.42], [0.8, 0.8], [1.5, 0.3], [1.9, 0.48], [3.6, 0.0002]]) {
      gain.gain.exponentialRampToValueAtTime(Math.max(0.0001, peak * amount), start + at);
    }
    source.connect(low); low.connect(gain); gain.connect(out);
    source.start(start, Math.random() * 3);
    source.stop(start + 3.8);
    if (sound.thunder) sound.thunder.stop();
    sound.thunder = source;
    source.onended = () => {
      if (sound.thunder === source) sound.thunder = null;
      gain.disconnect();
    };
    state.thunders += 1;
  }

  root.addEventListener('jetski:lightning', event => thunder(event.detail));
  root.setInterval(() => {
    const preset = weather();
    const target = preset.sound;
    if (sound && sound.thunder && !preset.lightning) sound.thunder.stop();
    if (!sound && !target) return;
    if (!ensure()) return;
    const now = sound.context.currentTime;
    state.rain = target ? target.rain : 0;
    state.wind = target ? target.wind : 0;
    const swell = 0.7 + 0.3 * Math.sin(now * 0.55) * Math.sin(now * 0.23 + 1);
    const rain = state.rain * (0.8 + 0.2 * swell);
    if (sound.sample) {
      sound.rain.source.playbackRate.setTargetAtTime(0.87 + 0.15 * rain, now, 0.35);
      sound.rain.level.gain.setTargetAtTime(Math.sqrt(rain) * 0.40, now, 0.22);
      sound.wind.level.gain.setTargetAtTime(state.wind * swell * 0.44, now, 0.32);
      return;
    }
    // Fine drops stand out in drizzle. A darker continuous wash takes over in storms.
    sound.drops.playbackRate.setTargetAtTime(0.7 + 0.55 * rain + 0.15 * swell, now, 0.3);
    sound.drip.gain.setTargetAtTime(Math.sqrt(rain) * 0.17, now, 0.18);
    sound.rainTone.frequency.setTargetAtTime(6100 - 1750 * rain, now, 0.3);
    sound.hiss.gain.setTargetAtTime(rain * 0.085, now, 0.25);
    sound.patter.gain.setTargetAtTime(rain * 0.145, now, 0.25);
    sound.wind.gain.setTargetAtTime(state.wind * swell * 0.26, now, 0.32);
    sound.gust.frequency.setTargetAtTime(330 + 260 * state.wind * swell, now, 0.5);
  }, 250);

  root.JETSKI_WEATHER_AUDIO = { version: Core.VERSION, state, externalAssets: true };
})(typeof window !== 'undefined' ? window : globalThis);

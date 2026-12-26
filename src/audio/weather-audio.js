// Rain, wind and thunder for the chosen weather, made from filtered noise (no audio files).
// Plays through the race audio's ambience channel, so the player's volume settings apply.
(function (root) {
  'use strict';

  const Core = root.JETSKI_CONDITIONS_CORE;
  const Manager = root.JETSKI_RACE_MANAGER;
  if (!Core || !Manager || typeof document === 'undefined') return;

  const PHASE_LEVEL = { racing: 0.85, 'free-ride': 1, countdown: 0.8, preparing: 0.7, finished: 0.6, paused: 0.25, menu: 0.4 };
  const state = { ready: false, rain: 0, wind: 0, thunders: 0 };
  let sound = null;

  function weather() {
    const active = root.JETSKI_WEATHER && root.JETSKI_WEATHER.state.weather;
    return Core.WEATHER_BY_ID[active] || Core.WEATHER_BY_ID.clear;
  }

  function level() {
    const audio = root.JETSKI_AUDIO;
    const ambience = audio && audio.preferences ? Number(audio.preferences.ambience) : 0;
    return (Number.isFinite(ambience) ? ambience : 0.6) * (PHASE_LEVEL[Manager.state.phase] || 0.4);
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
    const out = graph && (graph.ambienceBus || graph.master);
    if (!out) return null;
    const context = graph.context;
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
    const gust = filter(context, 'bandpass', 420, 0.9);
    sound = {
      context, out, buffer, gust,
      hiss: loop([filter(context, 'highpass', 1100), filter(context, 'lowpass', 7200)]),
      patter: loop([filter(context, 'bandpass', 520, 0.6)]),
      wind: loop([gust])
    };
    state.ready = true;
    return sound;
  }

  function thunder(detail) {
    if (!sound) return;
    const { context, out, buffer } = sound;
    const near = 1 - Math.min(1, Math.max(0, (detail.distanceM - 380) / 480));
    const start = context.currentTime + Math.max(0, detail.thunderDelayS);
    const peak = 0.5 * (0.6 + 0.4 * near) * level();
    if (peak < 0.005) return;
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
    source.onended = () => gain.disconnect();
    state.thunders += 1;
  }

  root.addEventListener('jetski:lightning', event => thunder(event.detail));
  root.setInterval(() => {
    const target = weather().sound;
    if (!sound && !target) return;
    if (!ensure()) return;
    const now = sound.context.currentTime, volume = level();
    state.rain = (target ? target.rain : 0) * volume;
    state.wind = (target ? target.wind : 0) * volume;
    sound.hiss.gain.setTargetAtTime(state.rain * 0.05, now, 0.5);
    sound.patter.gain.setTargetAtTime(state.rain * 0.09, now, 0.5);
    // Slow uneven gusts.
    const swell = 0.7 + 0.3 * Math.sin(now * 0.55) * Math.sin(now * 0.23 + 1);
    sound.wind.gain.setTargetAtTime(state.wind * swell * 0.24, now, 0.4);
    sound.gust.frequency.setTargetAtTime(330 + 260 * state.wind * swell, now, 0.5);
  }, 250);

  root.JETSKI_WEATHER_AUDIO = { version: Core.VERSION, state, externalAssets: false };
})(typeof window !== 'undefined' ? window : globalThis);

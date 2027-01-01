// V0.11.16 T13 pure race-audio mix policy.
(function (root) {
  'use strict';

  const VERSION = 'V0.11.16-T13';
  const DEFAULT_PREFS = Object.freeze({
    master: 0.80,
    music: 0.50,
    ambience: 0.65,
    effects: 0.85
  });

  function clamp01(value) { return Math.max(0, Math.min(1, Number(value) || 0)); }

  function sanitizePreferences(input) {
    const src = input && typeof input === 'object' ? input : {};
    return {
      master: clamp01(src.master == null ? DEFAULT_PREFS.master : src.master),
      music: clamp01(src.music == null ? DEFAULT_PREFS.music : src.music),
      ambience: clamp01(src.ambience == null ? DEFAULT_PREFS.ambience : src.ambience),
      effects: clamp01(src.effects == null ? DEFAULT_PREFS.effects : src.effects)
    };
  }

  // Fold the previous master into the two visible controls once. A saved
  // zero must always be reversible from the new panel.
  function playerPreferences(input) {
    const old = sanitizePreferences(input);
    const gain = old.master / DEFAULT_PREFS.master;
    const effects = clamp01(old.effects * gain);
    return {
      master: DEFAULT_PREFS.master,
      music: clamp01(old.music * gain),
      effects,
      ambience: old.ambience === 0 ? 0 : ambienceForEffects(effects)
    };
  }

  function ambienceForEffects(effects) {
    return clamp01(effects) * (DEFAULT_PREFS.ambience / DEFAULT_PREFS.effects);
  }

  function atmosphereProfile(worldMode, eventId) {
    if (eventId === 'pacific-crown-final') return { wind: 0.90, ocean: 0.95, warmth: 0.18, tension: 1.0 };
    // V0.11.16 T17 themed-track ambience.
    if (eventId === 'harbor-city-sprint') return { wind: 0.50, ocean: 0.58, warmth: 0.46, tension: 0.46 };
    if (eventId === 'jungle-canyon-run') return { wind: 0.30, ocean: 0.44, warmth: 0.74, tension: 0.38 };
    if (eventId === 'volcano-isle-loop') return { wind: 0.72, ocean: 0.82, warmth: 0.30, tension: 0.86 };
    if (eventId === 'sunset-coast-cruise') return { wind: 0.40, ocean: 0.62, warmth: 0.94, tension: 0.22 };
    if (eventId === 'glacier-drift') return { wind: 0.94, ocean: 0.54, warmth: 0.06, tension: 0.50 };
    if (worldMode === 'hawaii-coast') return { wind: 0.48, ocean: 0.66, warmth: 0.86, tension: 0.30 };
    if (worldMode === 'taiwan-coast') return { wind: 0.74, ocean: 0.70, warmth: 0.40, tension: 0.42 };
    if (worldMode === 'sun-moon-lake') return { wind: 0.28, ocean: 0.22, warmth: 0.62, tension: 0.18 };
    return { wind: 0.58, ocean: 0.76, warmth: 0.52, tension: 0.40 };
  }

  function phaseProfile(phase) {
    if (phase === 'racing') return { ambience: 0.92, music: 1.0, effects: 1.0, intensity: 1.0, driving: 1.0 };
    if (phase === 'countdown' || phase === 'preparing') return { ambience: 0.72, music: 0.88, effects: 0.95, intensity: 0.72, driving: 0.7 };
    if (phase === 'paused') return { ambience: 0.22, music: 0.28, effects: 0.24, intensity: 0.15, driving: 0.0 };
    if (phase === 'finished') return { ambience: 0.48, music: 0.95, effects: 0.78, intensity: 0.44, driving: 0.0 };
    if (phase === 'free-ride') return { ambience: 1.0, music: 0.60, effects: 0.92, intensity: 0.32, driving: 1.0 };
    return { ambience: 0.50, music: 0.80, effects: 0.70, intensity: 0.22, driving: 0.0 };
  }

  function engineProfile(speedRatio, throttleRatio, boostActive) {
    const speed = clamp01(speedRatio);
    const throttle = clamp01(throttleRatio);
    const boost = Boolean(boostActive);
    return {
      fundamentalHz: 54 + speed * 116 + throttle * 28 + (boost ? 30 : 0),
      harmonicRatio: 1.86 + speed * 0.12,
      filterHz: 680 + speed * 1220 + throttle * 360 + (boost ? 620 : 0),
      engineGain: 0.32 + speed * 0.36 + throttle * 0.20 + (boost ? 0.12 : 0),
      waterGain: 0.04 + speed * 0.74 + (boost ? 0.12 : 0)
    };
  }

  // The two recorded engine loops: how loud each one is and how fast it plays for a firing rate in Hz.
  function engineLayers(hz, lowRoot, highRoot) {
    const f = Math.max(30, Number(hz) || 0);
    const blend = clamp01(Math.log(f / 88) / Math.log(150 / 88));
    return {
      low: Math.cos(blend * Math.PI / 2), lowRate: f / lowRoot,
      high: Math.sin(blend * Math.PI / 2), highRate: f / highRoot
    };
  }

  // A rival heard from the player's craft: louder when near, panned to its side, pitch bent as it passes.
  function rivalVoice(player, rival) {
    const dx = rival.x - player.x, dz = rival.z - player.z;
    const distance = Math.hypot(dx, dz);
    const ahead = dx * Math.sin(player.yaw) + dz * Math.cos(player.yaw);
    // Forward is (sin yaw, cos yaw), so the player's right-hand side is (-cos yaw, sin yaw).
    const right = -dx * Math.cos(player.yaw) + dz * Math.sin(player.yaw);
    const near = clamp01(1 - (distance - 4) / 46);
    const closing = Math.max(-20, Math.min(20, (Number(player.speed) || 0) - (Number(rival.speed) || 0))) * (ahead >= 0 ? 1 : -1);
    return {
      distance, ahead, right, gain: near * near,
      pan: Math.max(-0.9, Math.min(0.9, right / Math.max(6, distance))),
      rate: 1 + closing / 340 * 2
    };
  }

  // Semitones that move a cue recorded in C major into the running song's key, by the shorter way.
  function cueShift(majorPitchClass) {
    const pc = ((Math.round(Number(majorPitchClass) || 0) % 12) + 12) % 12;
    return pc > 6 ? pc - 12 : pc;
  }

  const CUES = Object.freeze({
    countdown: Object.freeze({ tones: Object.freeze([440]), duration: 0.09, gain: 0.055, spacing: 0.0 }),
    go: Object.freeze({ tones: Object.freeze([740, 980]), duration: 0.13, gain: 0.060, spacing: 0.055 }),
    checkpoint: Object.freeze({ tones: Object.freeze([660, 920]), duration: 0.10, gain: 0.050, spacing: 0.055 }),
    lap: Object.freeze({ tones: Object.freeze([560, 720, 900]), duration: 0.13, gain: 0.052, spacing: 0.070 }),
    'final-lap': Object.freeze({ tones: Object.freeze([620, 830, 1110]), duration: 0.16, gain: 0.058, spacing: 0.085 }),
    finish: Object.freeze({ tones: Object.freeze([523.25, 659.25, 783.99]), duration: 0.22, gain: 0.064, spacing: 0.13 }),
    missed: Object.freeze({ tones: Object.freeze([300, 220]), duration: 0.16, gain: 0.050, spacing: 0.12 }),
    boost: Object.freeze({ tones: Object.freeze([180, 720]), duration: 0.20, gain: 0.050, spacing: 0.0, sweep: true }),
    up: Object.freeze({ tones: Object.freeze([784, 1046.5]), duration: 0.09, gain: 0.034, spacing: 0.06 }),
    down: Object.freeze({ tones: Object.freeze([392, 293.7]), duration: 0.10, gain: 0.034, spacing: 0.07 })
  });

  function cueProfile(type) {
    return CUES[type] || CUES.checkpoint;
  }

  // Slow, non-synchronous swells move both the level and the colour of the surf.
  function surfProfile(sea, time) {
    const size = sea === 'storm' ? 1 : sea === 'rough' ? 0.75 : sea === 'gentle' ? 0 : sea === 'calm' ? 0.18 : 0.45;
    const t = Number.isFinite(time) ? time : 0;
    const crest = 0.5 + 0.34 * Math.sin(t * 1.04) + 0.16 * Math.sin(t * 1.71 + 1);
    return {
      level: (0.68 + 0.62 * size) * (0.77 + 0.46 * crest),
      cutoff: 1550 + 1600 * size + 1450 * crest,
      rate: 0.88 + size * 0.16 + crest * 0.06
    };
  }

  // Music and the continuous sounds move out of the way of short race cues.
  const DUCK = {
    countdown: [0.72, 0.82, 0.15], go: [0.65, 0.70, 0.32],
    checkpoint: [0.76, 0.78, 0.18], missed: [0.60, 0.64, 0.32],
    lap: [0.66, 0.72, 0.35], 'final-lap': [0.62, 0.68, 0.46],
    finish: [0.76, 0.48, 0.38]
  };

  function cueDuck(type) {
    const profile = Object.prototype.hasOwnProperty.call(DUCK, type) && DUCK[type];
    return profile ? { music: profile[0], background: profile[1], hold: profile[2] } : null;
  }

  function computeMix(input) {
    const i = input || {};
    const prefs = sanitizePreferences(i.preferences);
    const atmosphere = atmosphereProfile(i.worldMode, i.eventId);
    const phase = phaseProfile(i.phase);
    const speedRatio = clamp01(i.speedRatio);
    const boost = Boolean(i.boostActive);
    const musicDuck = boost && prefs.effects ? 0.82 : 1;
    const surf = surfProfile(i.sea, i.time);
    // Keep the mastered proportions throughout the slider range, including mute.
    const motorLevel = prefs.effects * (0.75 / 0.85);
    const weatherLevel = prefs.ambience * (0.55 / 0.65);
    const weatherWind = clamp01(i.weatherWind);
    // Pre-fader levels drive nodes. Report the scaled levels for observers as before.
    const windLevel = phase.ambience * atmosphere.wind * (0.55 + speedRatio * 0.49) * (1 - weatherWind * weatherLevel * 0.48);
    const oceanLevel = phase.ambience * atmosphere.ocean * surf.level;
    const engineLevel = phase.driving * (0.43 + speedRatio * 0.57);
    const waterLevel = phase.driving * (0.06 + speedRatio * 0.94);
    return {
      master: prefs.master,
      windLevel, oceanLevel, engineLevel, waterLevel, effectLevel: phase.effects,
      wind: prefs.ambience * windLevel,
      ocean: prefs.ambience * oceanLevel,
      surf,
      weather: weatherLevel * phase.ambience,
      motorLevel,
      motor: motorLevel * phase.effects,
      music: prefs.music * phase.music * musicDuck,
      effects: prefs.effects * phase.effects,
      engine: motorLevel * engineLevel,
      waterRush: prefs.effects * waterLevel,
      sfx: prefs.effects * phase.effects,
      warmth: atmosphere.warmth,
      tension: Math.max(atmosphere.tension, phase.intensity * 0.48),
      intensity: Math.max(phase.intensity, boost ? 1 : 0),
      muted: prefs.master <= 0.001
    };
  }

  const api = {
    VERSION,
    DEFAULT_PREFS,
    CUES,
    clamp01,
    sanitizePreferences,
    playerPreferences,
    ambienceForEffects,
    atmosphereProfile,
    phaseProfile,
    engineProfile,
    engineLayers,
    rivalVoice,
    cueShift,
    cueProfile,
    surfProfile,
    cueDuck,
    computeMix
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.JETSKI_AUDIO_CORE = api;
})(typeof window !== 'undefined' ? window : globalThis);

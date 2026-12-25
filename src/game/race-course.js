// V0.11.0 Race Course core. Pure progression logic; no render/physics writes.
(function (root) {
  'use strict';

  const VERSION = 'V0.11.0';

  // Fallback course for calls without one, and a fixed test fixture. The playable routes live
  // in progression-core.js.
  const OPEN_SEA_CIRCUIT = Object.freeze({
    id: 'open-sea-circuit',
    name: 'Open Sea Circuit',
    worldMode: 'open-sea',
    seaState: 'normal',
    laps: 2,
    checkpointRadiusM: 16,
    checkpoints: Object.freeze([
      Object.freeze({ id: 'start', label: 'START / FINISH', x: 0, z: 115 }),
      Object.freeze({ id: 'cp1', label: 'GATE 1', x: 70, z: 94 }),
      Object.freeze({ id: 'cp2', label: 'GATE 2', x: 119, z: 34 }),
      Object.freeze({ id: 'cp3', label: 'GATE 3', x: 106, z: -52 }),
      Object.freeze({ id: 'cp4', label: 'GATE 4', x: 29, z: -119 }),
      Object.freeze({ id: 'cp5', label: 'GATE 5', x: -65, z: -106 }),
      Object.freeze({ id: 'cp6', label: 'GATE 6', x: -121, z: -31 }),
      Object.freeze({ id: 'cp7', label: 'GATE 7', x: -92, z: 68 })
    ])
  });

  function finite(value, fallback) {
    return Number.isFinite(value) ? value : fallback;
  }

  // Route shape. A 'loop' closes back to checkpoint 0, which is both start and finish.
  // A 'sprint' runs once from checkpoint 0 to the last checkpoint and never closes.
  // Everything that walks a course (rules, AI, gates, buoys, scenery) uses these helpers,
  // so a new track only needs its points and its format.
  function checkpointsOf(course) {
    return course && Array.isArray(course.checkpoints) ? course.checkpoints : [];
  }

  // Start line, finish arch and gate beacon stand on every tour track, open sea or coast.
  function hasVenue(event) {
    return Boolean(event && ['open-sea', 'hawaii-coast', 'taiwan-coast'].includes(event.worldMode));
  }

  function isSprint(course) {
    return Boolean(course && course.format === 'sprint');
  }

  function finishIndex(course) {
    return isSprint(course) ? Math.max(0, checkpointsOf(course).length - 1) : 0;
  }

  function segmentCount(course) {
    const n = checkpointsOf(course).length;
    if (n < 2) return 0;
    return isSprint(course) ? n - 1 : n;
  }

  // Segment i runs from checkpoint i to checkpoint i + 1 (wrapping on a loop).
  function segmentAt(course, index) {
    const cps = checkpointsOf(course);
    const a = cps[index] || {};
    return { a, b: cps[(index + 1) % Math.max(1, cps.length)] || a };
  }

  // Travel direction through a gate. The last gate of a sprint has no next gate, so it
  // keeps the direction of the segment that reaches it.
  function gateYaw(course, index) {
    const last = isSprint(course) && index >= finishIndex(course);
    const { a, b } = segmentAt(course, last ? Math.max(0, index - 1) : index);
    return Math.atan2(finite(b.x, 0) - finite(a.x, 0), finite(b.z, 0) - finite(a.z, 0));
  }

  function routeLengthM(course) {
    let total = 0;
    for (let i = 0; i < segmentCount(course); i++) {
      const { a, b } = segmentAt(course, i);
      total += Math.hypot(finite(b.x, 0) - finite(a.x, 0), finite(b.z, 0) - finite(a.z, 0));
    }
    return total;
  }

  function distanceSq2D(a, b) {
    const dx = finite(a && a.x, 0) - finite(b && b.x, 0);
    const dz = finite(a && a.z, 0) - finite(b && b.z, 0);
    return dx * dx + dz * dz;
  }

  function formatRaceTime(ms) {
    const safe = Math.max(0, Math.floor(finite(ms, 0)));
    const minutes = Math.floor(safe / 60000);
    const seconds = Math.floor((safe % 60000) / 1000);
    const millis = safe % 1000;
    return `${minutes}:${String(seconds).padStart(2, '0')}.${String(millis).padStart(3, '0')}`;
  }

  function createRaceState(course) {
    const c = course || OPEN_SEA_CIRCUIT;
    return {
      phase: 'menu',
      lap: 1,
      format: isSprint(c) ? 'sprint' : 'loop',
      totalLaps: isSprint(c) ? 1 : Math.max(1, c.laps | 0),
      nextCheckpointIndex: 1,
      checkpointCount: c.checkpoints.length,
      finishIndex: finishIndex(c),
      elapsedMs: 0,
      currentLapMs: 0,
      bestLapMs: null,
      lastLapMs: null,
      lapStartMs: 0,
      raceStartMs: 0,
      finishMs: 0,
      checkpointsPassed: 0,
      wrongWayHits: 0,
      finished: false
    };
  }

  function beginRace(state, nowMs) {
    const now = finite(nowMs, 0);
    state.phase = 'racing';
    state.lap = 1;
    state.nextCheckpointIndex = 1;
    state.elapsedMs = 0;
    state.currentLapMs = 0;
    state.bestLapMs = null;
    state.lastLapMs = null;
    state.raceStartMs = now;
    state.lapStartMs = now;
    state.finishMs = 0;
    state.checkpointsPassed = 0;
    state.wrongWayHits = 0;
    state.finished = false;
    return state;
  }

  function completeLap(state, nowMs) {
    const now = finite(nowMs, state.lapStartMs);
    const lapMs = Math.max(0, now - state.lapStartMs);
    state.lastLapMs = lapMs;
    state.bestLapMs = state.bestLapMs == null ? lapMs : Math.min(state.bestLapMs, lapMs);
    if (state.lap >= state.totalLaps) {
      state.phase = 'finished';
      state.finished = true;
      state.finishMs = now;
      state.elapsedMs = Math.max(0, now - state.raceStartMs);
      state.currentLapMs = lapMs;
      return 'finish';
    }
    state.lap += 1;
    state.lapStartMs = now;
    state.currentLapMs = 0;
    state.nextCheckpointIndex = 1;
    return 'lap';
  }

  function passCheckpoint(state, checkpointIndex, nowMs, course) {
    const c = course || OPEN_SEA_CIRCUIT;
    if (state.phase !== 'racing') return { accepted: false, event: 'inactive' };
    if (checkpointIndex !== state.nextCheckpointIndex) {
      state.wrongWayHits += 1;
      return { accepted: false, event: 'wrong-checkpoint' };
    }
    state.checkpointsPassed += 1;
    if (checkpointIndex === finishIndex(c)) return { accepted: true, event: completeLap(state, nowMs) };
    state.nextCheckpointIndex = checkpointIndex + 1;
    if (state.nextCheckpointIndex >= c.checkpoints.length) state.nextCheckpointIndex = 0;
    return { accepted: true, event: 'checkpoint' };
  }

  function updateRaceClock(state, nowMs) {
    if (state.phase !== 'racing') return state;
    const now = finite(nowMs, state.raceStartMs);
    state.elapsedMs = Math.max(0, now - state.raceStartMs);
    state.currentLapMs = Math.max(0, now - state.lapStartMs);
    return state;
  }

  function targetCheckpoint(state, course) {
    const c = course || OPEN_SEA_CIRCUIT;
    return c.checkpoints[state.nextCheckpointIndex] || c.checkpoints[0];
  }

  function isInsideTarget(state, position, course) {
    const c = course || OPEN_SEA_CIRCUIT;
    const target = targetCheckpoint(state, c);
    const radius = finite(c.checkpointRadiusM, 14);
    return distanceSq2D(position, target) <= radius * radius;
  }

  const api = {
    VERSION,
    OPEN_SEA_CIRCUIT,
    isSprint,
    hasVenue,
    finishIndex,
    segmentCount,
    segmentAt,
    gateYaw,
    routeLengthM,
    distanceSq2D,
    formatRaceTime,
    createRaceState,
    beginRace,
    passCheckpoint,
    updateRaceClock,
    targetCheckpoint,
    isInsideTarget
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.JETSKI_RACE_COURSE = api;
})(typeof window !== 'undefined' ? window : globalThis);

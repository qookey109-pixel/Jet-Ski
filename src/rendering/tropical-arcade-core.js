// V0.11.16 Tropical Arcade visual-pass core. Pure helpers only; no gameplay/physics authority.
(function (root) {
  'use strict';

  const Race = root.JETSKI_RACE_COURSE ||
    (typeof require === 'function' ? require('../game/race-course.js') : null);

  const VERSION = 'V0.11.16-T1';
  const DEFAULTS = Object.freeze({
    cameraExtraDistance: 2.65,
    cameraSpeedDistance: 0.95,
    cameraExtraHeight: 0.72,
    cameraSpeedHeight: 0.24,
    laneHalfWidth: 11.5,
    buoySpacing: 16.5,
    buoyRadius: 0.58,
    gateRadius: 7.2,
    gateTube: 0.58,
    gateCenterY: 6.25,
    gateNearScale: 0.62,
    gateNearDistance: 22,
    gateFarDistance: 52,
    gateActiveScale: 1.03,
    maxBuoysDesktop: 96,
    maxBuoysMobile: 64
  });

  const COURSE_PALETTES = Object.freeze({
    'open-sea-circuit': Object.freeze({ id: 'open-sea-circuit', gateA: 0xff3b30, gateB: 0xffd334, glowA: 0x7b0904, glowB: 0x8e5700, buoy: 0xff4438, buoyGlow: 0x5e0804 }),
    'waikiki-offshore': Object.freeze({ id: 'waikiki-offshore', gateA: 0x18d6c3, gateB: 0xffe5a0, glowA: 0x08665c, glowB: 0x876225, buoy: 0xffa650, buoyGlow: 0x8e3804 }),
    'qixingtan-bluewater': Object.freeze({ id: 'qixingtan-bluewater', gateA: 0x5da9ff, gateB: 0xffb344, glowA: 0x184c99, glowB: 0x92500d, buoy: 0xf4b74c, buoyGlow: 0x734407 }),
    'pacific-crown-final': Object.freeze({ id: 'pacific-crown-final', gateA: 0xb3a0ff, gateB: 0xffd65a, glowA: 0x4c2c97, glowB: 0x946017, buoy: 0xffd65a, buoyGlow: 0x8e5700 }),
    // V0.11.16 T17 themed tracks.
    'harbor-city-sprint': Object.freeze({ id: 'harbor-city-sprint', gateA: 0xff7a1a, gateB: 0x2fd0ff, glowA: 0x8a3300, glowB: 0x0a5d80, buoy: 0xff7a1a, buoyGlow: 0x7a2e00 }),
    'jungle-canyon-run': Object.freeze({ id: 'jungle-canyon-run', gateA: 0x7dff4a, gateB: 0xffc93c, glowA: 0x2a7a10, glowB: 0x8a5a00, buoy: 0xffc93c, buoyGlow: 0x6a4400 }),
    'volcano-isle-loop': Object.freeze({ id: 'volcano-isle-loop', gateA: 0xff3d1f, gateB: 0xffb02e, glowA: 0x8a1400, glowB: 0x8a4a00, buoy: 0xff5a24, buoyGlow: 0x7a1a00 }),
    'sunset-coast-cruise': Object.freeze({ id: 'sunset-coast-cruise', gateA: 0xff4f8b, gateB: 0xffd86b, glowA: 0x8a1640, glowB: 0x8a6010, buoy: 0xff8a5a, buoyGlow: 0x7a3010 }),
    'glacier-drift': Object.freeze({ id: 'glacier-drift', gateA: 0x34d6ff, gateB: 0xff4fd8, glowA: 0x0a5f80, glowB: 0x7a1468, buoy: 0xff4fd8, buoyGlow: 0x6a0a5a })
  });
  function coursePalette(eventId) {
    return Object.prototype.hasOwnProperty.call(COURSE_PALETTES, eventId)
      ? COURSE_PALETTES[eventId] : COURSE_PALETTES['open-sea-circuit'];
  }

  function finite(value, fallback) {
    const n = Number(value);
    return Number.isFinite(n) ? n : (fallback == null ? 0 : fallback);
  }

  function clamp01(value) {
    return Math.max(0, Math.min(1, finite(value, 0)));
  }

  function isDrivingPhase(phase) {
    return phase === 'countdown' || phase === 'racing' || phase === 'paused' || phase === 'free-ride';
  }

  function cameraOffsets(speedRatio, options) {
    const cfg = Object.assign({}, DEFAULTS, options || {});
    const ratio = clamp01(speedRatio);
    return {
      distance: finite(cfg.cameraExtraDistance) + finite(cfg.cameraSpeedDistance) * ratio,
      height: finite(cfg.cameraExtraHeight) + finite(cfg.cameraSpeedHeight) * ratio
    };
  }

  function gateVisualScale(distance, active, options) {
    const cfg = Object.assign({}, DEFAULTS, options || {});
    const d = Math.max(0, finite(distance, 0));
    const nearScale = Math.max(0.45, Math.min(1, finite(cfg.gateNearScale, DEFAULTS.gateNearScale)));
    const nearDistance = Math.max(1, finite(cfg.gateNearDistance, DEFAULTS.gateNearDistance));
    const farDistance = Math.max(nearDistance + 1, finite(cfg.gateFarDistance, DEFAULTS.gateFarDistance));
    const activeScale = active ? Math.max(1, finite(cfg.gateActiveScale, DEFAULTS.gateActiveScale)) : 1;
    if (d <= nearDistance) return nearScale * activeScale;
    if (d >= farDistance) return activeScale;
    const t = clamp01((d - nearDistance) / (farDistance - nearDistance));
    return (nearScale + (1 - nearScale) * t) * activeScale;
  }

  function gatePose(course, index) {
    const cp = course && course.checkpoints && course.checkpoints[index] || {};
    return { x: finite(cp.x), z: finite(cp.z), yaw: Race.gateYaw(course, index) };
  }

  function laneHalfWidthOf(course) {
    return Math.max(DEFAULTS.laneHalfWidth, finite(course && course.laneHalfWidth, DEFAULTS.laneHalfWidth));
  }

  function sampleLaneMarkers(course, options) {
    const cfg = Object.assign({}, DEFAULTS, { laneHalfWidth: laneHalfWidthOf(course) }, options || {});
    const checkpoints = course && Array.isArray(course.checkpoints) ? course.checkpoints : [];
    if (checkpoints.length < 2) return [];

    const laneHalfWidth = Math.max(2, finite(cfg.laneHalfWidth, DEFAULTS.laneHalfWidth));
    const spacing = Math.max(5, finite(cfg.buoySpacing, DEFAULTS.buoySpacing));
    const maxBuoys = Math.max(2, Math.floor(finite(cfg.maxBuoys, cfg.maxBuoysDesktop)));
    // Allocate complete left/right pairs across the whole route.
    // Preserve one pair per non-degenerate segment if the budget allows it.
    const segments = [];
    for (let i = 0; i < Race.segmentCount(course); i++) {
      const { a, b } = Race.segmentAt(course, i);
      const ax = finite(a.x), az = finite(a.z), bx = finite(b.x), bz = finite(b.z);
      const dx = bx - ax, dz = bz - az, length = Math.hypot(dx, dz);
      if (length < 1) continue;
      segments.push({ i, ax, az, dx, dz, length, desired: Math.max(1, Math.floor(length / spacing)), count: 0 });
    }
    const pairBudget = Math.floor(maxBuoys / 2);
    const target = Math.min(pairBudget, segments.reduce((sum, segment) => sum + segment.desired, 0));
    // Small budgets cover evenly spaced segments rather than only the start.
    if (target < segments.length) {
      for (let i = 0; i < target; i++) segments[Math.floor((i + 0.5) * segments.length / target)].count = 1;
    } else {
      for (const segment of segments) segment.count = 1;
      // Allocate spare pairs to the largest remaining gap, with stable tie-breaking.
      for (let remaining = target - segments.length; remaining > 0; remaining--) {
        let best = null;
        for (const segment of segments) {
          if (segment.count >= segment.desired) continue;
          if (!best || segment.length / (segment.count + 1) > best.length / (best.count + 1)) best = segment;
        }
        if (!best) break;
        best.count++;
      }
    }
    const markers = [];
    for (const segment of segments) {
      const { i, ax, az, dx, dz, length, count } = segment;
      const nx = dz / length, nz = -dx / length;
      const yaw = Math.atan2(dx, dz);
      for (let j = 1; j <= count; j++) {
        const t = j / (count + 1);
        const cx = ax + dx * t, cz = az + dz * t;
        for (const side of [-1, 1]) markers.push({
          x: cx + nx * laneHalfWidth * side, z: cz + nz * laneHalfWidth * side,
          yaw, side, segment: i, t
        });
      }
    }
    return markers;
  }

  const api = {
    VERSION,
    DEFAULTS,
    coursePalette,
    clamp01,
    isDrivingPhase,
    cameraOffsets,
    gateVisualScale,
    gatePose,
    laneHalfWidthOf,
    sampleLaneMarkers,
    visualOnly: true,
    checkpointRulesUntouched: true,
    boostAuthorityUntouched: true,
    physicsUntouched: true
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.JETSKI_TROPICAL_ARCADE_CORE = api;
})(typeof window !== 'undefined' ? window : globalThis);

// Coast-following routes. Turns {along, offshore} points into world positions that hug the
// real OSM coastline and stay on the water. Pure geometry: no render, physics or race rules.
//   along    metres along the coast trend, from the shore point nearest the site origin
//   offshore metres out to sea from the coast at that place
(function (root) {
  'use strict';

  const Coast = root.REAL_WORLD_COAST ||
    (typeof require === 'function' ? require('../real-world-coast.js') : null);

  const DEFAULTS = Object.freeze({
    rayReachM: 2600,
    shoreWindowM: 60,
    minClearanceM: 45,
    laneCheckM: 26,
    guardRangeM: 1200,
    sampleStepM: 12,
    pushStepM: 12,
    maxPushes: 80,
    shoreStepM: 40,
    shrinkSteps: Object.freeze([1, 0.8, 0.6, 0.45])
  });

  function frameFor(origin, heading) {
    return {
      x: origin.x, z: origin.z, heading,
      nx: Math.sin(heading), nz: Math.cos(heading),
      rx: Math.cos(heading), rz: -Math.sin(heading)
    };
  }

  function toWorld(frame, along, seaward) {
    return {
      x: frame.x + frame.rx * along + frame.nx * seaward,
      z: frame.z + frame.rz * along + frame.nz * seaward
    };
  }

  // Outermost coast crossing at one place along the coast, looking in from the open sea.
  function coastAt(frame, along, lines, reach) {
    let best = null;
    for (const line of lines) {
      const pts = line.points || line;
      for (let i = 0; i < pts.length - 1; i++) {
        const ax = pts[i].x - frame.x, az = pts[i].z - frame.z;
        const bx = pts[i + 1].x - frame.x, bz = pts[i + 1].z - frame.z;
        const ra = ax * frame.rx + az * frame.rz - along;
        const rb = bx * frame.rx + bz * frame.rz - along;
        if ((ra > 0) === (rb > 0)) continue;
        const t = ra / (ra - rb);
        const fa = ax * frame.nx + az * frame.nz, fb = bx * frame.nx + bz * frame.nz;
        const seaward = fa + (fb - fa) * t;
        if (Math.abs(seaward) <= reach && (best === null || seaward > best)) best = seaward;
      }
    }
    return best;
  }

  function coastProfile(frame, from, to, lines, cfg) {
    const step = 20;
    const values = [];
    for (let along = from; along <= to + 1e-6; along += step) values.push(coastAt(frame, along, lines, cfg.rayReachM));
    // Where the OSM extract has a gap, reuse the nearest known shore.
    const known = values.map((v, i) => (v === null ? -1 : i)).filter(i => i >= 0);
    if (!known.length) return null;
    const filled = values.map((v, i) => v !== null ? v
      : values[known.reduce((a, b) => Math.abs(b - i) < Math.abs(a - i) ? b : a)]);
    return {
      at(along) {
        const p = Math.max(0, Math.min(filled.length - 1, (along - from) / step));
        const i = Math.floor(p), j = Math.min(filled.length - 1, i + 1);
        return filled[i] + (filled[j] - filled[i]) * (p - i);
      },
      outermost(along, window) {
        let best = this.at(along);
        for (let d = -window; d <= window; d += step) best = Math.max(best, this.at(along + d));
        return best;
      }
    };
  }

  // Rotate the first guess onto the overall coast trend, so one jagged shore segment
  // cannot swing the whole route.
  function trendHeading(frame, from, to, lines, cfg) {
    let n = 0, sr = 0, sf = 0, srr = 0, srf = 0;
    for (let along = from; along <= to; along += 50) {
      const f = coastAt(frame, along, lines, cfg.rayReachM);
      if (f === null) continue;
      n += 1; sr += along; sf += f; srr += along * along; srf += along * f;
    }
    const spread = n * srr - sr * sr;
    if (n < 3 || spread < 1e-6) return frame.heading;
    const slope = Math.max(-1, Math.min(1, (n * srf - sr * sf) / spread));
    return frame.heading - Math.atan(slope);
  }

  // Plain distance to the shore; no per-segment objects, because the push loop asks often.
  function shoreDistance(x, z, lines) {
    let best = Infinity;
    for (const line of lines) {
      const pts = line.points || line;
      for (let i = 0; i < pts.length - 1; i++) {
        const a = pts[i], dx = pts[i + 1].x - a.x, dz = pts[i + 1].z - a.z;
        const len2 = dx * dx + dz * dz;
        const t = len2 > 1e-12 ? Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / len2)) : 0;
        const px = x - a.x - dx * t, pz = z - a.z - dz * t;
        best = Math.min(best, px * px + pz * pz);
      }
    }
    return Math.sqrt(best);
  }

  // Clear when the lane keeps its distance from shore and the shore guard would let the
  // craft drive every part of it, including the lane edges.
  function segmentClear(a, b, lines, cfg) {
    const dx = b.x - a.x, dz = b.z - a.z;
    const length = Math.hypot(dx, dz) || 1;
    const steps = Math.max(1, Math.ceil(length / cfg.sampleStepM));
    for (let i = 0; i <= steps; i++) {
      if (shoreDistance(a.x + dx * i / steps, a.z + dz * i / steps, lines) < cfg.minClearanceM) return false;
    }
    for (let i = 0; i <= steps; i++) {
      for (const side of [-1, 0, 1]) {
        const x = a.x + dx * i / steps + dz / length * cfg.laneCheckM * side;
        const z = a.z + dz * i / steps - dx / length * cfg.laneCheckM * side;
        if (!Coast.isWaterSide({ x, z }, lines, 0, cfg.guardRangeM)) return false;
      }
    }
    return true;
  }

  function attempt(points, coastlines, frame0, shrink, cfg) {
    const alongs = points.map(p => p.along * shrink);
    const from = Math.min(...alongs) - 200, to = Math.max(...alongs) + 200;
    const frame = frameFor(frame0, trendHeading(frame0, from, to, coastlines, cfg));
    const profile = coastProfile(frame, from, to, coastlines, cfg);
    if (!profile) return null;
    const seaward = points.map((p, i) => profile.outermost(alongs[i], cfg.shoreWindowM) + p.offshore);
    const at = i => toWorld(frame, alongs[i], seaward[i]);
    for (let push = 0; ; push++) {
      const move = new Set();
      for (let i = 0; i < points.length - 1; i++) {
        if (!segmentClear(at(i), at(i + 1), coastlines, cfg)) { move.add(i); move.add(i + 1); }
      }
      if (!move.size) break;
      if (push >= cfg.maxPushes) return null;
      for (const i of move) seaward[i] += cfg.pushStepM;
    }
    const shore = [];
    for (let along = from; along <= to + 1e-6; along += cfg.shoreStepM) {
      const p = toWorld(frame, along, profile.at(along));
      shore.push({ x: p.x, z: p.z, nx: frame.nx, nz: frame.nz });
    }
    // Scenery expects the shore from the route's start to its end, whichever way it runs.
    if (alongs[alongs.length - 1] < alongs[0]) shore.reverse();
    return { points: points.map((_, i) => at(i)), shore, heading: frame.heading, shrink };
  }

  // Returns { points, shore, heading, shrink } in world coordinates, or null when no
  // version of the route fits this coastline. Deterministic for the same coastline data.
  function resolve(points, coastlines, options) {
    const cfg = Object.assign({}, DEFAULTS, options || {});
    if (!Coast || !Array.isArray(points) || points.length < 2) return null;
    if (!Array.isArray(coastlines) || !coastlines.length) return null;
    const nearest = Coast.nearestCoast({ x: 0, z: 0 }, coastlines);
    if (!nearest) return null;
    const frame = frameFor(nearest, Math.atan2(nearest.waterNormal.x, nearest.waterNormal.z));
    for (const shrink of cfg.shrinkSteps) {
      const result = attempt(points, coastlines, frame, shrink, cfg);
      if (result) return result;
    }
    return null;
  }

  const api = { DEFAULTS, resolve, courseMutation: false, physicsUntouched: true };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.JETSKI_COAST_ROUTE = api;
})(typeof window !== 'undefined' ? window : globalThis);

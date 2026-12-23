// V0.11.16 T17 themed-track scenery core. Pure, deterministic placement only.
// Visual-only: no collision, physics, checkpoint, AI or race-rule authority.
// Every prop is built from Three.js primitives at runtime; no external assets.
(function (root) {
  'use strict';

  const VERSION = 'V0.11.16-T17';
  const DEFAULTS = Object.freeze({
    laneHalfWidth: 11.5,
    minClearance: 24,
    offsetAttempts: 6,
    offsetStep: 9
  });

  // A prop is a group of primitive parts placed together. Each part becomes one
  // InstancedMesh in the runtime, so draw calls stay at (parts per theme).
  // Prop fields: placement 'side' (beside the lane), 'center' (course centroid) or
  // 'far' (ring/arc beyond the course), radius (m, footprint for clearance), sink (m).
  // Part fields: shape, color, emissive, emissiveIntensity, opacity, pos [x,y,z]
  // (metres, local to the prop), size [w,h,d] (metres), rot [x,y,z], animate.
  function part(spec) { return Object.freeze(Object.assign({ pos: [0, 0, 0], rot: [0, 0, 0] }, spec)); }
  function prop(spec) { return Object.freeze(Object.assign({}, spec, { parts: Object.freeze(spec.parts.map(part)) })); }

  const THEMES = Object.freeze({
    harbor: Object.freeze({
      id: 'harbor',
      label: 'Harbor City',
      props: Object.freeze([
        prop({ id: 'breakwater', placement: 'side', desktop: 6, mobile: 4, radius: 18, offset: [38, 58], scale: [0.85, 1.2],
          parts: [
            { shape: 'box', color: 0x9aa3a8, pos: [0, 0.6, 0], size: [36, 3.4, 6.5] },
            { shape: 'box', color: 0xf2c230, pos: [17, 3.4, 0], size: [1.2, 2.4, 1.2], emissive: 0x6a4a00, emissiveIntensity: 0.6 }
          ] }),
        prop({ id: 'container-pier', placement: 'side', desktop: 5, mobile: 3, radius: 12, offset: [44, 70], scale: [0.9, 1.15],
          parts: [
            { shape: 'box', color: 0x6f777c, pos: [0, 0.5, 0], size: [22, 2.2, 13] },
            { shape: 'box', color: 0xd9482b, pos: [-4, 3.1, -2.6], size: [12, 2.6, 4.6] },
            { shape: 'box', color: 0x2b6fd9, pos: [4, 3.1, 2.6], size: [12, 2.6, 4.6] },
            { shape: 'box', color: 0xf2b631, pos: [-1, 5.7, 0], size: [12, 2.6, 4.6] }
          ] }),
        prop({ id: 'crane', placement: 'side', desktop: 3, mobile: 2, radius: 12, offset: [52, 78], scale: [0.9, 1.1],
          parts: [
            { shape: 'box', color: 0x6f777c, pos: [0, 0.5, 0], size: [10, 2, 10] },
            { shape: 'box', color: 0xf2a922, pos: [0, 13, 0], size: [2.2, 24, 2.2] },
            { shape: 'box', color: 0xf2a922, pos: [7, 24.6, 0], size: [22, 1.6, 1.6] },
            { shape: 'box', color: 0x39424a, pos: [-4.5, 23.4, 0], size: [3.5, 3, 3] },
            { shape: 'sphere', color: 0xff4136, emissive: 0xff2a1a, emissiveIntensity: 2.2, pos: [17.6, 25.6, 0], size: [0.9, 0.9, 0.9], animate: 'blink' }
          ] }),
        prop({ id: 'lighthouse', placement: 'side', desktop: 2, mobile: 1, radius: 7, offset: [34, 48], scale: [1, 1.1],
          parts: [
            { shape: 'cylinder', color: 0x4a4a46, pos: [0, 0.4, 0], size: [7, 2.4, 7] },
            { shape: 'cylinder', color: 0xf5f1e8, pos: [0, 9.5, 0], size: [3.2, 17, 3.2] },
            { shape: 'cylinder', color: 0xd7372c, pos: [0, 10, 0], size: [3.35, 3, 3.35] },
            { shape: 'sphere', color: 0xfff1b0, emissive: 0xffd34a, emissiveIntensity: 2.6, pos: [0, 19.2, 0], size: [2.4, 2.4, 2.4], animate: 'pulse' },
            { shape: 'cone', color: 0xd7372c, pos: [0, 21.6, 0], size: [3.4, 2.6, 3.4] }
          ] }),
        prop({ id: 'skyline', placement: 'far', desktop: 16, mobile: 9, radius: 10, arc: [0.15, 1.7], farOffset: [40, 90], scale: [0.7, 1.6],
          parts: [
            { shape: 'box', color: 0x60738a, emissive: 0x1c2c40, emissiveIntensity: 0.55, pos: [0, 22, 0], size: [14, 44, 14] },
            { shape: 'box', color: 0x86a1b8, emissive: 0x3a5a78, emissiveIntensity: 0.45, pos: [9, 15, 6], size: [9, 30, 9] }
          ] })
      ])
    }),
    jungle: Object.freeze({
      id: 'jungle',
      label: 'Jungle Canyon',
      props: Object.freeze([
        prop({ id: 'canyon-wall', placement: 'side', desktop: 14, mobile: 9, radius: 14, offset: [40, 56], scale: [0.85, 1.3],
          parts: [
            { shape: 'ico', color: 0x8a6a4a, pos: [0, 10, 0], size: [26, 34, 22] },
            { shape: 'ico', color: 0x2f7d3a, pos: [0, 26.5, 0], size: [24, 8, 20] }
          ] }),
        prop({ id: 'jungle-tree', placement: 'side', desktop: 16, mobile: 9, radius: 6, offset: [36, 64], scale: [0.8, 1.35],
          parts: [
            { shape: 'cylinder', color: 0x6a4a2a, pos: [0, 5.5, 0], size: [1.1, 11, 1.1] },
            { shape: 'sphere', color: 0x1f8a3c, pos: [0, 12.5, 0], size: [8, 6.5, 8] },
            { shape: 'sphere', color: 0x37a84c, pos: [1.6, 15.2, -1], size: [5.5, 4.5, 5.5] }
          ] }),
        prop({ id: 'waterfall', placement: 'side', desktop: 2, mobile: 1, radius: 12, offset: [44, 54], scale: [1, 1.1], facesCourse: true,
          parts: [
            { shape: 'box', color: 0x6e5a42, pos: [0, 14, 0], size: [22, 30, 12] },
            { shape: 'box', color: 0xdff6ff, emissive: 0x9fe6ff, emissiveIntensity: 0.9, opacity: 0.72, pos: [0, 13, 6.4], size: [6, 26, 0.6], animate: 'shimmer' },
            { shape: 'cylinder', color: 0xffffff, opacity: 0.55, pos: [0, 0.3, 8], size: [10, 0.6, 5], animate: 'shimmer' },
            { shape: 'ico', color: 0x2f7d3a, pos: [0, 30, 0], size: [22, 6, 13] }
          ] }),
        prop({ id: 'jungle-peak', placement: 'far', desktop: 9, mobile: 5, radius: 30, farOffset: [50, 110], scale: [0.8, 1.4],
          parts: [
            { shape: 'cone', color: 0x2e5a3a, pos: [0, 32, 0], size: [70, 64, 70] },
            { shape: 'cone', color: 0x427a4a, pos: [0, 52, 0], size: [30, 26, 30] }
          ] })
      ])
    }),
    volcano: Object.freeze({
      id: 'volcano',
      label: 'Volcano Isle',
      props: Object.freeze([
        prop({ id: 'volcano', placement: 'center', desktop: 1, mobile: 1, radius: 58, scale: [0.6, 1],
          parts: [
            { shape: 'cylinder', color: 0x2b2421, pos: [0, 1, 0], size: [116, 4, 116] },
            { shape: 'cone', color: 0x3b3330, pos: [0, 34, 0], size: [104, 68, 104] },
            { shape: 'cylinder', color: 0xff5a1a, emissive: 0xff3c0a, emissiveIntensity: 2.4, pos: [0, 61.5, 0], size: [18, 1.4, 18], animate: 'pulse' },
            { shape: 'box', color: 0xff6a20, emissive: 0xff4a10, emissiveIntensity: 2.0, pos: [12, 44, 12], size: [3, 30, 2], rot: [0.62, 0.78, 0], animate: 'pulse' },
            { shape: 'box', color: 0xff6a20, emissive: 0xff4a10, emissiveIntensity: 2.0, pos: [-14, 42, 6], size: [3, 32, 2], rot: [0.58, -1.2, 0], animate: 'pulse' },
            { shape: 'sphere', color: 0x6d6560, opacity: 0.55, pos: [0, 74, 0], size: [18, 14, 18], animate: 'smoke' },
            { shape: 'sphere', color: 0x857c76, opacity: 0.45, pos: [6, 88, -4], size: [26, 18, 26], animate: 'smoke' },
            { shape: 'sphere', color: 0x9a918b, opacity: 0.35, pos: [14, 104, -8], size: [34, 22, 34], animate: 'smoke' }
          ] }),
        prop({ id: 'lava-rock', placement: 'side', desktop: 12, mobile: 7, radius: 7, offset: [32, 58], scale: [0.7, 1.4],
          parts: [
            { shape: 'ico', color: 0x2a2624, pos: [0, 2.4, 0], size: [12, 9, 10] },
            { shape: 'ico', color: 0xff6a20, emissive: 0xff4010, emissiveIntensity: 1.6, pos: [0, 0.4, 0], size: [8, 2, 7], animate: 'pulse' }
          ] }),
        prop({ id: 'ash-isle', placement: 'far', desktop: 7, mobile: 4, radius: 26, farOffset: [60, 120], scale: [0.7, 1.3],
          parts: [
            { shape: 'cone', color: 0x2f2826, pos: [0, 20, 0], size: [62, 40, 62] },
            { shape: 'cylinder', color: 0xff5a1a, emissive: 0xff3c0a, emissiveIntensity: 1.5, pos: [0, 39.6, 0], size: [8, 0.8, 8] }
          ] })
      ])
    }),
    sunset: Object.freeze({
      id: 'sunset',
      label: 'Sunset Coast',
      props: Object.freeze([
        prop({ id: 'sandstone-cliff', placement: 'side', desktop: 9, mobile: 6, radius: 15, offset: [42, 66], scale: [0.85, 1.3],
          parts: [
            { shape: 'box', color: 0xc9844f, pos: [0, 8, 0], size: [30, 20, 18] },
            { shape: 'box', color: 0xe0a86d, pos: [2, 19, -1], size: [24, 3, 15] },
            { shape: 'ico', color: 0x2c4a2a, pos: [-6, 22, 0], size: [8, 5, 8] }
          ] }),
        prop({ id: 'sea-arch', placement: 'side', desktop: 2, mobile: 1, radius: 16, offset: [44, 56], scale: [1, 1.15], facesCourse: true,
          parts: [
            { shape: 'arch', color: 0xb56e3e, pos: [0, 0, 0], size: [15, 15, 7] }
          ] }),
        prop({ id: 'sunset-palm', placement: 'side', desktop: 12, mobile: 7, radius: 5, offset: [34, 60], scale: [0.85, 1.3],
          parts: [
            { shape: 'cylinder', color: 0x5a3a24, pos: [0.4, 4.5, 0], size: [0.8, 9, 0.8], rot: [0, 0, -0.12] },
            { shape: 'sphere', color: 0x274021, pos: [1.2, 9.4, 0], size: [6.5, 2.4, 6.5] },
            { shape: 'cylinder', color: 0xe8c27a, pos: [0, 0.2, 0], size: [7, 0.8, 7] }
          ] }),
        prop({ id: 'beach-house', placement: 'side', desktop: 4, mobile: 2, radius: 9, offset: [50, 74], scale: [0.9, 1.1],
          parts: [
            { shape: 'box', color: 0xb99a7a, pos: [0, 1, 0], size: [14, 2, 12] },
            { shape: 'box', color: 0xf6efe4, pos: [0, 4.6, 0], size: [9, 5, 8] },
            { shape: 'cone', color: 0xd0583c, pos: [0, 8.6, 0], size: [13, 3, 12], segments: 4 },
            { shape: 'box', color: 0xffd27a, emissive: 0xffa030, emissiveIntensity: 1.8, pos: [0, 4.4, 4.05], size: [2.4, 1.6, 0.1], animate: 'pulse' }
          ] }),
        prop({ id: 'headland', placement: 'far', desktop: 6, mobile: 4, radius: 30, arc: [2.6, 2.6], farOffset: [40, 90], scale: [0.8, 1.3],
          parts: [
            { shape: 'box', color: 0x7a4a3a, pos: [0, 14, 0], size: [70, 28, 40] },
            { shape: 'box', color: 0x5a3a34, pos: [18, 24, 6], size: [34, 16, 26] }
          ] })
      ])
    }),
    glacier: Object.freeze({
      id: 'glacier',
      label: 'Polar Glacier',
      props: Object.freeze([
        prop({ id: 'iceberg', placement: 'side', desktop: 12, mobile: 8, radius: 11, offset: [36, 60], scale: [0.7, 1.4],
          parts: [
            { shape: 'ico', color: 0xaed8ef, pos: [0, 0.5, 0], size: [24, 5, 20] },
            { shape: 'ico', color: 0xeaf7ff, pos: [0, 7, 0], size: [17, 17, 14] },
            { shape: 'ico', color: 0xf8fdff, pos: [3, 15, -2], size: [8, 9, 7] }
          ] }),
        prop({ id: 'ice-floe', placement: 'side', desktop: 16, mobile: 9, radius: 4, offset: [26, 40], scale: [0.6, 1.3], sink: 0.2,
          parts: [
            { shape: 'cylinder', color: 0xf2faff, pos: [0, 0.2, 0], size: [8, 0.9, 6], segments: 7 }
          ] }),
        prop({ id: 'ice-shelf', placement: 'far', desktop: 9, mobile: 5, radius: 24, arc: [3.6, 2.4], farOffset: [30, 70], scale: [0.8, 1.3],
          parts: [
            { shape: 'box', color: 0xdbeefa, pos: [0, 11, 0], size: [56, 24, 28] },
            { shape: 'box', color: 0x9fcde8, pos: [0, 4, 14.2], size: [56, 8, 0.6] }
          ] }),
        prop({ id: 'snow-peak', placement: 'far', desktop: 7, mobile: 4, radius: 34, farOffset: [90, 150], scale: [0.8, 1.4],
          parts: [
            { shape: 'cone', color: 0x7f93a6, pos: [0, 30, 0], size: [80, 60, 80] },
            { shape: 'cone', color: 0xf6fbff, pos: [0, 49, 0], size: [36, 24, 36] }
          ] })
      ])
    })
  });

  function finite(value, fallback) {
    const n = Number(value);
    return Number.isFinite(n) ? n : (fallback == null ? 0 : fallback);
  }

  // Deterministic 0..1 sequence; no Math.random so placements are reproducible.
  function hash01(a, b) {
    const x = Math.sin((a + 1) * 12.9898 + (b + 1) * 78.233) * 43758.5453;
    return x - Math.floor(x);
  }

  function distancePointToSegment(px, pz, ax, az, bx, bz) {
    const dx = bx - ax, dz = bz - az;
    const lengthSq = dx * dx + dz * dz;
    if (lengthSq < 1e-8) return Math.hypot(px - ax, pz - az);
    const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / lengthSq));
    return Math.hypot(px - (ax + dx * t), pz - (az + dz * t));
  }

  function minDistanceToCourse(x, z, course) {
    const cps = course && Array.isArray(course.checkpoints) ? course.checkpoints : [];
    if (cps.length < 2) return Infinity;
    let best = Infinity;
    for (let i = 0; i < cps.length; i++) {
      const a = cps[i] || {}, b = cps[(i + 1) % cps.length] || a;
      best = Math.min(best, distancePointToSegment(finite(x), finite(z), finite(a.x), finite(a.z), finite(b.x), finite(b.z)));
    }
    return best;
  }

  function courseBounds(course) {
    const cps = course && Array.isArray(course.checkpoints) ? course.checkpoints : [];
    let cx = 0, cz = 0;
    for (const cp of cps) { cx += finite(cp && cp.x); cz += finite(cp && cp.z); }
    if (cps.length) { cx /= cps.length; cz /= cps.length; }
    let radius = 0;
    for (const cp of cps) radius = Math.max(radius, Math.hypot(finite(cp && cp.x) - cx, finite(cp && cp.z) - cz));
    return { x: cx, z: cz, radius };
  }

  function themeFor(event) {
    const id = event && typeof event.theme === 'string' ? event.theme : '';
    return Object.prototype.hasOwnProperty.call(THEMES, id) ? THEMES[id] : null;
  }

  function lerp(a, b, t) { return a + (b - a) * t; }

  function placeSide(course, spec, count, cfg, salt) {
    const cps = course.checkpoints;
    const n = cps.length;
    const out = [];
    const clearance = Math.max(cfg.laneHalfWidth + 8, finite(cfg.minClearance, DEFAULTS.minClearance));
    for (let slot = 0; slot < count; slot++) {
      const segment = Math.floor(((slot + 0.5) / count) * n) % n;
      const a = cps[segment], b = cps[(segment + 1) % n];
      const dx = finite(b.x) - finite(a.x), dz = finite(b.z) - finite(a.z);
      const length = Math.hypot(dx, dz);
      if (length < 2) continue;
      const nx = dz / length, nz = -dx / length;
      const side = (slot + salt) % 2 === 0 ? 1 : -1;
      const t = 0.2 + 0.6 * hash01(slot, salt);
      const scale = lerp(spec.scale[0], spec.scale[1], hash01(slot + 17, salt));
      const radius = spec.radius * scale;
      const px = finite(a.x) + dx * t, pz = finite(a.z) + dz * t;
      let placed = null;
      for (let attempt = 0; attempt < cfg.offsetAttempts && !placed; attempt++) {
        const offset = lerp(spec.offset[0], spec.offset[1], hash01(slot + 31, salt + attempt)) + attempt * cfg.offsetStep;
        for (const s of [side, -side]) {
          const x = px + nx * s * offset, z = pz + nz * s * offset;
          const courseDistance = minDistanceToCourse(x, z, course);
          if (courseDistance < clearance + radius) continue;
          if (out.some(p => Math.hypot(p.x - x, p.z - z) < (p.radius + radius) * 0.9)) continue;
          // facesCourse props (waterfalls, arches) turn their front toward the lane.
          const yaw = spec.facesCourse ? Math.atan2(-nx * s, -nz * s) : hash01(slot + 53, salt) * Math.PI * 2;
          placed = { x, z, yaw, scale, radius, courseDistance, segment, side: s };
          break;
        }
      }
      if (placed) out.push(placed);
    }
    return out;
  }

  function placeCenter(course, spec, cfg) {
    const c = courseBounds(course);
    const courseDistance = minDistanceToCourse(c.x, c.z, course);
    const clearance = Math.max(cfg.laneHalfWidth + 8, finite(cfg.minClearance, DEFAULTS.minClearance));
    const room = courseDistance - clearance;
    const scale = Math.min(spec.scale[1], room / spec.radius);
    if (!(scale >= spec.scale[0])) return [];
    return [{ x: c.x, z: c.z, yaw: 0.4, scale, radius: spec.radius * scale, courseDistance, segment: -1, side: 0 }];
  }

  function placeFar(course, spec, count, cfg, salt) {
    const c = courseBounds(course);
    const arc = spec.arc || [0, Math.PI * 2];
    const out = [];
    for (let i = 0; i < count; i++) {
      const fraction = arc[1] >= Math.PI * 2 - 1e-6 ? i / count : (count === 1 ? 0.5 : i / (count - 1));
      const angle = arc[0] + arc[1] * fraction + (hash01(i, salt) - 0.5) * 0.18;
      const scale = lerp(spec.scale[0], spec.scale[1], hash01(i + 11, salt));
      const distance = c.radius + lerp(spec.farOffset[0], spec.farOffset[1], hash01(i + 23, salt)) + spec.radius * scale;
      const x = c.x + Math.sin(angle) * distance, z = c.z + Math.cos(angle) * distance;
      const courseDistance = minDistanceToCourse(x, z, course);
      if (courseDistance < spec.radius * scale + cfg.minClearance) continue;
      out.push({ x, z, yaw: hash01(i + 41, salt) * Math.PI * 2, scale, radius: spec.radius * scale, courseDistance, segment: -1, side: 0 });
    }
    return out;
  }

  // Returns [{ prop, placements }] for the course. Pure; never mutates the course.
  function derivePlacements(event, course, options) {
    const theme = themeFor(event);
    const cps = course && Array.isArray(course.checkpoints) ? course.checkpoints : [];
    if (!theme || cps.length < 2) return [];
    const cfg = Object.assign({}, DEFAULTS, options || {});
    const mobile = Boolean(cfg.mobile);
    const budgetScale = Math.max(0, Math.min(1, finite(cfg.budgetScale, 1)));
    return theme.props.map((spec, index) => {
      const base = mobile ? spec.mobile : spec.desktop;
      const count = spec.placement === 'center' ? 1 : Math.max(1, Math.round(base * budgetScale));
      const placements = spec.placement === 'center' ? placeCenter(course, spec, cfg)
        : spec.placement === 'far' ? placeFar(course, spec, count, cfg, index + 3)
          : placeSide(course, spec, count, cfg, index + 3);
      return { prop: spec, placements };
    });
  }

  function budget(themeId, mobile) {
    const theme = THEMES[themeId];
    if (!theme) return { props: 0, parts: 0, instances: 0 };
    let parts = 0, instances = 0;
    for (const spec of theme.props) {
      const count = spec.placement === 'center' ? 1 : (mobile ? spec.mobile : spec.desktop);
      parts += spec.parts.length;
      instances += count * spec.parts.length;
    }
    return { props: theme.props.length, parts, instances };
  }

  function shouldShowForEvent(event, realWorld3DActive) {
    if (realWorld3DActive) return false;
    return Boolean(themeFor(event));
  }

  const api = {
    VERSION,
    DEFAULTS,
    THEMES,
    hash01,
    distancePointToSegment,
    minDistanceToCourse,
    courseBounds,
    themeFor,
    derivePlacements,
    budget,
    shouldShowForEvent,
    visualOnly: true,
    collisionAdded: false,
    physicsUntouched: true,
    gameplayUntouched: true,
    raceRulesUntouched: true,
    externalAssets: false,
    courseMutation: false
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.JETSKI_THEMED_TRACK_CORE = api;
})(typeof window !== 'undefined' ? window : globalThis);

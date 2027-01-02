// V0.11.16 T17 themed-track scenery core. Pure, deterministic placement only.
// Visual-only: no collision, physics, checkpoint, AI or race-rule authority.
// Every prop is a model generated in code (scenery-models.js); no external assets.
(function (root) {
  'use strict';

  const Race = root.JETSKI_RACE_COURSE ||
    (typeof require === 'function' ? require('../game/race-course.js') : null);

  const VERSION = 'V0.11.16-T17';
  const DEFAULTS = Object.freeze({
    laneHalfWidth: 11.5,
    minClearance: 24,
    offsetAttempts: 6,
    offsetStep: 9
  });

  // A prop is one procedural model from scenery-models.js. Each kind it has ('solid', 'lava',
  // 'mist') and each variant becomes one InstancedMesh in the runtime, so draw calls stay at
  // (parts per theme) however many copies stand along the route.
  // Prop fields: radius (m, footprint for clearance), sink (m below
  // the mean sea level, or below the moving water for float props), lod (triangle factor for props
  // with many copies), passThrough (drawn solid but ridden through, like a buoy) and placement:
  //   'side'    beside the lane; landSide keeps them on one side, seaSide on the open-water side
  //   'bank'    both sides of the lane in turn, close together; range = part of the route used
  //   'over'    straddles the lane, at = route fractions; clearHalf is the free half width
  //   'center'  course centroid
  //   'far'     ring or arc beyond a loop, or along both sides of a sprint
  //   'shore'   on the real coast behind a coast track, inland = metres behind the shoreline
  function prop(id, model, kinds, spec) {
    const variants = spec.variants || 1, parts = [];
    for (const kind of kinds.split(' ')) for (let variant = 0; variant < variants; variant++) {
      parts.push(Object.freeze({ shape: 'model', model, kind, variant, pos: [0, 0, 0], rot: [0, 0, 0], size: [1, 1, 1] }));
    }
    return Object.freeze(Object.assign({ id, variants }, spec, { parts: Object.freeze(parts) }));
  }

  // sky/lit: what building windows reflect, and the share of them with the light on.
  function theme(id, label, sky, lit, props) {
    return Object.freeze({ id, label, sky, lit, props: Object.freeze(props) });
  }

  const THEMES = Object.freeze({
    harbor: theme('harbor', 'Harbor City', 0xcfe4f2, 0.12, [
      prop('breakwater', 'breakwater', 'solid', { placement: 'side', desktop: 6, mobile: 4, radius: 18, offset: [38, 58], scale: [0.85, 1.2], sink: -1.2 }),
      prop('container-pier', 'container-pier', 'solid', { placement: 'side', desktop: 5, mobile: 3, radius: 13, offset: [44, 70], scale: [0.9, 1.15], sink: -1.8 }),
      prop('crane', 'crane', 'solid', { placement: 'side', desktop: 3, mobile: 2, radius: 15, offset: [54, 78], scale: [0.9, 1.1], sink: -1.8 }),
      prop('lighthouse', 'harbor-lighthouse', 'solid', { placement: 'side', desktop: 2, mobile: 1, radius: 7, offset: [34, 48], scale: [1, 1.1], sink: -0.8 }),
      prop('skyline', 'city-block', 'solid', { placement: 'far', desktop: 15, mobile: 11, radius: 26, arc: [-0.25, 3], farOffset: [34, 52], scale: [0.95, 1.1], variants: 3, facesCourse: true, sink: -1.6 }),
      prop('harbor-hills', 'harbor-hills', 'solid', { placement: 'far', desktop: 5, mobile: 4, radius: 80, arc: [0, 2.6], farOffset: [110, 150], scale: [0.9, 1.25], facesCourse: true })
    ]),
    jungle: theme('jungle', 'Jungle Canyon', 0xd8f0e0, 0.05, [
      prop('canyon-wall', 'canyon-wall', 'solid', { placement: 'bank', desktop: 44, mobile: 26, radius: 14, offset: [36, 44], range: [0, 0.84], scale: [0.85, 1.3], variants: 3, lod: 0.55 }),
      prop('rock-bridge', 'rock-bridge', 'solid', { placement: 'over', desktop: 2, mobile: 2, radius: 30, clearHalf: 18, at: [0.3, 0.72], scale: [1, 1] }),
      prop('jungle-tree', 'jungle-tree', 'solid', { placement: 'side', desktop: 16, mobile: 9, radius: 6.5, offset: [36, 64], scale: [0.8, 1.35], lod: 0.65, sink: -0.6 }),
      prop('waterfall', 'waterfall', 'solid mist', { placement: 'side', desktop: 3, mobile: 2, radius: 13, offset: [44, 54], scale: [1, 1.1], facesCourse: true }),
      prop('jungle-peak', 'jungle-peak', 'solid mist', { placement: 'far', desktop: 9, mobile: 5, radius: 36, farOffset: [50, 110], scale: [0.8, 1.4], lod: 0.8 })
    ]),
    volcano: theme('volcano', 'Volcano Isle', 0xe08a60, 0.2, [
      prop('volcano', 'volcano', 'solid lava mist', { placement: 'center', desktop: 1, mobile: 1, radius: 58, scale: [0.6, 1] }),
      prop('lava-rock', 'basalt-stack', 'solid lava mist', { placement: 'side', desktop: 12, mobile: 7, radius: 8, offset: [32, 58], scale: [0.7, 1.4] }),
      prop('ash-isle', 'volcano-small', 'solid lava mist', { placement: 'far', desktop: 7, mobile: 6, radius: 34, farOffset: [55, 110], scale: [0.7, 1.4] })
    ]),
    sunset: theme('sunset', 'Sunset Coast', 0xffc89a, 0.6, [
      prop('sandstone-cliff', 'sandstone-cliff', 'solid', { placement: 'side', landSide: true, desktop: 9, mobile: 6, radius: 17, offset: [44, 66], scale: [0.85, 1.3], variants: 2, facesCourse: true }),
      prop('sea-arch', 'sea-arch', 'solid', { placement: 'side', desktop: 2, mobile: 1, radius: 19, offset: [46, 58], scale: [1, 1.15], facesCourse: true }),
      prop('grand-arch', 'grand-arch', 'solid', { placement: 'over', desktop: 2, mobile: 2, radius: 34, clearHalf: 19, at: [0.42, 0.93], scale: [1, 1] }),
      prop('sunset-palm', 'palm-islet', 'solid', { placement: 'side', desktop: 12, mobile: 7, radius: 7, offset: [34, 60], scale: [0.85, 1.3], sink: -0.8 }),
      prop('beach-house', 'beach-house', 'solid', { placement: 'side', landSide: true, desktop: 4, mobile: 2, radius: 10, offset: [50, 74], scale: [0.9, 1.1], facesCourse: true, sink: -1.8 }),
      prop('headland', 'headland', 'solid', { placement: 'far', desktop: 6, mobile: 4, radius: 44, arc: [2.6, 2.6], farOffset: [30, 80], scale: [0.8, 1.3], facesCourse: true })
    ]),
    glacier: theme('glacier', 'Polar Glacier', 0xe6f6ff, 0, [
      prop('iceberg', 'iceberg', 'solid', { placement: 'side', desktop: 12, mobile: 8, radius: 13, offset: [38, 60], scale: [0.7, 1.4], variants: 3, float: true }),
      prop('ice-floe', 'ice-floe', 'solid', { placement: 'side', desktop: 16, mobile: 9, radius: 5, offset: [27, 40], scale: [0.6, 1.3], sink: 0.2, float: true }),
      prop('ice-shelf', 'ice-shelf', 'solid', { placement: 'far', desktop: 11, mobile: 7, radius: 28, arc: [3.2, 3.2], farOffset: [30, 60], scale: [0.9, 1.35], facesCourse: true }),
      prop('snow-peak', 'snow-peak', 'solid', { placement: 'far', desktop: 9, mobile: 6, radius: 44, farOffset: [80, 140], scale: [0.8, 1.6] })
    ]),
    // Coast tracks: the land is the real OSM coastline; these only dress it.
    waikiki: theme('waikiki', 'Waikīkī Shore', 0xd6ecf4, 0.06, [
      prop('hotel-tower', 'hotel-tower', 'solid', { placement: 'shore', desktop: 26, mobile: 15, radius: 17, inland: [62, 190], scale: [0.75, 1.3], variants: 3 }),
      prop('koolau-range', 'harbor-hills', 'solid', { placement: 'shore', desktop: 7, mobile: 5, radius: 90, inland: [430, 560], scale: [1.3, 1.9] }),
      prop('beach-palm', 'beach-palm', 'solid', { placement: 'shore', desktop: 30, mobile: 16, radius: 4, inland: [20, 44], scale: [0.85, 1.3], lod: 0.8 }),
      prop('beach-umbrella', 'beach-umbrella', 'solid', { placement: 'shore', desktop: 20, mobile: 12, radius: 3, inland: [12, 19], scale: [0.9, 1.2] }),
      prop('diamond-head', 'diamond-head', 'solid', { placement: 'shore', end: true, desktop: 1, mobile: 1, radius: 150, inland: [265, 265], scale: [1, 1] }),
      prop('surf-arch', 'surf-arch', 'solid', { placement: 'over', desktop: 2, mobile: 2, radius: 24, clearHalf: 18, at: [0.36, 0.7], scale: [1, 1] }),
      prop('catamaran', 'catamaran', 'solid', { placement: 'side', seaSide: true, desktop: 9, mobile: 5, radius: 7, offset: [40, 78], scale: [0.9, 1.25], sink: 0.1, float: true })
    ]),
    qixingtan: theme('qixingtan', 'Qixingtan Bay', 0xdcecf4, 0.05, [
      prop('coast-range', 'coast-range', 'solid mist', { placement: 'shore', desktop: 11, mobile: 7, radius: 90, inland: [400, 560], scale: [0.8, 1.35] }),
      prop('tetrapods', 'tetrapods', 'solid', { placement: 'shore', desktop: 24, mobile: 14, radius: 6, inland: [4, 12], scale: [0.9, 1.5] }),
      prop('shore-pine', 'shore-pine', 'solid', { placement: 'shore', desktop: 34, mobile: 18, radius: 5, inland: [36, 90], scale: [0.8, 1.5], lod: 0.8 }),
      prop('bay-lighthouse', 'bay-lighthouse', 'solid', { placement: 'shore', end: true, desktop: 1, mobile: 1, radius: 8, inland: [26, 26], scale: [1.35, 1.35] }),
      prop('harbour-gate', 'harbour-gate', 'solid', { placement: 'over', desktop: 2, mobile: 2, radius: 24, clearHalf: 18, at: [0.3, 0.8], scale: [1, 1] }),
      prop('fishing-boat', 'fishing-boat', 'solid', { placement: 'side', seaSide: true, desktop: 9, mobile: 5, radius: 8, offset: [42, 84], scale: [0.9, 1.25], sink: 0.2, float: true })
    ]),
    // The finale: stands, yachts and torches around a golden crown in rough water.
    crown: theme('crown', 'Pacific Crown', 0xb8c8e8, 0.7, [
      prop('crown-monument', 'crown-monument', 'solid mist', { placement: 'center', desktop: 1, mobile: 1, radius: 30, scale: [0.7, 1.7] }),
      prop('grandstand', 'grandstand', 'solid', { placement: 'side', desktop: 8, mobile: 5, radius: 15, offset: [43, 60], scale: [0.9, 1.1], facesCourse: true, sink: 0.3, lod: 0.8, float: true }),
      prop('torch-buoy', 'torch-buoy', 'solid mist', { placement: 'side', desktop: 12, mobile: 8, radius: 2.4, offset: [28, 36], scale: [0.9, 1.2], float: true, passThrough: true }),
      prop('yacht', 'yacht', 'solid', { placement: 'side', desktop: 5, mobile: 3, radius: 12, offset: [58, 92], scale: [0.9, 1.3], sink: 0.2, float: true }),
      prop('storm-stack', 'storm-stack', 'solid mist', { placement: 'far', desktop: 11, mobile: 6, radius: 26, farOffset: [70, 130], scale: [0.8, 1.7] })
    ])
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
    let best = Infinity;
    for (let i = 0; i < Race.segmentCount(course); i++) {
      const { a, b } = Race.segmentAt(course, i);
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

  function clearanceFor(cfg) {
    return Math.max(cfg.laneHalfWidth + 8, finite(cfg.minClearance, DEFAULTS.minClearance));
  }

  // Position and direction at a fraction of the whole route.
  function routeAt(course, fraction) {
    let left = Math.max(0, Math.min(1, fraction)) * Race.routeLengthM(course);
    const count = Race.segmentCount(course);
    for (let i = 0; i < count; i++) {
      const { a, b } = Race.segmentAt(course, i);
      const dx = finite(b.x) - finite(a.x), dz = finite(b.z) - finite(a.z);
      const length = Math.hypot(dx, dz);
      if (left <= length || i === count - 1) {
        const t = length ? Math.min(1, left / length) : 0;
        return { x: finite(a.x) + dx * t, z: finite(a.z) + dz * t, fx: dx / (length || 1), fz: dz / (length || 1), segment: i };
      }
      left -= length;
    }
    return null;
  }

  // The side of the lane that faces the open sea on a coast track (0 when unknown).
  function seaSideOf(course, nx, nz) {
    const shore = course.shore && course.shore[0];
    return shore ? (nx * shore.nx + nz * shore.nz >= 0 ? 1 : -1) : 0;
  }

  // Beside one point of the route, on the first side and offset that clear the whole course.
  function placeBeside(course, spec, cfg, salt, slot, at, sides, taken, spacing) {
    const nx = at.fz, nz = -at.fx;
    const scale = lerp(spec.scale[0], spec.scale[1], hash01(slot + 17, salt));
    const radius = spec.radius * scale;
    for (let attempt = 0; attempt < cfg.offsetAttempts; attempt++) {
      const offset = lerp(spec.offset[0], spec.offset[1], hash01(slot + 31, salt + attempt)) + attempt * cfg.offsetStep;
      for (const s of sides) {
        const x = at.x + nx * s * offset, z = at.z + nz * s * offset;
        const courseDistance = minDistanceToCourse(x, z, course);
        if (courseDistance < clearanceFor(cfg) + radius) continue;
        if (taken.some(p => Math.hypot(p.x - x, p.z - z) < (p.radius + radius) * spacing)) continue;
        // facesCourse props (waterfalls, arches) turn their front toward the lane.
        const yaw = spec.facesCourse ? Math.atan2(-nx * s, -nz * s) : hash01(slot + 53, salt) * Math.PI * 2;
        return { x, z, yaw, scale, radius, courseDistance, segment: at.segment, side: s };
      }
    }
    return null;
  }

  function placeSide(course, spec, count, cfg, salt) {
    const n = Race.segmentCount(course);
    const out = [];
    for (let slot = 0; slot < count; slot++) {
      const segment = Math.min(n - 1, Math.floor(((slot + 0.5) / count) * n));
      const { a, b } = Race.segmentAt(course, segment);
      const dx = finite(b.x) - finite(a.x), dz = finite(b.z) - finite(a.z);
      const length = Math.hypot(dx, dz);
      if (length < 2) continue;
      const t = 0.2 + 0.6 * hash01(slot, salt);
      const at = { x: finite(a.x) + dx * t, z: finite(a.z) + dz * t, fx: dx / length, fz: dz / length, segment };
      const side = (slot + salt) % 2 === 0 ? 1 : -1;
      const fixed = spec.seaSide ? seaSideOf(course, at.fz, -at.fx) : spec.landSide ? 1 : 0;
      const placed = placeBeside(course, spec, cfg, salt, slot, at, fixed ? [fixed] : [side, -side], out, 0.9);
      if (placed) out.push(placed);
    }
    return out;
  }

  function placeBank(course, spec, count, cfg, salt) {
    const out = [];
    const pairs = Math.ceil(count / 2);
    for (let slot = 0; slot < count; slot++) {
      const at = routeAt(course, lerp(spec.range[0], spec.range[1], (Math.floor(slot / 2) + 0.5) / pairs));
      const placed = placeBeside(course, spec, cfg, salt, slot, at, [slot % 2 ? 1 : -1], out, 0.55);
      if (placed) out.push(placed);
    }
    return out;
  }

  // Centred on the middle of the segment nearest each wanted fraction, across the travel
  // direction, so the lane runs straight through the opening.
  function placeOver(course, spec, count) {
    const used = new Set();
    const out = [];
    for (const fraction of spec.at.slice(0, count)) {
      const segment = routeAt(course, fraction).segment;
      if (used.has(segment)) continue;
      used.add(segment);
      const { a, b } = Race.segmentAt(course, segment);
      const dx = finite(b.x) - finite(a.x), dz = finite(b.z) - finite(a.z);
      out.push({ x: finite(a.x) + dx / 2, z: finite(a.z) + dz / 2, yaw: Math.atan2(dx, dz), scale: 1, radius: spec.radius, courseDistance: 0, segment, side: 0, over: true });
    }
    return out;
  }

  // Height of the coast runtime's land strip behind the shoreline (render only).
  function landHeight(inland) {
    return inland <= 22 ? -4.5 + inland / 22 * 6.1 : 1.6 + (inland - 22) * 0.061;
  }

  function placeShore(course, spec, count, cfg, salt) {
    const shore = Array.isArray(course.shore) ? course.shore : [];
    if (shore.length < 2) return [];
    // The shore line is listed from the start of the route to its end.
    const out = [];
    for (let i = 0; i < count; i++) {
      const f = spec.end ? 1 : (i + 0.25 + 0.5 * hash01(i, salt)) / count;
      const p = f * (shore.length - 1), k = Math.min(shore.length - 2, Math.floor(p)), t = p - k;
      const s = shore[k], next = shore[k + 1];
      const inland = lerp(spec.inland[0], spec.inland[1], hash01(i + 31, salt));
      const x = lerp(s.x, next.x, t) - s.nx * inland, z = lerp(s.z, next.z, t) - s.nz * inland;
      const scale = lerp(spec.scale[0], spec.scale[1], hash01(i + 17, salt));
      const radius = spec.radius * scale;
      const courseDistance = minDistanceToCourse(x, z, course);
      if (courseDistance < clearanceFor(cfg) + Math.min(radius, inland + 10)) continue;
      out.push({ x, z, yaw: Math.atan2(s.nx, s.nz) + (hash01(i + 53, salt) - 0.5) * 0.5, scale, radius, courseDistance, segment: -1, side: 0, baseY: landHeight(inland) - 0.6 });
    }
    return out;
  }

  function placeCenter(course, spec, cfg) {
    const c = courseBounds(course);
    const courseDistance = minDistanceToCourse(c.x, c.z, course);
    const room = courseDistance - clearanceFor(cfg);
    const scale = Math.min(spec.scale[1], room / spec.radius);
    if (!(scale >= spec.scale[0])) return [];
    return [{ x: c.x, z: c.z, yaw: 0.4, scale, radius: spec.radius * scale, courseDistance, segment: -1, side: 0 }];
  }

  // A sprint covers far more ground than the fog shows, so its horizon runs along the route:
  // on both sides, or on the land side only for props that describe one coast (arc).
  function placeFarAlong(course, spec, count, cfg, salt) {
    const out = [];
    for (let i = 0; i < count; i++) {
      const at = routeAt(course, (i + 0.5) / count);
      const scale = lerp(spec.scale[0], spec.scale[1], hash01(i + 11, salt));
      const radius = spec.radius * scale;
      const side = spec.arc ? 1 : i % 2 ? 1 : -1;
      for (let attempt = 0; attempt < cfg.offsetAttempts; attempt++) {
        const offset = 70 + lerp(spec.farOffset[0], spec.farOffset[1], hash01(i + 23, salt)) + radius + attempt * 30;
        const x = at.x + at.fz * side * offset, z = at.z - at.fx * side * offset;
        const courseDistance = minDistanceToCourse(x, z, course);
        if (courseDistance < radius + cfg.minClearance + 30) continue;
        const yaw = spec.facesCourse ? Math.atan2(-at.fz * side, at.fx * side) : hash01(i + 41, salt) * Math.PI * 2;
        out.push({ x, z, yaw, scale, radius, courseDistance, segment: -1, side });
        break;
      }
    }
    return out;
  }

  function placeFar(course, spec, count, cfg, salt) {
    if (Race.isSprint(course)) return placeFarAlong(course, spec, count, cfg, salt);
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
      const yaw = spec.facesCourse ? Math.atan2(c.x - x, c.z - z) : hash01(i + 41, salt) * Math.PI * 2;
      out.push({ x, z, yaw, scale, radius: spec.radius * scale, courseDistance, segment: -1, side: 0 });
    }
    return out;
  }

  // Returns [{ prop, placements }] for the course. Pure; never mutates the course.
  function derivePlacements(event, course, options) {
    const theme = themeFor(event);
    const cps = course && Array.isArray(course.checkpoints) ? course.checkpoints : [];
    if (!theme || cps.length < 2) return [];
    const cfg = Object.assign({}, DEFAULTS, { laneHalfWidth: Math.max(DEFAULTS.laneHalfWidth, finite(course.laneHalfWidth)) }, options || {});
    const mobile = Boolean(cfg.mobile);
    const budgetScale = Math.max(0, Math.min(1, finite(cfg.budgetScale, 1)));
    const place = { side: placeSide, bank: placeBank, far: placeFar, over: placeOver, shore: placeShore };
    return theme.props.map((spec, index) => {
      const fixed = spec.placement === 'center' || spec.placement === 'over' || spec.end;
      const base = (mobile ? spec.mobile : spec.desktop) * (spec.placement === 'side' ? routeScale(course) : 1);
      const count = fixed ? spec.desktop : Math.max(1, Math.round(base * budgetScale));
      return { prop: spec, placements: spec.placement === 'center' ? placeCenter(course, spec, cfg) : place[spec.placement](course, spec, count, cfg, index + 3) };
    });
  }

  // Longer routes get more props beside the lane, up to 1.7 times the budget.
  function routeScale(course) {
    return Race.isSprint(course) ? Math.max(1, Math.min(1.7, Race.routeLengthM(course) / 1000)) : 1;
  }

  function budget(themeId, mobile) {
    const theme = THEMES[themeId];
    if (!theme) return { props: 0, parts: 0, instances: 0 };
    let parts = 0, instances = 0;
    for (const spec of theme.props) {
      const count = mobile ? spec.mobile : spec.desktop;
      parts += spec.parts.length;
      instances += count * spec.parts.length / spec.variants;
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
    routeAt,
    routeScale,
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

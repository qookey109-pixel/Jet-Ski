// Solid scenery: pure maths for "what can the craft run into". Runs in Node and in the browser.
// A model's footprint is taken from its own triangles in the height band of the craft, so the
// solid shape is the drawn shape: a volcano is solid all round, an arch only at its two feet.
(function (root) {
  'use strict';

  const VERSION = 'SOLID-1';
  const HULL = Object.freeze({
    probes: Object.freeze([1.35, 0, -1.35]), // metres along the heading: nose, middle, stern
    radius: 0.75,                            // half width of the craft
    low: -0.3,                               // height band above the water that the craft fills
    high: 2.2
  });
  const SWEEP_M = 0.4;
  const TELEPORT_M = 6;

  // Keep the part of a polygon with sign * (y - limit) >= 0.
  function clip(points, limit, sign) {
    const out = [];
    for (let i = 0; i < points.length; i++) {
      const a = points[i], b = points[(i + 1) % points.length];
      const da = sign * (a[1] - limit), db = sign * (b[1] - limit);
      if (da >= 0) out.push(a);
      if (da * db < 0) {
        const k = da / (da - db);
        out.push([a[0] + (b[0] - a[0]) * k, limit, a[2] + (b[2] - a[2]) * k]);
      }
    }
    return out;
  }

  // Grid of solid cells in model units. lo/hi: height band, pad: how far the shape grows (the
  // craft's half width), cell: cell size. Returns null when nothing reaches into the band.
  function footprint(positions, index, options) {
    const { lo, hi } = options, pad = options.pad || 0, cell = options.cell || 0.5;
    const polygons = [];
    let minX = Infinity, minZ = Infinity, maxX = -Infinity, maxZ = -Infinity;
    const count = index ? index.length : positions.length / 3;
    const point = i => {
      const k = (index ? index[i] : i) * 3;
      return [positions[k], positions[k + 1], positions[k + 2]];
    };
    for (let i = 0; i + 2 < count; i += 3) {
      let poly = [point(i), point(i + 1), point(i + 2)];
      if (Math.max(poly[0][1], poly[1][1], poly[2][1]) < lo || Math.min(poly[0][1], poly[1][1], poly[2][1]) > hi) continue;
      poly = clip(clip(poly, lo, 1), hi, -1);
      if (!poly.length) continue;
      polygons.push(poly);
      for (const p of poly) {
        minX = Math.min(minX, p[0]); maxX = Math.max(maxX, p[0]);
        minZ = Math.min(minZ, p[2]); maxZ = Math.max(maxZ, p[2]);
      }
    }
    if (!polygons.length) return null;

    const margin = Math.ceil(pad / cell) + 2;
    const x0 = minX - margin * cell, z0 = minZ - margin * cell;
    const nx = Math.ceil((maxX - minX) / cell) + 2 * margin + 1, nz = Math.ceil((maxZ - minZ) / cell) + 2 * margin + 1;
    const drawn = new Uint8Array(nx * nz);
    const mark = (x, z) => { drawn[Math.floor((z - z0) / cell) * nx + Math.floor((x - x0) / cell)] = 1; };
    for (const poly of polygons) {
      let low = Infinity, high = -Infinity;
      for (let i = 0; i < poly.length; i++) {
        const a = poly[i], b = poly[(i + 1) % poly.length];
        low = Math.min(low, a[2]); high = Math.max(high, a[2]);
        const steps = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[2] - a[2]) / (cell * 0.5)));
        for (let s = 0; s <= steps; s++) mark(a[0] + (b[0] - a[0]) * s / steps, a[2] + (b[2] - a[2]) * s / steps);
      }
      // Fill flat parts (roofs and decks inside the band): row by row between the edges.
      for (let row = Math.ceil((low - z0) / cell - 0.5); z0 + (row + 0.5) * cell <= high; row++) {
        const z = z0 + (row + 0.5) * cell;
        let from = Infinity, to = -Infinity;
        for (let i = 0; i < poly.length; i++) {
          const a = poly[i], b = poly[(i + 1) % poly.length];
          if ((a[2] - z) * (b[2] - z) > 0 || a[2] === b[2]) continue;
          const x = a[0] + (b[0] - a[0]) * (z - a[2]) / (b[2] - a[2]);
          from = Math.min(from, x); to = Math.max(to, x);
        }
        for (let col = Math.ceil((from - x0) / cell - 0.5); x0 + (col + 0.5) * cell <= to; col++) drawn[row * nx + col] = 1;
      }
    }

    // Whatever cannot be reached from outside is inside the shape (a mountain is only a shell).
    const open = new Uint8Array(nx * nz), stack = [0];
    open[0] = 1;
    while (stack.length) {
      const k = stack.pop(), col = k % nx;
      for (const next of [col > 0 ? k - 1 : -1, col < nx - 1 ? k + 1 : -1, k - nx, k + nx]) {
        if (next < 0 || next >= nx * nz || open[next] || drawn[next]) continue;
        open[next] = 1;
        stack.push(next);
      }
    }

    const data = new Uint8Array(nx * nz), r = pad / cell, spread = Math.floor(r + 1e-9), disc = [];
    for (let dz = -spread; dz <= spread; dz++) for (let dx = -spread; dx <= spread; dx++) {
      if (dx * dx + dz * dz <= r * r + 1e-9) disc.push([dx, dz]);
    }
    let reach = 0;
    for (let row = 0; row < nz; row++) for (let col = 0; col < nx; col++) {
      const k = row * nx + col;
      if (open[k]) continue;
      // Only the rim needs to grow outwards.
      const rim = (col > 0 && open[k - 1]) || (col < nx - 1 && open[k + 1]) || open[k - nx] || open[k + nx];
      data[k] = 1;
      if (rim) for (const [dx, dz] of disc) data[(row + dz) * nx + col + dx] = 1;
    }
    for (let row = 0; row < nz; row++) for (let col = 0; col < nx; col++) {
      if (data[row * nx + col]) reach = Math.max(reach, Math.hypot(x0 + (col + 0.5) * cell, z0 + (row + 0.5) * cell));
    }
    return { x0, z0, nx, nz, cell, data, reach: reach + cell };
  }

  function contains(shape, x, z) {
    const col = Math.floor((x - shape.x0) / shape.cell), row = Math.floor((z - shape.z0) / shape.cell);
    return col >= 0 && row >= 0 && col < shape.nx && row < shape.nz && shape.data[row * shape.nx + col] === 1;
  }

  // hit(x, z, yaw) answers what the craft would touch there, or null.
  function normalAt(hit, x, z, yaw) {
    for (const r of [0.6, 1.2, 2.4, 4.5]) {
      let sx = 0, sz = 0;
      for (let i = 0; i < 24; i++) {
        const a = i / 24 * Math.PI * 2, dx = Math.cos(a), dz = Math.sin(a);
        if (!hit(x + dx * r, z + dz * r, yaw)) { sx += dx; sz += dz; }
      }
      const l = Math.hypot(sx, sz);
      if (l > 0.5) return { x: sx / l, z: sz / l };
    }
    return null;
  }

  // Nearest free spot round a point that is inside something.
  function pushOut(hit, x, z, yaw) {
    for (let d = 0.25; d <= 90; d += d < 6 ? 0.25 : 1.5) {
      for (let i = 0; i < 32; i++) {
        const a = i / 32 * Math.PI * 2, px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d;
        if (!hit(px, pz, yaw)) return { x: px, z: pz };
      }
    }
    return { x, z };
  }

  // Where the craft really ends up when this frame's physics moved it from `from` to `to`:
  // it stops at the first thing in the way and slides along it.
  function resolve(hit, from, to, yaw) {
    let ax = from.x, az = from.z, bx = to.x, bz = to.z, contact = null;
    if (Math.hypot(bx - ax, bz - az) > TELEPORT_M) { ax = bx; az = bz; } // put there, not ridden
    const stuck = hit(ax, az, yaw);
    if (stuck) {
      // Turned into it, or it drifted onto the craft.
      const free = pushOut(hit, ax, az, yaw);
      const dx = free.x - ax, dz = free.z - az, l = Math.hypot(dx, dz) || 1;
      contact = { x: dx / l, z: dz / l };
      const into = Math.min(0, (bx - ax) * contact.x + (bz - az) * contact.z);
      bx += free.x - ax - into * contact.x; bz += free.z - az - into * contact.z;
      ax = free.x; az = free.z;
    }
    const length = Math.hypot(bx - ax, bz - az), steps = Math.max(1, Math.ceil(length / SWEEP_M));
    let lx = ax, lz = az;
    for (let i = 1; i <= steps; i++) {
      const x = ax + (bx - ax) * i / steps, z = az + (bz - az) * i / steps;
      const met = hit(x, z, yaw);
      if (!met) { lx = x; lz = z; continue; }
      const n = normalAt(hit, x, z, yaw) || { x: (ax - x) / (length || 1), z: (az - z) / (length || 1) };
      const rx = bx - lx, rz = bz - lz, into = Math.min(0, rx * n.x + rz * n.z);
      const sx = lx + rx - into * n.x, sz = lz + rz - into * n.z;
      if (!hit(sx, sz, yaw)) { lx = sx; lz = sz; }
      contact = { x: n.x, z: n.z };
      break;
    }
    return { x: lx, z: lz, contact };
  }

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

  // What a knock does to the craft. fresh: it was not touching just before; steer: -1..1.
  // A knock takes speed in proportion to how squarely the thing was hit, and turns the nose
  // along it so nobody stays stuck.
  function respond(craft, contact, fresh, steer, dt) {
    let { speed, lateral, yaw } = craft;
    const hx = Math.sin(yaw), hz = Math.cos(yaw);
    const impact = clamp(-(hx * contact.x + hz * contact.z), 0, 1);
    if (fresh) speed *= 1 - 0.85 * impact * impact;
    else if (impact > 0.7) speed = Math.min(speed, 3); // pushing against it: still enough to steer
    else speed *= 1 - clamp(dt * 2, 0, 1) * impact;
    if (lateral * (hz * contact.x - hx * contact.z) < 0) lateral = 0;
    if (impact > 0.15) {
      if (Math.abs(steer) > 0.2) yaw += steer * 1.3 * dt;
      else {
        const tx = -contact.z, tz = contact.x, way = hx * tx + hz * tz >= 0 ? 1 : -1;
        yaw += clamp(wrap(Math.atan2(tx * way, tz * way) - yaw), -0.9 * dt, 0.9 * dt);
      }
    }
    return { speed, lateral, yaw, impact };
  }

  // --- craft against craft ------------------------------------------------------
  // A craft on the water is a rounded bar, as long and wide as the drawn hulls.
  const CRAFT = Object.freeze({ half: 1.2, radius: 0.75 });

  // The nearest point of segment p0-p1 to q.
  function nearest(q, p0, p1) {
    const dx = p1.x - p0.x, dz = p1.z - p0.z;
    const t = clamp(((q.x - p0.x) * dx + (q.z - p0.z) * dz) / (dx * dx + dz * dz || 1), 0, 1);
    return { x: p0.x + dx * t, z: p0.z + dz * t };
  }
  const ends = c => {
    const dx = Math.sin(c.yaw) * CRAFT.half, dz = Math.cos(c.yaw) * CRAFT.half;
    return [{ x: c.x - dx, z: c.z - dz }, { x: c.x + dx, z: c.z + dz }];
  };
  const side = (a, b, p) => (b.x - a.x) * (p.z - a.z) - (b.z - a.z) * (p.x - a.x);

  // a and b are { x, z, yaw }. Answers how far they are inside each other and the direction
  // (from b to a) that parts them, or null when they do not touch.
  function craftContact(a, b) {
    const reach = 2 * (CRAFT.half + CRAFT.radius);
    if (Math.abs(a.x - b.x) > reach || Math.abs(a.z - b.z) > reach) return null;
    const [a0, a1] = ends(a), [b0, b1] = ends(b);
    let best = Infinity, from = null, to = null;
    for (const [p, q] of [[a0, nearest(a0, b0, b1)], [a1, nearest(a1, b0, b1)], [nearest(b0, a0, a1), b0], [nearest(b1, a0, a1), b1]]) {
      const d = Math.hypot(p.x - q.x, p.z - q.z);
      if (d < best) { best = d; from = q; to = p; }
    }
    const crossed = side(a0, a1, b0) * side(a0, a1, b1) < 0 && side(b0, b1, a0) * side(b0, b1, a1) < 0;
    const depth = 2 * CRAFT.radius - (crossed ? 0 : best);
    if (depth <= 0) return null;
    let nx = to.x - from.x, nz = to.z - from.z;
    // Right through each other: the middles say which side each one came from.
    if (crossed || best < 0.05) { nx = a.x - b.x; nz = a.z - b.z; }
    const l = Math.hypot(nx, nz);
    return l > 1e-6 ? { x: nx / l, z: nz / l, depth } : { x: Math.cos(a.yaw), z: -Math.sin(a.yaw), depth };
  }

  // Two equal craft knocking together. va and vb are { x, z } velocities, changed in place;
  // answers the closing speed of the knock (0 when they were already parting).
  function exchange(va, vb, contact) {
    const closing = -((va.x - vb.x) * contact.x + (va.z - vb.z) * contact.z);
    if (closing <= 0) return 0;
    const push = closing * 0.625; // a dull bounce
    va.x += contact.x * push; va.z += contact.z * push;
    vb.x -= contact.x * push; vb.z -= contact.z * push;
    return closing;
  }

  const api = { VERSION, HULL, CRAFT, footprint, contains, normalAt, pushOut, resolve, respond, craftContact, exchange };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.JETSKI_SOLID_CORE = api;
})(typeof window !== 'undefined' ? window : globalThis);

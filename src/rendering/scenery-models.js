// Procedural scenery models: mountains, volcano, cliffs, ice, buildings, trees and boats.
// Everything is generated in code (no download, no texture files). The first half is pure maths
// that also runs in Node; the second half turns it into Three.js geometry and three shared
// materials. It only draws: collision is cut from these shapes by src/game/solid-runtime.js.
(function (root) {
  'use strict';

  const VERSION = 'SCENERY-1';
  const TAU = Math.PI * 2;

  // ---------------------------------------------------------------- maths ----
  const clamp01 = v => v < 0 ? 0 : v > 1 ? 1 : v;
  const lerp = (a, b, t) => a + (b - a) * t;
  const step = (a, b, v) => { const t = clamp01((v - a) / (b - a)); return t * t * (3 - 2 * t); };

  function hash(x, y, z) {
    let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(z | 0, 1440662683);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }
  function noise(x, y, z) {
    const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
    const fx = x - xi, fy = y - yi, fz = z - zi;
    const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), w = fz * fz * (3 - 2 * fz);
    const plane = k => lerp(
      lerp(hash(xi, yi, zi + k), hash(xi + 1, yi, zi + k), u),
      lerp(hash(xi, yi + 1, zi + k), hash(xi + 1, yi + 1, zi + k), u), v);
    return lerp(plane(0), plane(1), w);
  }
  function fbm(x, y, z, octaves) {
    let sum = 0, amp = 0.5, total = 0;
    for (let i = 0; i < (octaves || 3); i++) {
      sum += noise(x, y, z) * amp; total += amp;
      amp *= 0.5; x *= 2.03; y *= 2.03; z *= 2.03;
    }
    return sum / total;
  }
  // Sharp crests and valleys, 0..1.
  function ridge(x, y, z, octaves) {
    let sum = 0, amp = 0.55, total = 0;
    for (let i = 0; i < (octaves || 3); i++) {
      const n = 1 - Math.abs(noise(x, y, z) * 2 - 1);
      sum += n * n * amp; total += amp;
      amp *= 0.5; x *= 2.1; y *= 2.1; z *= 2.1;
    }
    return sum / total;
  }

  // Colours are written as sRGB hex and stored linear, like the renderer expects.
  const linear = v => v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  const cache = new Map();
  function hex(value) {
    if (!cache.has(value)) cache.set(value, [value >> 16 & 255, value >> 8 & 255, value & 255].map(v => linear(v / 255)));
    return cache.get(value);
  }
  const mix = (a, b, k) => { const t = clamp01(k); return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]; };
  const shade = (c, k) => [c[0] * k, c[1] * k, c[2] * k];

  // -------------------------------------------------------------- builder ----
  // uv carries the surface kind for the shared shader:
  //   uv.y >= 0    building front, in windows and floors; uv.x + 200 * style (0 holes, 1 glass, 2 balconies)
  //   uv.y = -1    plain surface, uv.x = how much rock/leaf grain to add
  //   uv.y = -2    lamp, uv.x = strength; uv.y = -3 the same but blinking
  class Mesh {
    constructor(q) {
      this.q = q || 1;
      this.position = []; this.normal = []; this.color = []; this.uv = []; this.index = [];
      this.lava = { position: [], uv: [], index: [] };
      this.mist = { position: [], uv: [], data: [], color: [], index: [] };
    }

    segs(n, min) { return Math.max(min || 5, Math.round(n * this.q)); }

    vertex(p, n, c, u, v) {
      this.position.push(p[0], p[1], p[2]); this.normal.push(n[0], n[1], n[2]);
      this.color.push(c[0], c[1], c[2]); this.uv.push(u, v);
      return this.position.length / 3 - 1;
    }

    // A (cols x rows) sheet. fn(u, v) gives the point; u runs around, v from the outside or
    // bottom to the middle or top. color is [r, g, b] or a function of the point and normal.
    grid(cols, rows, fn, color, options) {
      const o = options || {};
      const width = o.wrap ? cols : cols + 1;
      const points = [], normals = [];
      for (let r = 0; r <= rows; r++) for (let c = 0; c < width; c++) {
        points.push(fn(c / cols, r / rows));
        normals.push([0, 0, 0]);
      }
      const faces = [];
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
        const a = r * width + c, b = r * width + (c + 1) % width, d = a + width, e = b + width;
        faces.push([a, b, d], [b, e, d]);
      }
      const faceNormal = f => {
        const [a, b, c] = f.map(k => points[k]);
        const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
        return [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
      };
      const unit = n => { const l = Math.hypot(n[0], n[1], n[2]) || 1; return [n[0] / l, n[1] / l, n[2] / l]; };
      const tint = typeof color === 'function' ? color : () => color;
      const detail = o.detail == null ? 1 : o.detail, kind = o.kind || -1;
      const usable = faces.filter(f => { const n = faceNormal(f); return n[0] * n[0] + n[1] * n[1] + n[2] * n[2] > 1e-9; });
      if (o.flat) {
        for (const f of usable) {
          const n = unit(faceNormal(f));
          const m = [0, 1, 2].map(k => (points[f[0]][k] + points[f[1]][k] + points[f[2]][k]) / 3);
          const c = tint(m, n, 0);
          this.index.push(...f.map(k => this.vertex(points[k], n, c, detail, kind)));
        }
        return this;
      }
      for (const f of usable) {
        const n = faceNormal(f);
        for (const k of f) { normals[k][0] += n[0]; normals[k][1] += n[1]; normals[k][2] += n[2]; }
      }
      // All points of a closed end share one normal.
      for (const r of [0, rows]) {
        const first = points[r * width], sum = [0, 0, 0];
        let closed = true;
        for (let c = 0; c < width; c++) {
          const p = points[r * width + c], n = normals[r * width + c];
          if (Math.hypot(p[0] - first[0], p[1] - first[1], p[2] - first[2]) > 1e-4) closed = false;
          sum[0] += n[0]; sum[1] += n[1]; sum[2] += n[2];
        }
        if (closed) for (let c = 0; c < width; c++) normals[r * width + c] = sum;
      }
      const base = this.position.length / 3;
      points.forEach((p, k) => {
        const n = unit(normals[k]);
        this.vertex(p, n, tint(p, n, Math.floor(k / width) / rows), detail, kind);
      });
      for (const f of usable) this.index.push(base + f[0], base + f[1], base + f[2]);
      return this;
    }

    quad(a, b, c, d, color, uvs) {
      const n = [
        (b[1] - a[1]) * (d[2] - a[2]) - (b[2] - a[2]) * (d[1] - a[1]),
        (b[2] - a[2]) * (d[0] - a[0]) - (b[0] - a[0]) * (d[2] - a[2]),
        (b[0] - a[0]) * (d[1] - a[1]) - (b[1] - a[1]) * (d[0] - a[0])
      ];
      const l = Math.hypot(n[0], n[1], n[2]) || 1, unit = [n[0] / l, n[1] / l, n[2] / l];
      const t = uvs || [[0, -1], [0, -1], [0, -1], [0, -1]];
      const k = [a, b, c, d].map((p, i) => this.vertex(p, unit, color, t[i][0], t[i][1]));
      this.index.push(k[0], k[1], k[2], k[0], k[2], k[3]);
    }

    // Upright block; y is its bottom. style adds windows, kind -2/-3 makes it a lamp.
    box(x, y, z, w, h, d, color, options) {
      const o = options || {}, top = o.taper == null ? 1 : o.taper;
      const c = typeof color === 'number' ? hex(color) : color;
      const roof = o.roof == null ? shade(c, 0.8) : hex(o.roof);
      const cos = Math.cos(o.yaw || 0), sin = Math.sin(o.yaw || 0);
      const at = (px, py, pz) => {
        const k = py ? top : 1;
        const lx = px * w / 2 * k, lz = pz * d / 2 * k;
        return [x + lx * cos + lz * sin, y + py * h, z - lx * sin + lz * cos];
      };
      const flat = [o.detail || 0, o.kind || -1], lamp = [flat, flat, flat, flat];
      const sides = [[-1, 1, 1, 1, w], [1, 1, 1, -1, d], [1, -1, -1, -1, w], [-1, -1, -1, 1, d]];
      sides.forEach(([ax, az, bx, bz, length], i) => {
        const base = (o.style || 0) * 200 + i * 23 + Math.floor(hash(x * 7, z * 7, i) * 40);
        const cells = Math.max(1, Math.round(length / 3.4)), floors = Math.max(1, Math.round(h / 3.6));
        const uvs = o.style == null ? lamp : [[base, 0], [base + cells, 0], [base + cells, floors], [base, floors]];
        this.quad(at(ax, 0, az), at(bx, 0, bz), at(bx, 1, bz), at(ax, 1, az), c, uvs);
      });
      this.quad(at(-1, 1, 1), at(1, 1, 1), at(1, 1, -1), at(-1, 1, -1), o.kind ? c : roof, lamp);
      return this;
    }

    // Round bar from one point to another, with end caps.
    rod(a, b, r0, r1, color, options) {
      const o = options || {}, cols = o.cols || 6, c = typeof color === 'number' ? hex(color) : color;
      const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], l = Math.hypot(dx, dy, dz) || 1;
      const w = [dx / l, dy / l, dz / l], ref = Math.abs(w[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
      let s = [ref[1] * w[2] - ref[2] * w[1], ref[2] * w[0] - ref[0] * w[2], ref[0] * w[1] - ref[1] * w[0]];
      const sl = Math.hypot(s[0], s[1], s[2]); s = s.map(v => v / sl);
      const t = [w[1] * s[2] - w[2] * s[1], w[2] * s[0] - w[0] * s[2], w[0] * s[1] - w[1] * s[0]];
      const ring = (u, v, r) => {
        const cs = Math.cos(u * TAU) * r, sn = Math.sin(u * TAU) * r;
        return [0, 1, 2].map(k => a[k] + (b[k] - a[k]) * v + s[k] * cs + t[k] * sn);
      };
      const opts = { wrap: true, detail: o.detail || 0, kind: o.kind };
      this.grid(cols, o.rows || 1, (u, v) => ring(u, v, lerp(r0, r1, v)), color && color.call ? color : c, opts);
      if (r1 > 0.05 && !o.open) this.grid(cols, 1, (u, v) => ring(u, 1, r1 * (1 - v)), color && color.call ? color : c, opts);
      return this;
    }

    // Round shape turned around the y axis; profile is [radius, y] from bottom to top.
    lathe(x, z, profile, color, options) {
      const o = options || {}, cols = o.cols || this.segs(12, 7), last = profile.length - 1;
      return this.grid(cols, last, (u, v) => {
        const [r, y] = profile[Math.round(v * last)];
        return [x + Math.sin(u * TAU) * r, y, z + Math.cos(u * TAU) * r];
      }, typeof color === 'number' ? hex(color) : color, Object.assign({ wrap: true, detail: 0 }, o));
    }

    // Lumpy ball: boulders, tree crowns, clouds of leaves.
    blob(x, y, z, rx, ry, rz, color, options) {
      const o = options || {}, seed = o.seed || 0, amp = o.amp == null ? 0.35 : o.amp, f = o.freq || 1.6;
      return this.grid(this.segs(o.cols || 9), this.segs(o.rows || 6, 4), (u, v) => {
        const a = u * TAU, b = (v - 0.5) * Math.PI, cb = Math.cos(b);
        const dx = Math.sin(a) * cb, dy = Math.sin(b), dz = Math.cos(a) * cb;
        const k = 1 + (fbm(dx * f + seed, dy * f + 7, dz * f + seed * 1.7, 2) - 0.5) * 2 * amp;
        return [x + dx * rx * k, y + dy * ry * k, z + dz * rz * k];
      }, color, { wrap: true, detail: o.detail, flat: o.flat });
    }

    // Move everything drawn inside fn.
    at(x, y, z, yaw, scale, fn) {
      const from = this.position.length, mistFrom = this.mist.position.length;
      fn(this);
      const cos = Math.cos(yaw || 0), sin = Math.sin(yaw || 0), s = scale || 1;
      const turn = (list, i, k, ox, oy, oz) => {
        const px = list[i], pz = list[i + 2];
        list[i] = (px * cos + pz * sin) * k + ox; list[i + 1] = list[i + 1] * k + oy; list[i + 2] = (-px * sin + pz * cos) * k + oz;
      };
      for (let i = from; i < this.position.length; i += 3) { turn(this.position, i, s, x, y, z); turn(this.normal, i, 1, 0, 0, 0); }
      for (let i = mistFrom; i < this.mist.position.length; i += 3) turn(this.mist.position, i, s, x, y, z);
      return this;
    }

    // Soft round puff that always faces the camera: smoke, steam, spray, cloud, glow.
    puff(x, y, z, size, color, alpha, options) {
      const o = options || {}, m = this.mist, base = m.position.length / 3, c = hex(color);
      for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        m.position.push(x, y, z); m.uv.push(u * (o.wide || 1), v);
        m.data.push(size, o.phase || 0, o.rise || 0, o.speed || 0);
        m.color.push(c[0], c[1], c[2], alpha);
      }
      m.index.push(base, base + 1, base + 2, base, base + 2, base + 3);
      return this;
    }

    // Lava strip: points(s, x) for s along the flow and x across it, -1..1.
    flow(along, across, points, metres) {
      const l = this.lava, base = l.position.length / 3;
      for (let i = 0; i <= along; i++) for (let k = 0; k <= across; k++) {
        const s = i / along, x = k / across * 2 - 1;
        l.position.push(...points(s, x)); l.uv.push(x, s * metres);
        if (i < along && k < across) {
          const a = base + i * (across + 1) + k, d = a + across + 1;
          l.index.push(a, d, a + 1, a + 1, d, d + 1);
        }
      }
      return this;
    }
  }

  // ------------------------------------------------------------- terrain ----
  const ROCK = hex(0x7d756a), ROCK_DARK = hex(0x4e4a45), SAND = hex(0xf0d79c), SNOW = hex(0xf7fbff);
  const FOREST = hex(0x24602f), LEAF = hex(0x4d9440), GRASS = hex(0x86b04c);

  // Land seen from the sea: beach, forest, meadow, and bare rock where it is steep.
  function greenLand(options) {
    const o = options || {}, dark = o.dark || FOREST, light = o.light || LEAF, rock = o.rock || ROCK, seed = o.seed || 0;
    return (p, n) => {
      const patch = fbm(p[0] * 0.045 + seed, p[1] * 0.045, p[2] * 0.045, 3);
      let c = mix(dark, light, step(0.35, 0.68, patch));
      c = mix(c, rock, step(o.steep || 0.42, (o.steep || 0.42) - 0.16, n[1] + (patch - 0.5) * 0.35 + 0.3 * step(o.top * 0.35 || 20, 0, p[1])));
      if (o.beach) c = mix(o.sand || SAND, c, step(o.beach * 0.6, o.beach, p[1] + (patch - 0.5) * 1.6));
      return shade(c, 0.72 + 0.4 * step(0, o.top || 60, p[1]) + (patch - 0.5) * 0.25);
    };
  }
  function snowRock(options) {
    const o = options || {}, line = o.line || 0.3, h = o.h || 60, seed = o.seed || 0;
    return (p, n) => {
      const patch = fbm(p[0] * 0.07 + seed, p[1] * 0.07, p[2] * 0.07, 3);
      const rock = mix(hex(0x2f3d50), hex(0x74859a), patch);
      return mix(rock, SNOW, step(0.5, 0.64, n[1] + (p[1] / h - line) * 0.55 + (patch - 0.5) * 0.7));
    };
  }

  // Round mountain or island: ridges and valleys that run down to a skirt below the water.
  function mountain(m, spec) {
    const { seed, r, h } = spec, sharp = spec.sharp || 1.25, f = spec.freq || 2.6 / r, peaks = spec.peaks || [];
    const height = (x, z) => {
      const d = Math.hypot(x / (spec.sx || 1), z / (spec.sz || 1)) / r;
      let base = Math.pow(Math.max(0, 1 - d), sharp);
      for (const [px, pz, pr, ph] of peaks) base = Math.max(base, ph * Math.pow(Math.max(0, 1 - Math.hypot(x - px * r, z - pz * r) / (pr * r)), sharp));
      const warp = (noise(x * f * 0.7 + seed, 3, z * f * 0.7) - 0.5) * 0.9;
      const crest = ridge(x * f + warp + seed, seed * 0.37, z * f - warp, 4);
      return h * base * (0.34 + 0.86 * crest) + h * 0.05 * (1 - d) - (spec.skirt == null ? 14 : spec.skirt) * step(0.8, 1, d);
    };
    m.grid(m.segs(spec.cols || 36, 14), m.segs(spec.rows || 12, 7), (u, v) => {
      const a = u * TAU, d = r * Math.pow(1 - v, 0.85), x = Math.sin(a) * d * (spec.sx || 1), z = Math.cos(a) * d * (spec.sz || 1);
      return [x, height(x, z), z];
    }, spec.color, { wrap: true, flat: spec.flat, detail: spec.detail });
    return height;
  }

  // Tall rock with near vertical, layered walls and its own top: cliffs, sea stacks, icebergs.
  function stack(m, spec) {
    const { seed, h } = spec, rx = spec.rx, rz = spec.rz || rx, n = spec.box || 2, taper = spec.taper == null ? 0.2 : spec.taper;
    const ledge = spec.ledge == null ? 0.12 : spec.ledge, rough = spec.rough == null ? 0.22 : spec.rough, low = spec.low == null ? -14 : spec.low;
    const wall = spec.wall || 0.76, lean = spec.lean || 0;
    m.grid(m.segs(spec.cols || 18, 9), m.segs(spec.rows || 10, 6), (u, v) => {
      const a = u * TAU, sx = Math.sin(a), sz = Math.cos(a);
      const side = Math.min(1, v / wall), inner = Math.max(0, (v - wall) / (1 - wall));
      const y = lerp(low, h, side);
      const round = 1 / Math.pow(Math.pow(Math.abs(sx), n) + Math.pow(Math.abs(sz), n), 1 / n);
      const crack = (fbm(sx * (spec.freq || 1.8) + seed, y * 0.035, sz * (spec.freq || 1.8) + seed * 1.3, 3) - 0.5) * 2;
      const layer = noise(seed * 3.1, y * (spec.band || 0.22), 5) - 0.5;
      const k = round * (1 - taper * side + layer * ledge * 2 + crack * rough) * (1 - inner);
      const bump = inner > 0 ? (spec.dome || 0.06) * h * inner + (fbm(sx * k * 2 + seed, 9, sz * k * 2, 2) - 0.5) * h * 0.12 : 0;
      const rim = (noise(sx * 1.4 + seed, 20, sz * 1.4) - 0.5) * h * (spec.jag == null ? 0.16 : spec.jag) * side;
      return [sx * k * rx + lean * side * h, y + bump + rim, sz * k * rz];
    }, spec.color, { wrap: true, flat: spec.flat, detail: spec.detail });
  }
  function layered(c1, c2, c3, options) {
    const o = options || {}, seed = o.seed || 0;
    return (p, n) => {
      const warp = fbm(p[0] * 0.05 + seed, p[1] * 0.02, p[2] * 0.05, 2);
      const band = noise(seed, p[1] * (o.band || 0.34) + warp * 2.2, 2);
      let c = mix(c1, c2, step(0.3, 0.7, band));
      c = shade(c, 0.7 + 0.45 * step(-3, o.top || 18, p[1]) + (warp - 0.5) * 0.5);
      if (c3) c = mix(c, shade(c3, 0.8 + warp * 0.5), step(0.45, 0.72, n[1] + (warp - 0.5) * 0.6));
      return mix(shade(c, 0.42), c, step(-0.6, 1.8, p[1]));
    };
  }

  // Rock under a small islet, so a deep wave trough shows a reef and not the underside.
  function reef(m, r, color) {
    m.lathe(0, 0, [[r * 1.15, -14], [r * 1.05, -5], [r * 0.9, -1]], color || 0x57524a, { cols: m.segs(11, 7), detail: 0.8 });
  }

  // Rock bridge over the lane. The opening keeps the full inner radius: rough rock only grows outwards.
  function rockArch(m, spec) {
    const { rx, ry, rz, seed } = spec, tube = 0.28;
    m.grid(m.segs(12, 9), m.segs(30, 20), (u, v) => {
      const bend = v * 1.16 - 0.08, along = clamp01(bend) * Math.PI, under = bend < 0 ? bend : bend > 1 ? 1 - bend : 0;
      const a = u * TAU, out = Math.cos(a), side = Math.sin(a);
      const lump = fbm(Math.cos(along) * 2.2 + seed, Math.sin(along) * 2.2 + out, side * 1.4 + seed, 3);
      const foot = 1 + 0.5 * Math.pow(Math.abs(Math.cos(along)), 3);
      const thick = out > 0 ? tube * (0.8 + lump * 1.1) * foot : tube;
      const radius = 1 + out * thick;
      return [-Math.cos(along) * radius * rx, Math.sin(along) * radius * ry + under * 190, side * tube * rz * (0.85 + lump * 0.5) * foot];
    }, spec.color, { wrap: true });
  }
  // Inflatable race arch: smooth, with colour bands.
  function eventArch(m, rx, ry, rz, colors, options) {
    const o = options || {}, tube = o.tube || 0.17, bands = o.bands || 16;
    m.grid(m.segs(12, 8), 40, (u, v) => {
      const along = v * Math.PI, a = u * TAU, radius = 1 + tube * (0.35 + Math.cos(a));
      return [-Math.cos(along) * radius * rx, Math.sin(along) * radius * ry - (v < 0.01 || v > 0.99 ? 15 : 0), Math.sin(a) * tube * rz];
    }, (p, n, v) => hex(colors[Math.floor(v * bands * 0.999) % colors.length]), { wrap: true, detail: 0 });
  }

  // -------------------------------------------------------------- plants ----
  function leaves(dark, light) {
    return (p, n) => mix(hex(dark), hex(light), clamp01(0.35 + n[1] * 0.55 + (hash(p[0] * 9, p[1] * 9, p[2] * 9) - 0.5) * 0.4));
  }
  function broadleaf(m, x, y, z, s, seed) {
    m.rod([x, y - 2, z], [x + 0.6 * s, y + 9 * s, z], 0.75 * s, 0.4 * s, 0x6a4a2e, { cols: 5, detail: 0.6 });
    const tone = leaves(0x17502a, 0x63b04a);
    [[0, 11, 0, 4.6, 3], [2.8, 9.2, 1.4, 3.2, 2.2], [-2.6, 9.6, -1.2, 3.4, 2.3], [0.6, 13.6, -0.6, 3, 2]].forEach(([dx, dy, dz, r, ry], i) =>
      m.blob(x + dx * s, y + dy * s, z + dz * s, r * s, ry * s, r * s, tone, { seed: seed + i, amp: 0.5, freq: 2.4, cols: 7, rows: 5 }));
  }
  function palm(m, x, y, z, s, seed, options) {
    const o = options || {}, a = seed * 2.4, lean = 1.4 + hash(seed, 1, 1) * 1.6, h = 9.4 * s;
    const top = [x + Math.sin(a) * lean * s, y + h, z + Math.cos(a) * lean * s];
    m.grid(5, 4, (u, v) => {
      const r = lerp(0.46, 0.24, v) * s * (v === 0 ? 1.4 : 1), k = v * v;
      return [lerp(x, top[0], k) + Math.sin(u * TAU) * r, lerp(y - 1.5, top[1], v), lerp(z, top[2], k) + Math.cos(u * TAU) * r];
    }, (p, n, v) => shade(hex(o.trunk || 0x9a7448), 0.75 + 0.35 * (Math.round(v * 4) % 2)), { wrap: true, detail: 0.6 });
    const count = m.q < 0.9 ? 7 : 9, dark = hex(o.dark || 0x1c6b34), light = hex(o.light || 0x6bbf4a);
    for (let i = 0; i < count; i++) {
      const yaw = a + i / count * TAU + hash(seed, i, 3) * 0.4, length = (4.1 + hash(seed, i, 5) * 1.2) * s, rise = 0.5 + hash(seed, i, 7) * 0.9;
      const sx = Math.sin(yaw), cz = Math.cos(yaw);
      // Two folded halves, so each frond has a lit and a shaded side from every angle.
      for (const half of [-1, 1]) {
        const point = (t, edge) => {
          const reach = length * t, w = edge * half * 0.85 * s * Math.sin(Math.min(1, t * 1.25 + 0.12) * Math.PI * 0.86);
          const droop = (rise * t - 3.1 * t * t) * s - Math.abs(edge) * 0.4 * s;
          return [top[0] + sx * reach + cz * w, top[1] + droop, top[2] + cz * reach - sx * w];
        };
        for (const [t0, t1] of [[0, 0.4], [0.4, 0.75], [0.75, 1]]) {
          const c = mix(light, dark, half > 0 ? 0.25 + t0 * 0.3 : 0.6 + t0 * 0.3);
          const p = [point(t0, 0), point(t1, 0), point(t1, 1), point(t0, 1)];
          if (half > 0) m.quad(p[0], p[3], p[2], p[1], c); else m.quad(p[0], p[1], p[2], p[3], c);
        }
      }
    }
    m.blob(top[0], top[1] - 0.3 * s, top[2], 0.7 * s, 0.6 * s, 0.7 * s, hex(0x6b4f28), { cols: 5, rows: 4, amp: 0.2, detail: 0 });
  }
  function conifer(m, x, y, z, s, seed) {
    m.rod([x, y - 2, z], [x, y + 4 * s, z], 0.45 * s, 0.35 * s, 0x5a4430, { cols: 5 });
    const tone = leaves(0x163f28, 0x3f8049);
    for (let k = 0; k < 4; k++) {
      const r = (3.5 - k * 0.72) * s, y0 = y + (2.6 + k * 2.5) * s;
      m.grid(m.segs(9, 6), 2, (u, v) => {
        const a = u * TAU + k, j = 1 + (hash(Math.round(u * 40), k, seed) - 0.5) * 0.5;
        const d = v === 0 ? r * j : v < 1 ? r * 0.42 : 0;
        return [x + Math.sin(a) * d, y0 + (v === 0 ? (j - 1) * 1.6 * s : v * 4.2 * s), z + Math.cos(a) * d];
      }, tone, { wrap: true, detail: 0.5 });
    }
  }

  // ----------------------------------------------------------- buildings ----
  const WALLS = [0xe8e2d6, 0xcfd8df, 0xb9c4cd, 0xe9d3b4, 0xd9c2b0, 0x9fb2c2, 0xf2efe8];
  const GLASS = [0x5f8fae, 0x4a7a99, 0x7fa7bb, 0x3f6f86];

  function tower(m, x, y, z, w, d, h, seed, options) {
    const o = options || {}, kind = o.kind == null ? Math.floor(hash(seed, 3, 9) * 4) : o.kind;
    const glass = kind === 1 || kind === 3, style = o.style == null ? (glass ? 1 : hash(seed, 5, 1) > 0.5 ? 2 : 0) : o.style;
    const color = o.color || (style === 1 ? GLASS[Math.floor(hash(seed, 7, 2) * GLASS.length)] : WALLS[Math.floor(hash(seed, 8, 4) * WALLS.length)]);
    const trim = 0x8b959c;
    m.box(x, y - 4, z, w * 1.12, 8.4, d * 1.12, 0xc9ccc8, { style: 1, roof: 0x9fa4a2 });
    if (kind === 2) {
      m.box(x, y + 4, z, w, h * 0.55, d, color, { style });
      m.box(x, y + 4 + h * 0.55, z, w * 0.76, h * 0.28, d * 0.76, color, { style });
      m.box(x, y + 4 + h * 0.83, z, w * 0.5, h * 0.17, d * 0.5, color, { style });
      m.rod([x, y + 4 + h, z], [x, y + 4 + h * 1.18, z], 0.5, 0.12, trim, { cols: 4 });
      m.box(x, y + 4 + h * 1.18, z, 0.9, 0.9, 0.9, 0xff3a2a, { kind: -3, detail: 2.2 });
    } else {
      m.box(x, y + 4, z, w, h, d, color, { style, taper: kind === 3 ? 0.8 : 1 });
      const k = kind === 3 ? 0.8 : 1, top = y + 4 + h;
      m.box(x, top, z, w * k * 1.03, 1.1, d * k * 1.03, trim);
      m.box(x + w * 0.12, top + 1, z - d * 0.1, w * 0.42 * k, 3, d * 0.4 * k, 0xaab2b6);
      m.box(x - w * 0.26 * k, top + 1, z + d * 0.22 * k, w * 0.2, 1.8, d * 0.2, 0x7f888d);
      if (hash(seed, 11, 4) > 0.55) {
        m.rod([x, top + 3.6, z], [x, top + 11, z], 0.3, 0.1, trim, { cols: 4 });
        m.box(x, top + 11, z, 0.8, 0.8, 0.8, 0xff3a2a, { kind: -3, detail: 2.2 });
      }
    }
  }
  function lighthouse(m, h, stripe, seed) {
    reef(m, 7);
    m.blob(0, -3.4, 0, 7.4, 6.4, 7, layered(hex(0x57534c), hex(0x8a847a), null, { seed }), { seed, amp: 0.5, freq: 2 });
    const r = y => lerp(2.3, 1.45, y / h);
    m.grid(m.segs(14, 10), 9, (u, v) => {
      const y = 1.4 + v * h;
      return [Math.sin(u * TAU) * r(v * h), y, Math.cos(u * TAU) * r(v * h)];
    }, (p, n, v) => hex(Math.floor(v * 9 / 2) % 2 ? stripe : 0xf6f2ea), { wrap: true, detail: 0.15 });
    m.lathe(0, 0, [[1.5, h + 1.2], [2.5, h + 1.5], [2.5, h + 2], [1.5, h + 2]], 0x3c4348);
    for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; m.rod([Math.sin(a) * 2.35, h + 2, Math.cos(a) * 2.35], [Math.sin(a) * 2.35, h + 3.1, Math.cos(a) * 2.35], 0.07, 0.07, 0xf6f2ea, { cols: 3, open: true }); }
    m.lathe(0, 0, [[1.15, h + 2], [1.15, h + 4.4]], 0xffe9a8, { kind: -2, detail: 2.4 });
    m.lathe(0, 0, [[1.7, h + 4.3], [1.5, h + 4.8], [0.5, h + 5.9], [0, h + 6.1]], stripe);
    for (const y of [0.25, 0.5, 0.75]) m.box(0, 1.4 + h * y, r(h * y) - 0.05, 0.7, 1.1, 0.2, 0x2f3b45);
    m.box(0, 1, r(0) - 0.05, 1.2, 2.2, 0.3, stripe);
  }

  // --------------------------------------------------------------- boats ----
  function hull(m, half, length, height, color, options) {
    const o = options || {}, stripe = o.stripe ? hex(o.stripe) : null, c = hex(color), cols = 8, rows = 10;
    // Closed ring per station: keel, bilge, gunwale on both sides.
    const ring = [[0, 0], [0.62, 0.12], [0.93, 0.5], [1, 1], [0, 0.94], [-1, 1], [-0.93, 0.5], [-0.62, 0.12]];
    const keelAt = t => height * 0.55 * Math.pow(t, 4), sheerAt = t => height * (1 + 0.34 * t * t);
    // How far up the side a face is, keel 0 to gunwale 1: the hull rises to the bow, so a level
    // cut would paint the stripe as a saw edge.
    const up = p => { const t = clamp01(p[2] / length + 0.5); return (p[1] - (o.y || 0) - keelAt(t)) / (sheerAt(t) - keelAt(t)); };
    m.grid(cols, rows, (u, v) => {
      const [x, y] = ring[Math.round(u * cols) % cols], t = v;
      const beam = half * Math.pow(Math.max(0, 1 - Math.pow(t, 3.2)), 0.75) * (0.86 + 0.14 * Math.min(1, t * 4));
      const sheer = sheerAt(t), keel = keelAt(t);
      return [x * beam, (o.y || 0) + keel + y * (sheer - keel), (t - 0.5) * length + y * t * height * 0.35];
    }, (p, n) => n[1] > 0.8 ? hex(o.deck || 0xd8c39a) : stripe && up(p) > 0.55 ? stripe : c, { wrap: true, flat: true, detail: 0 });
    // Transom.
    const b = half * 0.86, z = -length / 2, y0 = o.y || 0;
    m.quad([-b, y0 + height, z], [b, y0 + height, z], [b * 0.62, y0 + height * 0.12, z], [-b * 0.62, y0 + height * 0.12, z], c);
  }

  // -------------------------------------------------------------- models ----
  const SANDSTONE = [hex(0xb8683a), hex(0xe6ac72), hex(0x6f7a3c)];
  const CANYON = [hex(0x6b4a34), hex(0xa98660), hex(0x2f7a38)];
  const BASALT = hex(0x3a322f), BASALT_LIGHT = hex(0x7a675d);

  const ISLAND = Object.freeze({ r: 18, palms: 6 });
  const VOLCANO = Object.freeze({ r: 58, h: 76, crater: 9.5, seed: 4 });
  function volcanoHeight(x, z, spec) {
    const d = Math.hypot(x, z), { r, h, crater, seed } = spec, t = clamp01((d - crater) / (r - crater));
    const ux = d ? x / d : 0, uz = d ? z / d : 1;
    const rim = (noise(ux * 1.7 + seed, 1, uz * 1.7) - 0.5) * h * 0.16 * (1 - t);
    if (d < crater) return h * (0.8 + 0.2 * Math.pow(d / crater, 3)) + rim * Math.pow(d / crater, 2) - 3;
    const gully = ridge(ux * 2.6 + seed, d * 0.018, uz * 2.6 + seed, 3) - 0.5;
    const lumps = fbm(x * 0.09 + seed, 4, z * 0.09, 3) - 0.5;
    return h * (0.86 * Math.pow(1 - t, 1.7) + 0.14 * (1 - t)) + rim + (gully * 0.2 + lumps * 0.12) * h * Math.sin(Math.min(1, t * 1.05) * Math.PI) - 3 - 12 * step(0.95, 1, t);
  }
  function volcano(m, spec, streams, options) {
    const o = options || {}, cols = m.segs(o.cols || 72, 28), rows = m.segs(o.rows || 22, 12);
    const radius = v => spec.r * Math.pow(1 - v, 0.9);
    // The angle of a stream wanders on its way down.
    const path = streams.map(([angle, width, wander, reach]) => ({
      width, reach: reach || 1, angle: d => angle + wander * Math.sin((d / spec.r) * 5.2 + angle * 3) * (0.25 + d / spec.r)
    }));
    const near = (x, z) => {
      const d = Math.hypot(x, z), a = Math.atan2(x, z);
      let best = 1e9;
      for (const s of path) if (d < spec.r * s.reach) {
        const off = Math.atan2(Math.sin(a - s.angle(d)), Math.cos(a - s.angle(d))) * d;
        best = Math.min(best, Math.abs(off) / (s.width * (0.45 + 0.75 * d / spec.r)));
      }
      return best;
    };
    // Streams lie in channels, on the same coarse surface that is drawn.
    const surface = (c, r) => {
      const a = c / cols * TAU, d = radius(r / rows), x = Math.sin(a) * d, z = Math.cos(a) * d;
      return volcanoHeight(x, z, spec);
    };
    const sample = (x, z) => {
      const d = Math.hypot(x, z), c = (Math.atan2(x, z) / TAU + 1) % 1 * cols, r = Math.min(rows - 0.001, (1 - Math.pow(Math.min(1, d / spec.r), 1 / 0.9)) * rows);
      const c0 = Math.floor(c), r0 = Math.floor(r);
      return lerp(lerp(surface(c0, r0), surface(c0 + 1, r0), c - c0), lerp(surface(c0, r0 + 1), surface(c0 + 1, r0 + 1), c - c0), r - r0);
    };
    m.grid(cols, rows, (u, v) => {
      const a = u * TAU, d = radius(v), x = Math.sin(a) * d, z = Math.cos(a) * d;
      return [x, volcanoHeight(x, z, spec), z];
    }, (p, n) => {
      const grain = fbm(p[0] * 0.12, p[1] * 0.12, p[2] * 0.12, 3), up = p[1] / spec.h;
      let c = mix(BASALT, BASALT_LIGHT, step(0.3, 0.75, grain));
      c = mix(c, hex(0x8a4a34), step(0.62, 0.95, up + (grain - 0.5) * 0.4) * 0.75);
      if (o.green) c = mix(c, hex(0x4c5a34), step(0.55, 0.75, n[1]) * step(0.32, 0.08, up) * step(0.4, 0.6, grain) * 0.8);
      const heat = Math.max(step(1.7, 0.9, near(p[0], p[2])), step(0.9, 1, up) * 0.7);
      return mix(c, hex(0xc23c12), heat * 0.62);
    }, { wrap: true });
    for (const s of path) {
      const end = spec.r * s.reach;
      m.flow(m.segs(22, 14), 4, (t, x) => {
        const d = lerp(spec.crater * 0.7, end, t), a = s.angle(d);
        const w = s.width * (0.45 + 0.75 * d / spec.r) * (0.85 + 0.3 * noise(t * 9, a, 1)) * (t > 0.9 && s.reach < 1 ? 1 - (t - 0.9) * 9 : 1);
        const px = Math.sin(a) * d + Math.cos(a) * x * w, pz = Math.cos(a) * d - Math.sin(a) * x * w;
        return [px, sample(px, pz) + 1.15 * (1 - x * x) - 0.15, pz];
      }, end - spec.crater * 0.7);
      if (s.reach >= 1 && o.steam) for (let i = 0; i < 3; i++) {
        const a = s.angle(end) + (i - 1) * 0.07;
        m.puff(Math.sin(a) * end * 0.97, 2, Math.cos(a) * end * 0.97, 7, 0xffe9dc, 0.5, { phase: i / 3 + a, rise: 15, speed: 0.16 });
      }
    }
    // The lava lake inside the rim.
    m.flow(6, 6, (t, x) => {
      const a = t * TAU, d = (x + 1) / 2 * spec.crater * 0.98;
      return [Math.sin(a) * d, spec.h * 0.93 - 3, Math.cos(a) * d];
    }, 30);
  }

  // Land behind a real shoreline: beach, grass, tree patches. It stops where the far shore of a
  // cape or pier is nearer than its own, so it never folds over itself or out across the water.
  // nearest(point) gives the distance to the closest shore and whether the point is on land.
  const INLAND = [22, 34, 52, 84, 140, 230, 380, 620];
  function coastLand(points, nearest) {
    const m = new Mesh(1), n = points.length;
    const inward = points.map((p, i) => {
      const a = points[Math.max(0, i - 1)], b = points[Math.min(n - 1, i + 1)], l = Math.hypot(b.x - a.x, b.z - a.z) || 1;
      return [(b.z - a.z) / l, -(b.x - a.x) / l];
    });
    const reach = points.map((p, i) => {
      let far = INLAND[0];
      for (const w of INLAND) {
        const at = nearest({ x: p.x + inward[i][0] * w, z: p.z + inward[i][1] * w });
        if (!at.land || at.distance < w * 0.8) break;
        far = w;
      }
      return far;
    });
    const height = (x, z, w) => 1.6 + (w - 22) * 0.061 + (fbm(x * 0.011, 2, z * 0.011, 3) - 0.5) * 9 * step(60, 260, w);
    m.grid(n - 1, INLAND.length - 1, (u, v) => {
      const i = Math.round(u * (n - 1)), w = Math.min(reach[i], INLAND[Math.round(v * (INLAND.length - 1))]);
      const x = points[i].x + inward[i][0] * w, z = points[i].z + inward[i][1] * w;
      return [x, height(x, z, w), z];
    }, (p, normal, v) => {
      const patch = fbm(p[0] * 0.03, 5, p[2] * 0.03, 3);
      const green = mix(mix(hex(0x8fb552), hex(0x5f9a45), step(0.3, 0.5, patch)), hex(0x2f6d38), step(0.52, 0.62, patch));
      return mix(SAND, green, step(0.02, 0.2, v + (patch - 0.5) * 0.12));
    }, { detail: 0.9 });
    return m;
  }

  const MODELS = {
    // --- volcano ---
    volcano(m) {
      volcano(m, VOLCANO, [0, 1, 2, 3, 4, 5, 6, 7, 8].map(i => [0.2 + i * 0.698, i % 2 ? 3.4 : 5.4, 0.11 + (i % 3) * 0.02]), { steam: true, green: true });
      const top = VOLCANO.h;
      m.puff(0, top + 2, 0, 38, 0xff5a1c, 0.6);
      m.puff(0, top - 2, 0, 15, 0xffb35a, 0.75);
      for (let i = 0; i < 10; i++) m.puff(Math.sin(i * 2.4) * 4, top - 2, Math.cos(i * 2.4) * 4, 17 + (i % 3) * 4, i % 2 ? 0x4a3a38 : 0x7a5a4e, 0.75, { phase: i / 10, rise: 78, speed: 0.045 });
      // Fire fountain.
      for (let i = 0; i < 7; i++) m.puff(Math.sin(i * 2.1) * 3.4, top - 4, Math.cos(i * 2.1) * 3.4, 2.4, 0xffc060, 1, { phase: i / 7, rise: 15 + (i % 3) * 5, speed: 0.55 });
    },
    'volcano-small'(m) {
      volcano(m, { r: 34, h: 44, crater: 5, seed: 9 }, [[0.4, 3, 0.2], [2.5, 2.6, 0.18], [4.5, 2.8, 0.2]], { cols: 34, rows: 13 });
      m.puff(0, 45, 0, 13, 0xff6a24, 0.5);
      for (let i = 0; i < 4; i++) m.puff(0, 42, 0, 11, 0x5e4a44, 0.62, { phase: i / 4, rise: 42, speed: 0.05 });
    },
    'basalt-stack'(m) {
      // A cluster of six-sided columns with lava breaking out at the waterline.
      reef(m, 7.2, 0x3a322f);
      for (let i = 0; i < 13; i++) {
        const a = i * 2.4, d = Math.sqrt(i) * 1.75, h = 11.5 - d * 1.35 + hash(i, 2, 8) * 3.4;
        const x = Math.sin(a) * d, z = Math.cos(a) * d, c = mix(BASALT, BASALT_LIGHT, 0.25 + hash(i, 4, 4) * 0.7);
        m.lathe(x, z, [[1.3, -14], [1.2, h], [0, h + 0.25]], c, { cols: 6, flat: true, detail: 0.9 });
      }
      for (let i = 0; i < 5; i++) { const a = i * 1.35 + 0.5; m.blob(Math.sin(a) * 6.2, 0, Math.cos(a) * 6.2, 1.8, 1.5, 1.6, (p, n) => mix(BASALT, BASALT_LIGHT, n[1] * 0.5 + 0.2), { seed: i, cols: 7, rows: 5, flat: true }); }
      for (const a of [0.9, 3.1, 5.2]) m.flow(7, 3, (t, x) => {
        const d = lerp(2.2, 7, t), w = 0.8 + t * 1.5;
        return [Math.sin(a) * d + Math.cos(a) * x * w, lerp(7.4, 0.4, Math.pow(t, 0.6)) + 0.5 * (1 - x * x), Math.cos(a) * d - Math.sin(a) * x * w];
      }, 8);
      m.puff(0, 1, 6, 4, 0xffe2d2, 0.35, { rise: 9, speed: 0.2 });
    },

    // --- jungle canyon ---
    'canyon-wall'(m, seed) {
      stack(m, { seed: 3 + seed * 5, rx: 13.5, rz: 12, h: 27, box: 2.8, taper: 0.16, ledge: 0.16, rough: 0.26, band: 0.3, cols: 22, rows: 13, wall: 0.82, color: layered(...CANYON, { seed: 3 + seed, top: 26 }) });
      const tone = leaves(0x174d28, 0x5dab45);
      for (let i = 0; i < 7; i++) {
        const a = i * 2.4 + seed, d = 2 + i * 1.35;
        m.blob(Math.sin(a) * d, 28.5 + hash(i, seed, 2) * 2, Math.cos(a) * d, 4.4, 3, 4.2, tone, { seed: i + seed * 7, amp: 0.5, freq: 2.2, cols: 7, rows: 5 });
      }
      // Vines hanging over the edge.
      for (let i = 0; i < 6; i++) {
        const a = i * 1.05 + seed * 0.4;
        m.blob(Math.sin(a) * 11.6, 22 - hash(i, seed, 6) * 5, Math.cos(a) * 10.6, 2, 5 + hash(i, seed, 7) * 3, 2, tone, { seed: i * 3, amp: 0.55, freq: 2.6, cols: 6, rows: 5 });
      }
    },
    'rock-bridge'(m) {
      rockArch(m, { rx: 25, ry: 21, rz: 26, seed: 6, color: layered(...CANYON, { seed: 6, top: 26 }) });
      const tone = leaves(0x174d28, 0x5dab45);
      for (let i = 0; i < 11; i++) {
        const t = (i + 0.5) / 11 * Math.PI, k = 1.33;
        if (Math.sin(t) < 0.35) continue;
        m.blob(-Math.cos(t) * 25 * k, Math.sin(t) * 21 * k + 0.6, Math.sin(i * 2.1) * 3.4, 4.2, 2.4, 4, tone, { seed: i, amp: 0.55, freq: 2.2, cols: 7, rows: 5 });
      }
    },
    'jungle-tree'(m) {
      reef(m, 6.8, 0x5c4a36);
      m.blob(0, -3.6, 0, 7.2, 5.4, 6.8, layered(hex(0x5c4a36), hex(0x8a7454), hex(0x3d8038), { seed: 2 }), { seed: 2, amp: 0.4, freq: 2 });
      broadleaf(m, 0, 1, 0, 1, 1); broadleaf(m, 3.4, 0.6, -2.2, 0.62, 5);
      palm(m, -3.2, 0.9, 2, 0.72, 3);
    },
    waterfall(m) {
      stack(m, { seed: 12, rx: 13.5, rz: 9, h: 30, box: 3.4, taper: 0.1, ledge: 0.1, rough: 0.2, cols: 24, rows: 13, wall: 0.84, color: layered(hex(0x4e4236), hex(0x7e6b54), CANYON[2], { seed: 12, top: 30 }) });
      const tone = leaves(0x174d28, 0x5dab45);
      for (let i = 0; i < 9; i++) { const a = i * 2.4, d = 3 + i * 1.05; m.blob(Math.sin(a) * d, 31.5, Math.cos(a) * d * 0.62, 4, 2.6, 3.4, tone, { seed: i, amp: 0.5, freq: 2.2, cols: 7, rows: 5 }); }
      // Falling water: a bright sheet with moving streaks in front of it, and spray where it lands.
      m.grid(12, 12, (u, v) => {
        const x = (u - 0.5) * lerp(8.4, 5.6, v), y = lerp(-2, 29.5, v);
        return [x, y, 11.3 - 2.6 * Math.pow(v, 3) + (noise(u * 9, v * 1.5, 3) - 0.5) * 1.5 - Math.pow(Math.abs(u - 0.5) * 2, 4) * 2.4];
      }, (p, n, v) => mix(hex(0x8fd6e6), hex(0xf2fdff), clamp01(noise(p[0] * 1.9, p[1] * 0.12, 1) * 1.5 - 0.2)), { detail: 0.45, kind: -2 });
      for (let i = 0; i < 14; i++) m.puff((hash(i, 1, 1) - 0.5) * 6.4, 27, 12, 2.4, 0xffffff, 0.55, { phase: i / 14, rise: -28, speed: 0.5 });
      for (let i = 0; i < 7; i++) m.puff((i - 3) * 2, 0, 13, 5, 0xffffff, 0.6, { phase: i / 7, rise: 7, speed: 0.35 });
    },
    'jungle-peak'(m) {
      // Steep limestone towers under forest, like a drowned karst.
      const color = greenLand({ dark: hex(0x1e5a30), light: hex(0x4f9a46), rock: hex(0x9a9282), steep: 0.36, top: 60, seed: 5 });
      stack(m, { seed: 21, rx: 20, h: 58, taper: 0.5, ledge: 0.05, rough: 0.24, cols: 20, rows: 13, wall: 0.7, dome: 0.18, color });
      m.at(24, 0, 9, 1, 1, k => stack(k, { seed: 25, rx: 15, h: 38, taper: 0.48, ledge: 0.05, rough: 0.24, cols: 16, rows: 10, wall: 0.7, dome: 0.2, color }));
      m.at(-21, 0, -8, 2, 1, k => stack(k, { seed: 28, rx: 14, h: 27, taper: 0.45, ledge: 0.05, rough: 0.24, cols: 14, rows: 9, wall: 0.7, dome: 0.2, color }));
      m.puff(8, 13, 16, 24, 0xeefaf0, 0.3, { wide: 1.8 });
    },

    // --- sunset coast ---
    'sandstone-cliff'(m, seed) {
      const s = 31 + seed * 6;
      stack(m, { seed: s, rx: 16, rz: 10.5, h: 20, box: 3, taper: 0.14, ledge: 0.2, rough: 0.24, band: 0.34, cols: 26, rows: 14, wall: 0.8, color: layered(...SANDSTONE, { seed: s, band: 0.5, top: 20 }) });
      m.at(-13, 0, 4, 0, 1, k => stack(k, { seed: s + 2, rx: 6, h: 10, taper: 0.25, ledge: 0.18, rough: 0.28, cols: 12, rows: 8, color: layered(...SANDSTONE, { seed: s + 2, band: 0.5 }) }));
      for (let i = 0; i < 5; i++) { const a = i * 2.4 + seed; m.blob(Math.sin(a) * (3 + i * 1.6), 21, Math.cos(a) * (2 + i), 2.2, 1.5, 2, leaves(0x39491f, 0x8a9a44), { seed: i, amp: 0.5, cols: 6, rows: 4 }); }
      palm(m, 4, 20.6, 1.5, 0.62, 2 + seed, { dark: 0x2c4a22, light: 0x8a9a3e, trunk: 0x6e4a2c });
    },
    'sea-arch'(m) {
      rockArch(m, { rx: 13, ry: 13, rz: 20, seed: 14, color: layered(...SANDSTONE, { seed: 14, band: 0.5, top: 18 }) });
      m.at(21, 0, 3, 0, 1, k => stack(k, { seed: 17, rx: 4.6, h: 13, taper: 0.35, ledge: 0.2, rough: 0.3, cols: 11, rows: 9, color: layered(...SANDSTONE, { seed: 17, band: 0.5 }) }));
    },
    'grand-arch'(m) {
      rockArch(m, { rx: 27, ry: 25, rz: 24, seed: 9, color: layered(...SANDSTONE, { seed: 9, band: 0.4, top: 30 }) });
      for (let i = 0; i < 7; i++) m.blob((i - 3) * 5.2, 32.5 - Math.abs(i - 3) * 1.6, Math.sin(i * 2) * 2.4, 2.8, 1.6, 2.6, leaves(0x39491f, 0x8a9a44), { seed: i, amp: 0.55, cols: 6, rows: 4 });
    },
    'palm-islet'(m) {
      reef(m, 6.6, 0x9a8262);
      m.grid(m.segs(16, 10), 5, (u, v) => {
        const a = u * TAU, d = 8 * (1 - v) * (1 + (noise(Math.sin(a) * 1.5 + 3, 1, Math.cos(a) * 1.5) - 0.5) * 0.4);
        return [Math.sin(a) * d, -8 + 9.4 * Math.sin(v * Math.PI / 2), Math.cos(a) * d];
      }, (p, n) => mix(shade(SAND, 0.75), mix(SAND, GRASS, step(1.1, 1.4, p[1])), step(-0.6, 0.7, p[1])), { wrap: true, detail: 0.5 });
      const tone = { dark: 0x27481f, light: 0x86983a, trunk: 0x6e4a2c };
      palm(m, 0.4, 1, 0, 1, 1, tone); palm(m, -1.6, 0.8, 1.2, 0.78, 4, tone); palm(m, 1.4, 0.8, -1.6, 0.66, 6, tone);
      m.blob(3.4, 0.4, 1.8, 1.3, 0.9, 1.1, layered(hex(0x6f5a48), hex(0x9a8068), null, {}), { seed: 3, cols: 7, rows: 5 });
    },
    'beach-house'(m) {
      m.box(0, -0.2, 0, 17, 1.6, 14, 0xb59472, { detail: 0.6, roof: 0xcaa67c });
      for (const x of [-7.4, -2.5, 2.5, 7.4]) { m.rod([x, -14, 6.6], [x, 1.2, 6.6], 0.3, 0.3, 0x6e543c, { cols: 5 }); m.rod([x, -14, -6.6], [x, 1.2, -6.6], 0.3, 0.3, 0x6e543c, { cols: 5 }); }
      m.box(-1, 1.4, -1, 10, 3.6, 8, 0xf6ece0, { roof: 0xf6ece0 });
      m.box(4.6, 1.4, 0.6, 5, 3.2, 6, 0xeed9c2);
      const roof = (x, y, z, w, h, d, c) => {
        const a = [x - w / 2, y, z + d / 2], b = [x + w / 2, y, z + d / 2], e = [x + w / 2, y, z - d / 2], f = [x - w / 2, y, z - d / 2], r0 = [x - w * 0.28, y + h, z], r1 = [x + w * 0.28, y + h, z];
        m.quad(a, b, r1, r0, hex(c)); m.quad(e, f, r0, r1, shade(hex(c), 0.8)); m.quad(b, e, r1, r1, shade(hex(c), 0.9)); m.quad(f, a, r0, r0, shade(hex(c), 0.7));
      };
      roof(-1, 5, -1, 12.4, 3.2, 10.2, 0xc4543a); roof(4.8, 4.6, 0.6, 6.6, 2.2, 7.6, 0xb04a34);
      m.box(-1, 1.5, 3.05, 2, 2.9, 0.12, 0xffc46a, { kind: -2, detail: 1.5 });
      m.box(-4.2, 2.6, 3.05, 1.8, 1.4, 0.12, 0xffc46a, { kind: -2, detail: 1.5 });
      m.box(2.2, 2.6, 3.05, 1.8, 1.4, 0.12, 0xffc46a, { kind: -2, detail: 1.5 });
      m.box(4.6, 2.4, 3.65, 2.2, 1.4, 0.12, 0xffc46a, { kind: -2, detail: 1.5 });
      m.box(0, 2.2, 7.3, 16.6, 0.16, 0.16, 0xf6ece0);
      palm(m, -7, 0.8, -4.6, 0.8, 5, { dark: 0x2c4a22, light: 0x8a9a3e });
    },
    headland(m) {
      const color = layered(hex(0x7c3f30), hex(0xb8683f), hex(0x5e6034), { seed: 41, band: 0.36, top: 34 });
      stack(m, { seed: 41, rx: 38, rz: 21, h: 32, box: 2.6, taper: 0.3, ledge: 0.18, rough: 0.3, cols: 30, rows: 13, wall: 0.72, jag: 0.4, color });
      m.at(34, 0, 8, 0.5, 1, k => stack(k, { seed: 44, rx: 15, rz: 12, h: 18, taper: 0.35, ledge: 0.18, rough: 0.3, cols: 16, rows: 9, jag: 0.3, color }));
    },

    // --- glacier ---
    iceberg(m, seed) {
      const s = 51 + seed * 7, ice = (p, n) => {
        const deep = mix(hex(0x1786bf), hex(0x6cc4e8), step(-1, 6, p[1])), vein = noise(p[0] * 0.3 + s, p[1] * 0.12, p[2] * 0.3);
        return mix(mix(deep, hex(0xbfe6f6), clamp01(step(4, 17, p[1]) * 0.8 + (vein - 0.5) * 0.8)), SNOW, step(0.3, 0.62, n[1]));
      };
      stack(m, { seed: s, rx: 9.5, rz: 8, h: 17, taper: 0.46, ledge: 0.03, rough: 0.34, freq: 1.5, jag: 0.7, cols: 13, rows: 8, flat: true, detail: 0.35, color: ice });
      m.at(6.6, 0, 3, 1, 1, k => stack(k, { seed: s + 3, rx: 5.4, h: 9, taper: 0.5, ledge: 0.03, rough: 0.34, jag: 0.7, cols: 10, rows: 7, flat: true, detail: 0.35, color: ice }));
      m.lathe(0, 0, [[12.5, -2.6], [13, 0.4], [11.6, 1.1], [0, 1.6]], (p, n) => n[1] > 0.7 ? SNOW : hex(0x8fd3ea), { cols: 11, flat: true, detail: 0.3 });
    },
    'ice-floe'(m) {
      for (const [x, z, r, k] of [[0, 0, 3.6, 7], [4.4, 1.4, 1.7, 6], [-3.4, 3.4, 1.3, 5]]) m.grid(k, 3, (u, v) => {
        const a = u * TAU, d = r * (0.8 + hash(Math.round(u * k) % k, k, 3) * 0.45) * (v < 0.3 ? 1.02 : v < 0.6 ? 1 : v < 0.9 ? 0.86 : 0);
        return [x + Math.sin(a) * d, v < 0.3 ? -0.9 : v < 0.6 ? 0.5 : 0.72, z + Math.cos(a) * d];
      }, (p, n) => n[1] > 0.6 ? SNOW : hex(0x7ccbe6), { wrap: true, flat: true, detail: 0.25 });
    },
    'ice-shelf'(m) {
      // A calving front: tall blue wall with vertical cracks, snow field behind it.
      stack(m, { seed: 61, rx: 31, rz: 17, h: 24, box: 4.5, taper: 0.05, ledge: 0.03, rough: 0.16, freq: 5, jag: 0.22, cols: 44, rows: 9, wall: 0.72, flat: true, detail: 0.35,
        color: (p, n) => {
          const crack = noise(p[0] * 0.5, p[1] * 0.03, p[2] * 0.5);
          return mix(mix(hex(0x1f8cc4), hex(0xaedff3), clamp01(step(-2, 22, p[1]) * 0.6 + (crack - 0.3) * 0.9)), SNOW, step(0.45, 0.8, n[1]));
        } });
      for (let i = 0; i < 5; i++) m.blob((i - 2) * 11, 0, 20 + hash(i, 1, 6) * 4, 2.6, 2, 2.2, (p, n) => mix(hex(0x8fd3ea), SNOW, clamp01(n[1])), { seed: i, cols: 6, rows: 4, flat: true, detail: 0.3 });
    },
    'snow-peak'(m) {
      mountain(m, { seed: 71, r: 50, h: 84, sharp: 0.95, sx: 1.25, cols: 44, rows: 16, peaks: [[0.42, 0.12, 0.58, 0.8], [-0.46, 0.05, 0.54, 0.66]], color: snowRock({ h: 78, line: 0.36, seed: 71 }), detail: 0.7 });
    },

    // --- harbour city ---
    breakwater(m) {
      m.box(0, -14, 0, 36, 16.6, 4.6, 0xa9aeb0, { detail: 0.7, taper: 0.97, roof: 0xc3c7c6 });
      m.box(0, 2.6, -1.9, 35, 1.3, 0.6, 0xc3c7c6, { detail: 0.4 });
      const stone = (p, n) => shade(mix(hex(0x5c6266), hex(0xa3a7a6), clamp01(n[1] * 0.5 + 0.4)), 0.55 + 0.5 * step(-0.6, 1.2, p[1]));
      for (let i = 0; i < 18; i++) {
        const side = i % 2 ? 1 : -1, x = (Math.floor(i / 2) - 4) * 4.1 + hash(i, 1, 1) * 1.6;
        m.blob(x, 0.1 + hash(i, 2, 2) * 0.5, side * (3.5 + hash(i, 3, 3)), 2.2, 1.5, 1.8, stone, { seed: i, amp: 0.4, cols: 6, rows: 4, flat: true });
      }
      m.rod([16.4, 2.4, 0], [16.4, 6.2, 0], 0.7, 0.55, 0xd93a2c, { cols: 8 });
      m.lathe(16.4, 0, [[0.6, 6.2], [0.6, 7.2], [0, 7.6]], 0xff6a3a, { cols: 8, kind: -3, detail: 2.4 });
      for (const x of [-12, -4, 4, 12]) { m.rod([x, 2.6, 1.4], [x, 7.4, 1.4], 0.12, 0.09, 0x59636a, { cols: 4 }); m.box(x, 7.3, 1.1, 0.4, 0.25, 1.2, 0xfff0c0, { kind: -2, detail: 1.2 }); }
    },
    'container-pier'(m) {
      m.box(0, -14, 0, 24, 15.6, 15, 0x8b9194, { detail: 0.7, roof: 0x9ea4a5 });
      for (const x of [-10, -5, 0, 5, 10]) for (const z of [-7.3, 7.3]) m.rod([x, -14, z], [x, 1.2, z], 0.6, 0.6, 0x39424a, { cols: 6 });
      const paint = [0xc9402a, 0x2a65b8, 0xe0a52a, 0x2f8a62, 0xd8dcdc, 0x7d4a9a, 0xd96a2a];
      const crate = (x, y, z, i) => {
        const c = hex(paint[Math.floor(hash(i, 5, 5) * paint.length)]);
        m.box(x, y, z, 6.1, 2.6, 2.44, c, { roof: null });
        if (m.q >= 0.9) for (let k = 0; k < 4; k++) m.box(x - 2.25 + k * 1.5, y + 0.15, z, 0.22, 2.3, 2.56, shade(c, 0.72));
      };
      let i = 0;
      for (const x of [-6.6, 0, 6.6]) for (const z of [-5, -2.3, 0.4, 3.1]) for (let y = 0, n = 1 + Math.floor(hash(++i, 9, 2) * 3.6); y < n; y++) crate(x, 1.6 + y * 2.65, z, i * 7 + y);
    },
    crane(m) {
      const y = 0xf0a21c, d = 0x37424a;
      m.box(0, -14, 0, 15, 15.4, 13, 0x8b9194, { detail: 0.7, roof: 0x9ea4a5 });
      for (const x of [-5, 5]) for (const z of [-4.4, 4.4]) { m.box(x, 1.4, z, 1.2, 23, 1.2, y); m.box(x, 1.4, z, 2.4, 1.2, 1.8, d); }
      for (const z of [-4.4, 4.4]) { m.box(0, 9, z, 10, 1, 0.9, y); m.rod([-5, 10, z], [5, 23, z], 0.3, 0.3, y, { cols: 4 }); m.rod([5, 10, z], [-5, 23, z], 0.3, 0.3, y, { cols: 4 }); }
      for (const z of [-2.2, 2.2]) m.box(9, 24, z, 48, 1.5, 0.7, y);
      for (let k = 0; k < 11; k++) m.box(-13 + k * 4.4, 24.4, 0, 0.4, 0.5, 4.4, y);
      m.box(0, 24, 0, 1, 12, 1, y, { taper: 0.6 });
      for (const x of [-13, 14, 31]) m.rod([0, 35.6, 0], [x, 25.4, 0], 0.22, 0.22, d, { cols: 4 });
      m.box(-9, 25.4, 0, 7, 3.6, 5, 0xdfe5e7, { style: 1 });
      m.box(17, 22.2, 0, 3, 1.8, 3.4, d); m.box(17, 20.4, 0, 2.2, 1.8, 2.2, 0xdfe5e7, { style: 1 });
      for (const z of [-0.8, 0.8]) m.rod([17, 13.4, z], [17, 21, z], 0.07, 0.07, d, { cols: 3, open: true });
      m.box(17, 10.8, 0, 6.1, 2.6, 2.44, 0xc9402a);
      m.box(0, 36, 0, 0.9, 0.9, 0.9, 0xff3a2a, { kind: -3, detail: 2.4 }); m.box(32.6, 25.4, 0, 0.9, 0.9, 0.9, 0xff3a2a, { kind: -3, detail: 2.4 });
    },
    'harbor-lighthouse'(m) { lighthouse(m, 17, 0xd7372c, 5); },
    'city-block'(m, seed) {
      const w = 46;
      // Quay wall with fenders, promenade, trees and a mixed skyline. +z faces the water.
      m.box(0, -14, 0, w, 16.6, 42, 0x9aa1a3, { detail: 0.6, roof: 0xb9bcb8 });
      for (let i = 0; i < 9; i++) m.box(-20 + i * 5, -1, 21.1, 0.7, 2.6, 0.5, 0x2e363b);
      for (let i = 0; i < 6; i++) if (i % 3 !== seed % 3) m.blob(-19 + i * 7.6, 5.2, 17.5, 1.9, 2, 1.9, leaves(0x2a6a38, 0x79b554), { seed: i, cols: 6, rows: 4, amp: 0.4 });
      for (let i = 0; i < 4; i++) { const x = -17 + i * 11.4; m.rod([x, 2.6, 19.6], [x, 7.6, 19.6], 0.12, 0.1, 0x4a545a, { cols: 4 }); m.box(x, 7.5, 19.6, 0.7, 0.35, 0.7, 0xffe7a8, { kind: -2, detail: 1.4 }); }
      const lots = [[-15, 8, 13, 13, 14], [1, 9, 15, 11, 9], [16, 7, 12, 14, 20], [-14, -9, 15, 15, 40], [3, -8, 14, 16, 58], [17, -10, 13, 14, 34]];
      lots.forEach(([x, z, lw, ld, h], i) => tower(m, x, 2.6, z, lw, ld, h * (0.72 + hash(seed, i, 2) * 0.75), seed * 17 + i));
    },
    'harbor-hills'(m) {
      const ground = mountain(m, { seed: 83, r: 92, h: 74, sharp: 1.05, sx: 1.25, sz: 0.8, cols: 34, rows: 11, peaks: [[0.45, 0, 0.45, 0.6], [-0.5, 0.1, 0.4, 0.5]], skirt: 16, color: greenLand({ seed: 83, top: 90, rock: hex(0x8a8f80), dark: hex(0x2f6040), light: hex(0x6a9a5a) }) });
      for (let i = 0; i < 7; i++) {
        // Each house stands on the shore in front of the hill: walk in from the water to the first dry ground.
        const x = -60 + i * 20;
        let z = 80;
        while (z > 0 && ground(x, z - 3.5) < 2.5) z -= 1;
        z += (i % 2) * 3;
        m.box(x, -3, z, 7, 15 + hash(i, 3, 3) * 10, 7, WALLS[i % WALLS.length], { style: 0 });
      }
    },

    // --- Waikiki ---
    'hotel-tower'(m, seed) {
      const w = [22, 15, 18][seed], h = [46, 62, 36][seed], wall = [0xf6efe2, 0xe9f0f2, 0xf3dcc0][seed];
      m.box(0, -3, 0, 34, 7.6, 22, 0xe7dcc6, { style: 1, roof: 0xd8c8a4 });
      m.box(0, 4.6, 0, w, h, 11, wall, { style: 2 });
      if (seed === 0) { m.box(-10, 4.6, -5, 9, h * 0.8, 13, wall, { style: 2, yaw: 0.35 }); m.box(10, 4.6, -5, 9, h * 0.8, 13, wall, { style: 2, yaw: -0.35 }); }
      if (seed === 1) { m.box(0, 4.6, 0, 5, h + 5, 12.2, 0x9cc4cf, { style: 1 }); m.box(0, h + 9, 0, 9, 1, 9, 0x8a979c); }
      if (seed === 2) { m.box(12.5, 4.6, -1, 8, h * 0.62, 10, 0xe2b48c, { style: 2 }); m.box(-12, 4.6, -1, 7, h * 0.4, 10, 0xe2b48c, { style: 2 }); }
      m.box(w * 0.18, h + 4.6, -1, w * 0.4, 3.4, 5, 0xbfc6c4); m.box(0, h + 4.6, 0, w * 1.03, 0.9, 11.4, 0xffffff);
      // Pool deck and palms at the foot.
      m.box(-6, 4.65, 8.4, 10, 0.12, 4, 0x36c4d8, { kind: -2, detail: 0.35 });
      for (const [x, z, k] of [[14, 13, 1], [-15, 13, 4], [3, 14, 7]]) palm(m, x, 1, z, 0.9, k + seed);
    },
    'beach-palm'(m) { palm(m, 0, 0.6, 0, 1.08, 2); palm(m, 2.6, 0.4, 1.6, 0.84, 5); },
    'beach-umbrella'(m) {
      [[0, 0, 0xff5f4a], [3.4, 1.6, 0x18aeb8], [-3, 2.1, 0xffc53a]].forEach(([x, z, c]) => {
        m.rod([x, -0.4, z], [x, 3.4, z], 0.08, 0.08, 0xfff6e6, { cols: 4, open: true });
        for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, b = (i + 1) / 8 * TAU; m.quad([x + Math.sin(a) * 2, 2.8, z + Math.cos(a) * 2], [x + Math.sin(b) * 2, 2.8, z + Math.cos(b) * 2], [x, 3.7, z], [x, 3.7, z], hex(i % 2 ? 0xffffff : c)); }
        m.box(x + 1.2, 0.3, z, 0.8, 0.25, 2, c); m.box(x - 1.2, 0.3, z, 0.8, 0.25, 2, 0xffffff);
      });
    },
    'diamond-head'(m) {
      // Old tuff crater: a ring of gullied slopes, highest on the seaward side.
      m.grid(m.segs(72, 36), m.segs(17, 10), (u, v) => {
        const a = u * TAU, sx = Math.sin(a), cz = Math.cos(a), d = 170 * Math.pow(1 - v, 0.9);
        const rim = 92, t = d > rim ? (d - rim) / (170 - rim) : 0;
        const top = 62 + 40 * Math.pow(Math.max(0, sx * 0.75 + cz * 0.66), 2) + (noise(sx * 3 + 4, 1, cz * 3) - 0.5) * 22;
        const gully = ridge(sx * 7 + 2, d * 0.006, cz * 7 + 5, 2);
        const y = d > rim ? top * Math.pow(1 - t, 1.35) * (0.72 + 0.38 * lerp(gully, 0.75, t * 0.5)) : top * (0.45 + 0.6 * Math.pow(d / rim, 4)) * (0.72 + 0.38 * lerp(0.5, gully, d / rim));
        return [sx * d * 1.12, y - 6, cz * d * 0.86];
      }, (p, n) => {
        const patch = fbm(p[0] * 0.03, p[1] * 0.03, p[2] * 0.03, 3);
        const c = mix(mix(hex(0x9a7a4e), hex(0xc9a873), patch), hex(0x7a9248), step(0.42, 0.66, n[1] + (patch - 0.5) * 0.5 - p[1] * 0.002));
        return shade(c, 0.78 + 0.35 * step(0, 90, p[1]));
      }, { wrap: true });
    },
    'surf-arch'(m) {
      eventArch(m, 21.5, 18.5, 16, [0xff6a4a, 0xffffff, 0xffc94a, 0xffffff], { bands: 20 });
      m.box(0, 22, 0, 17, 4, 1.4, 0xfffaf0); m.box(0, 22.5, 0, 15.6, 3, 1.6, 0x18aeb8);
      // Surfboards on top.
      [[-4.4, 0xff6a4a, 0.28], [0, 0xffd65a, 0], [4.4, 0x2fc3c9, -0.28]].forEach(([x, c, lean]) => m.at(x, 29, 0, 0, 1, k => k.grid(10, 8, (u, v) => {
        const y = (v - 0.5) * 9, r = 1.05 * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(v * 2 - 1), 2.4)), 0.6), a = u * TAU;
        return [Math.sin(a) * r - y * lean * 0.5, y, Math.cos(a) * r * 0.22];
      }, (p, n, v) => hex(Math.abs(v - 0.5) < 0.1 ? 0xffffff : c), { wrap: true, detail: 0 })));
    },
    catamaran(m) {
      for (const x of [-2.4, 2.4]) m.at(x, -0.4, 0, 0, 1, k => hull(k, 0.75, 11.5, 1.5, 0xffffff, { stripe: 0x18aeb8 }));
      m.box(0, 0.95, -0.4, 5, 0.25, 5.6, 0xc9a56a, { detail: 0.3 });
      m.rod([0, 1, 0.8], [0, 14.4, 0.4], 0.17, 0.09, 0xeef1f2, { cols: 5 });
      const sail = (pts, c) => { m.quad(pts[0], pts[1], pts[2], pts[2], hex(c)); m.quad(pts[1], pts[0], pts[2], pts[2], hex(c)); };
      sail([[0.1, 2, 0.4], [0.9, 2, -4.8], [0.1, 13.8, 0.3]], 0xff5f4a); sail([[0.55, 5.4, -3.7], [0.9, 2, -4.8], [0.08, 6.4, 0.42]], 0xffc94a);
      sail([[0.1, 1.6, 5.2], [0.7, 1.9, 1.1], [0.1, 11, 0.9]], 0xffffff);
    },

    // --- Qixingtan ---
    'coast-range'(m) {
      // The steep green wall behind Hualien, with grey landslide scars and cloud on the shoulders.
      mountain(m, { seed: 91, r: 165, h: 235, sharp: 0.85, sx: 1.2, sz: 0.85, cols: 52, rows: 17, peaks: [[0.46, 0.1, 0.62, 0.86], [-0.5, -0.05, 0.6, 0.92], [0.1, 0.4, 0.5, 0.55]], skirt: 30, freq: 0.019,
        color: greenLand({ seed: 91, dark: hex(0x1f5238), light: hex(0x4c8850), rock: hex(0x8f958c), steep: 0.4, top: 190 }) });
      for (const [x, y, z, s, k] of [[-70, 92, 62, 34, 2.4], [20, 108, 74, 40, 2.6], [88, 88, 60, 32, 2.4]]) m.puff(x, y, z, s, 0xf6fafc, 0.5, { wide: k });
    },
    tetrapods(m) {
      const legs = [[0, 1, 0], [0.94, -0.33, 0], [-0.47, -0.33, 0.82], [-0.47, -0.33, -0.82]], c = hex(0xa6abab);
      [[0, 1.5, 0, 0.2, 1.5], [3.9, 1, 1.4, 1.4, 1.3], [-3.3, 0.9, 1.9, 2.6, 1.35], [0.8, 0.8, -3.6, 0.9, 1.3], [1.5, 3.6, 0.5, 2.1, 1.25]].forEach(([x, y, z, yaw, s], i) => m.at(x, y, z, yaw, s, k => {
        const tone = shade(c, 0.75 + hash(i, 1, 2) * 0.35), lean = i % 2 ? 0.45 : -0.3;
        for (const [lx, ly, lz] of legs) {
          const ty = ly * Math.cos(lean) - lz * Math.sin(lean), tz = ly * Math.sin(lean) + lz * Math.cos(lean);
          k.rod([0, 0, 0], [lx * 1.9, ty * 1.9, tz * 1.9], 0.78, 0.5, tone, { cols: 7, detail: 0.7 });
        }
      }));
    },
    'shore-pine'(m) { conifer(m, 0, 0.4, 0, 1, 1); conifer(m, 4, 0.2, 1.8, 0.74, 4); },
    'bay-lighthouse'(m) { lighthouse(m, 20, 0x2f5f9a, 8); m.box(5.6, 0, 2, 6, 4, 6, 0xf5f1e8, { style: 0, roof: 0x2f5f9a }); },
    'harbour-gate'(m) {
      eventArch(m, 21.5, 18.5, 16, [0x2f6fae, 0xf5f8fa], { bands: 18 });
      m.box(0, 22, 0, 20, 4, 1.5, 0xf5f1e8); m.box(0, 22.6, 0, 18.6, 2.8, 1.7, 0x1f4f86);
      m.box(0, 26, 0, 25, 0.8, 4.6, 0xd8483a); m.box(0, 26.8, 0, 22, 1, 3, 0xd8483a, { taper: 0.6 });
      for (const x of [-9, -3, 3, 9]) { m.lathe(x, 0, [[0, 19.4], [1, 19.8], [1.25, 20.7], [1, 21.6], [0, 22]], 0xff6a34, { cols: 8, kind: -2, detail: 1.3 }); }
    },
    'fishing-boat'(m) {
      hull(m, 2.3, 14, 2.3, 0x2f6fae, { y: -0.5, stripe: 0xf5f8fa, deck: 0xb98e5c });
      m.box(0, 1.6, -2.8, 3.2, 3.2, 4, 0xf7f7f2, { roof: 0x2f6fae }); m.box(0, 3.3, -0.74, 2.8, 1, 0.12, 0x27343f);
      for (const x of [-1.62, 1.62]) m.box(x, 3.3, -2.6, 0.1, 0.9, 2.8, 0x27343f);
      m.box(0, 4.8, -2.8, 3.7, 0.3, 4.6, 0xd8483a); m.rod([0, 4.8, -2.8], [0, 9.6, -2.8], 0.14, 0.08, 0xe8e8e2, { cols: 4 });
      m.rod([0, 1.7, 3.4], [0, 7, 3.2], 0.14, 0.09, 0xe8e8e2, { cols: 4 }); m.rod([0, 6.8, 3.2], [0, 7.4, -2.8], 0.05, 0.05, 0x59636a, { cols: 3, open: true });
      for (let i = 0; i < 6; i++) m.lathe(0, 2.2 - i * 0.95, [[0, 6.1], [0.34, 6.4], [0, 6.75]], 0xfff3c4, { cols: 6, kind: -2, detail: 1.8 });
    },

    // --- Pacific Crown ---
    'crown-monument'(m) {
      const gold = (p, n) => mix(hex(0xb87a14), hex(0xffdf7a), clamp01(0.45 + n[1] * 0.3 + n[0] * 0.25));
      stack(m, { seed: 101, rx: 26, h: 5, low: -14, taper: 0.12, ledge: 0.1, rough: 0.2, cols: 26, rows: 8, wall: 0.7, color: layered(hex(0x2d3946), hex(0x5a6b7c), null, { seed: 101 }) });
      m.lathe(0, 0, [[18.5, 3], [18.5, 5.4], [17.4, 6], [16.6, 7], [16.6, 13], [17.6, 13.8], [17.6, 15], [15.4, 15], [15.4, 12]], gold, { cols: m.segs(40, 24) });
      for (let i = 0; i < 10; i++) {
        const a = i / 10 * TAU, tall = i % 2 ? 11 : 17, x = Math.sin(a) * 16.6, z = Math.cos(a) * 16.6;
        m.at(x, 14, z, a, 1, k => {
          k.grid(8, 5, (u, v) => { const r = 4.6 * Math.pow(1 - v, 0.9), b = u * TAU; return [Math.sin(b) * r, v * tall, Math.cos(b) * r * 0.3]; }, gold, { wrap: true, detail: 0 });
          k.blob(0, tall + 0.8, 0, 1.3, 1.3, 1.3, gold, { cols: 8, rows: 6, amp: 0, detail: 0 });
          k.lathe(0, 1.1, [[0, -5.6], [1.2, -4.2], [0, -2.8]], i % 2 ? 0x2fc3ff : 0xff3a5e, { cols: 6, flat: true, kind: -2, detail: 1.1 });
        });
      }
      m.lathe(0, 0, [[6, 5], [2.6, 8], [2, 22], [3.4, 24], [0, 25]], 0x5a6b7c);
      m.lathe(0, 0, [[0, 24.6], [4.2, 30], [2.4, 33.6], [0, 34.4]], 0xbfeaff, { cols: 8, flat: true, kind: -2, detail: 1.1 });
      m.puff(0, 30, 0, 16, 0x9fdcff, 0.3);
    },
    grandstand(m) {
      m.box(0, -4, 0, 28, 6, 15, 0x55606e, { detail: 0.5 });
      const cloth = [0xe8443a, 0xf6c23a, 0x2f7fd8, 0xffffff, 0x35b36a, 0x8a55d8, 0xff8a3a], skin = [0xf0c8a0, 0xc98e62, 0x8a5a3c];
      const rows = m.q < 0.9 ? 5 : 7;
      for (let r = 0; r < rows; r++) {
        const y = 2 + r * 1.15, z = 5.4 - r * 1.5;
        m.box(0, 1.6, z, 25, y - 1.6 + 0.5, 1.5, r % 2 ? 0x7b4bd0 : 0x6a3fbc);
        for (let i = 0; i < 19; i++) if (hash(i, r, 7) > 0.2) {
          const x = -11.4 + i * 1.27 + (hash(i, r, 8) - 0.5) * 0.4, stand = hash(i, r, 5) > 0.7 ? 0.45 : 0;
          m.box(x, y + 0.5, z, 0.62, 0.95 + stand, 0.5, cloth[Math.floor(hash(i, r, 1) * cloth.length)]);
          m.box(x, y + 1.45 + stand, z, 0.38, 0.42, 0.38, skin[Math.floor(hash(i, r, 2) * 3)]);
        }
      }
      for (const x of [-12.6, -4.2, 4.2, 12.6]) { m.rod([x, 1, -6.4], [x, 15, -6.4], 0.3, 0.24, 0xd7dde4, { cols: 5 }); m.rod([x, 14.8, -6.4], [x, 13.6, 5], 0.24, 0.16, 0xd7dde4, { cols: 4 }); }
      m.quad([-14, 13.8, 6], [14, 13.8, 6], [14, 15.4, -7], [-14, 15.4, -7], hex(0xf4f6fa)); m.quad([-14, 15.3, -7], [14, 15.3, -7], [14, 13.7, 6], [-14, 13.7, 6], hex(0xb8bfd0));
      m.box(0, 13, 6, 28, 1.5, 0.3, 0xffc83a);
      for (let i = 0; i < 5; i++) { const x = -12 + i * 6; m.rod([x, 15, -6.6], [x, 20, -6.6], 0.1, 0.07, 0xd7dde4, { cols: 4 }); const c = hex(cloth[i]); m.quad([x, 18, -6.6], [x + 2.6, 18.2, -6.3], [x + 2.6, 19.7, -6.3], [x, 19.8, -6.6], c); m.quad([x + 2.6, 18.2, -6.3], [x, 18, -6.6], [x, 19.8, -6.6], [x + 2.6, 19.7, -6.3], c); }
    },
    'torch-buoy'(m) {
      m.lathe(0, 0, [[1.5, -1.2], [1.9, 0], [1.7, 0.9], [0.7, 1.4], [0.45, 5.4], [1.3, 6.4], [1.35, 6.8], [0.4, 6.7]], (p, n) => hex(p[1] < 1 ? 0xd93a2c : p[1] > 5.8 ? 0xffc83a : 0x2d3440), { cols: 10 });
      m.grid(8, 5, (u, v) => { const r = 1.15 * Math.sin(Math.min(1, v * 1.15 + 0.22) * Math.PI) * (1 - v * 0.45), a = u * TAU; return [Math.sin(a) * r, 6.6 + v * 3.4, Math.cos(a) * r]; }, (p, n, v) => mix(hex(0xffd24a), hex(0xff5a14), v), { wrap: true, kind: -2, detail: 2.4 });
      m.puff(0, 8, 0, 4.2, 0xff8a2a, 0.35);
    },
    yacht(m) {
      hull(m, 3.3, 24, 3.4, 0xf9fbfd, { y: -0.7, stripe: 0x1f3a5e, deck: 0xc9a56a });
      m.box(0, 2.6, -2.4, 5, 2.3, 12, 0xf9fbfd, { taper: 0.92 }); m.box(0, 3.3, -2.2, 5.06, 0.9, 11.4, 0x1c2733, { taper: 0.95 });
      m.box(0, 4.9, -3.4, 4.2, 2, 7.6, 0xf9fbfd, { taper: 0.88 }); m.box(0, 5.5, -3.2, 4.24, 0.8, 7.2, 0x1c2733, { taper: 0.92 });
      m.box(0, 6.9, -4.4, 3.4, 0.25, 4.6, 0xf9fbfd); m.rod([0, 6.9, -5], [0, 10, -5.6], 0.2, 0.08, 0xdfe5e7, { cols: 4 });
      m.box(0, 3.2, 3.9, 4.4, 0.12, 0.12, 0xffe7a8, { kind: -2, detail: 1.2 });
    },
    'storm-stack'(m) {
      const color = layered(hex(0x44566a), hex(0x64798d), hex(0x5c7a60), { seed: 111, band: 0.26, top: 44 });
      stack(m, { seed: 111, rx: 17, rz: 14, h: 46, taper: 0.62, ledge: 0.09, rough: 0.34, jag: 0.5, cols: 18, rows: 13, wall: 0.86, flat: true, color });
      m.at(17, 0, 8, 1, 1, k => stack(k, { seed: 114, rx: 10, h: 25, taper: 0.6, ledge: 0.09, rough: 0.34, jag: 0.5, cols: 13, rows: 9, wall: 0.86, flat: true, color }));
      m.at(-14, 0, -9, 2, 1, k => stack(k, { seed: 117, rx: 7, h: 13, taper: 0.5, ledge: 0.09, rough: 0.34, jag: 0.5, cols: 10, rows: 7, flat: true, color }));
      for (let i = 0; i < 4; i++) m.puff(Math.sin(i * 1.9) * 17, 0.5, Math.cos(i * 1.9) * 15, 5, 0xf2f8ff, 0.42, { phase: i / 4, rise: 6, speed: 0.22 });
    },

    // --- open sea ---
    // Shore radius ISLAND.r metres; the island runtime scales it to its own size.
    'tropical-island'(m) {
      const land = (x, z) => {
        const d = Math.hypot(x, z / 0.82) / ISLAND.r, a = Math.atan2(x, z);
        const t = d / (1 + (noise(Math.sin(a) * 1.6 + 5, 1, Math.cos(a) * 1.6) - 0.5) * 0.34);
        const hill = Math.pow(Math.max(0, 1 - Math.hypot(x / ISLAND.r + 0.2, z / ISLAND.r - 0.12) / 0.7), 1.1) * 15 * (0.5 + 0.8 * ridge(x * 0.13 + 3, 1, z * 0.13, 3));
        return lerp(1.7, -6, step(0.66, 1.18, t)) + hill;
      };
      m.grid(m.segs(36, 20), m.segs(12, 8), (u, v) => {
        const d = ISLAND.r * 1.18 * (1 - v), x = Math.sin(u * TAU) * d, z = Math.cos(u * TAU) * d * 0.82;
        return [x, land(x, z), z];
      }, (p, n) => {
        const patch = fbm(p[0] * 0.22, 2, p[2] * 0.22, 3), green = mix(hex(0x1f6a34), hex(0x74b648), step(0.35, 0.65, patch));
        const c = mix(mix(shade(SAND, 0.82), SAND, step(-0.6, 0.6, p[1])), green, step(1.1, 1.75, p[1] + (patch - 0.5) * 0.9));
        return mix(c, hex(0x8a7d68), step(0.72, 0.5, n[1]) * step(3, 5, p[1]));
      }, { wrap: true, detail: 0.8 });
      for (let i = 0; i < ISLAND.palms; i++) {
        const a = i * 2.4 + 0.6, d = ISLAND.r * (0.5 + hash(i, 3, 3) * 0.24), x = Math.sin(a) * d, z = Math.cos(a) * d * 0.82;
        palm(m, x, land(x, z), z, 0.72 + hash(i, 4, 4) * 0.34, i + 1);
      }
      for (let i = 0; i < 8; i++) {
        const a = i * 2.4 + 2, d = ISLAND.r * (0.2 + (i % 4) * 0.1), x = Math.sin(a) * d, z = Math.cos(a) * d * 0.82;
        m.blob(x, land(x, z) + 1, z, 2.3, 1.7, 2.2, leaves(0x17502a, 0x63b04a), { seed: i, amp: 0.5, freq: 2.2, cols: 7, rows: 4 });
      }
      for (let i = 0; i < 5; i++) { const a = 1 + i * 0.34, d = ISLAND.r * 0.97; m.blob(Math.sin(a) * d, -0.2, Math.cos(a) * d * 0.82, 1.7, 1.5, 1.4, layered(hex(0x57524a), hex(0x93897a), null, {}), { seed: i, cols: 7, rows: 5, flat: true }); }
      // A small beach hut.
      const hx = ISLAND.r * 0.42, hz = -ISLAND.r * 0.4, hy = land(hx, hz) - 0.4;
      m.box(hx, hy, hz, 3.4, 2.9, 3, 0xc99a62, { detail: 0.4, yaw: 0.6 });
      m.lathe(hx, hz, [[3.1, hy + 2.5], [0, hy + 5]], 0xd9b56a, { cols: 8, flat: true, detail: 0.7 });
    },
    'distant-island'(m) {
      mountain(m, { seed: 121, r: 62, h: 58, sharp: 1.1, sx: 1.3, sz: 0.85, cols: 40, rows: 13, peaks: [[0.5, 0.05, 0.42, 0.72], [-0.55, 0, 0.42, 0.52]], color: greenLand({ seed: 121, beach: 1.6, dark: hex(0x1f6a42), light: hex(0x5faa52), steep: 0.38, top: 60 }) });
      m.puff(-6, 46, 8, 17, 0xffffff, 0.42, { wide: 2 });
    }
  };

  function build(name, options) {
    const o = options || {};
    if (!Object.prototype.hasOwnProperty.call(MODELS, name)) throw new Error('Unknown scenery model: ' + name);
    const mesh = new Mesh(o.quality || 1);
    MODELS[name](mesh, o.variant || 0);
    return mesh;
  }
  // What a model needs drawn: 'solid', 'lava' and 'mist' are one draw call each.
  function stats(name, options) {
    const m = build(name, options);
    return { solid: m.index.length / 3, lava: m.lava.index.length / 3, mist: m.mist.index.length / 3 };
  }

  const Core = {
    VERSION, MODELS: Object.freeze(Object.keys(MODELS)), VOLCANO, ISLAND, build, stats, coastLand, noise, fbm, ridge,
    visualOnly: true, collisionAdded: false, physicsUntouched: true, externalAssets: false
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = Core;
  root.JETSKI_SCENERY_MODELS = Core;

  // ------------------------------------------------------------- runtime ----
  const THREE = root.THREE;
  if (!THREE || !THREE.MeshLambertMaterial) return;

  // One small repeating noise picture made in memory: value in r, two bump directions in g and b.
  const SIZE = 64;
  function grainTexture() {
    const wrap = (x, y, cells, z) => {
      const fx = x / SIZE * cells, fy = y / SIZE * cells, xi = Math.floor(fx), yi = Math.floor(fy);
      const u = fx - xi, v = fy - yi, su = u * u * (3 - 2 * u), sv = v * v * (3 - 2 * v), h = (a, b) => hash(a % cells, b % cells, z);
      return lerp(lerp(h(xi, yi), h(xi + 1, yi), su), lerp(h(xi, yi + 1), h(xi + 1, yi + 1), su), sv);
    };
    const data = new Uint8Array(SIZE * SIZE * 4);
    for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) for (let k = 0; k < 4; k++) {
      const v = wrap(x, y, 8, k * 9) * 0.45 + wrap(x, y, 16, k * 9 + 1) * 0.33 + wrap(x, y, 32, k * 9 + 2) * 0.22;
      data[(y * SIZE + x) * 4 + k] = Math.round(clamp01((v - 0.5) * 1.5 + 0.5) * 255);
    }
    const texture = new THREE.DataTexture(data, SIZE, SIZE, THREE.RGBAFormat);
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.magFilter = THREE.LinearFilter;
    texture.minFilter = THREE.LinearMipmapLinearFilter;
    texture.generateMipmaps = true;
    texture.needsUpdate = true;
    return texture;
  }

  const uniforms = {
    sceneryGrain: { value: null },
    sceneryTime: { value: 0 },
    scenerySky: { value: new THREE.Color(0xbfe0f2) },
    sceneryLit: { value: 0.1 }
  };
  const materials = {};

  function patch(material, key, edit) {
    material.onBeforeCompile = shader => { Object.assign(shader.uniforms, uniforms); edit(shader); };
    material.customProgramCacheKey = () => 'scenery-' + key;
    return material;
  }
  const swap = (shader, stage, chunk, code) => { shader[stage] = shader[stage].replace(`#include <${chunk}>`, code); };

  function solidMaterial() {
    return patch(new THREE.MeshLambertMaterial({ vertexColors: true }), 'solid', shader => {
      swap(shader, 'vertexShader', 'common', `#include <common>
        varying vec2 vKind; varying vec3 vSpot; varying vec3 vFacing;`);
      swap(shader, 'vertexShader', 'begin_vertex', `#include <begin_vertex>
        vKind = uv; vFacing = normal; vSpot = position;
        #ifdef USE_INSTANCING
          vSpot *= length(instanceMatrix[1].xyz);
        #endif`);
      swap(shader, 'fragmentShader', 'common', `#include <common>
        varying vec2 vKind; varying vec3 vSpot; varying vec3 vFacing;
        uniform sampler2D sceneryGrain; uniform float sceneryTime; uniform vec3 scenerySky; uniform float sceneryLit;
        vec3 sceneryGlow = vec3(0.0); vec3 sceneryBump = vec3(0.0);
        float sceneryHash(vec2 p) { return fract(sin(dot(mod(p, 317.0), vec2(12.9898, 78.233))) * 43758.5453); }
        // Soft-edged hole from lo to hi; turns into its average when windows get smaller than a pixel.
        float sceneryHole(float f, float lo, float hi, float w) {
          float hole = smoothstep(lo - w, lo + w, f) * (1.0 - smoothstep(hi - w, hi + w, f));
          return mix(hole, hi - lo, smoothstep(0.3, 0.8, w));
        }`);
      swap(shader, 'fragmentShader', 'color_fragment', `#include <color_fragment>
        if (vKind.y > -0.5) {
          float style = floor(vKind.x / 200.0);
          vec2 at = vec2(vKind.x - style * 200.0, vKind.y), cell = floor(at), f = fract(at), w = clamp(fwidth(vKind), 0.001, 1.0);
          float x = style < 0.5 ? sceneryHole(f.x, 0.2, 0.8, w.x) : style < 1.5 ? sceneryHole(f.x, 0.04, 0.96, w.x) : sceneryHole(f.x, 0.08, 0.92, w.x);
          float y = style < 0.5 ? sceneryHole(f.y, 0.26, 0.82, w.y) : style < 1.5 ? sceneryHole(f.y, 0.16, 0.98, w.y) : sceneryHole(f.y, 0.36, 0.98, w.y);
          float hole = x * y, any = sceneryHash(cell);
          float rim = pow(1.0 - abs(dot(normalize(vNormal), normalize(vViewPosition))), 2.0);
          vec3 glass = mix(vec3(0.03, 0.055, 0.08), scenerySky, 0.16 + 0.12 * any + 0.45 * rim);
          if (style > 0.5 && style < 1.5) glass = mix(glass, diffuseColor.rgb, 0.45);
          diffuseColor.rgb *= 0.86 + 0.14 * step(0.5, fract(cell.y * 0.5));
          diffuseColor.rgb = mix(diffuseColor.rgb, glass, hole);
          float lamp = step(1.0 - sceneryLit, sceneryHash(cell + 41.0)) * hole;
          sceneryGlow = glass * hole * 0.3 + vec3(1.0, 0.68, 0.32) * lamp * 0.9;
        } else if (vKind.y > -1.5) {
          // Grain from the side the surface faces.
          vec3 facing = vFacing * vFacing;
          float up = smoothstep(0.2, 0.6, facing.y), turn = smoothstep(0.35, 0.65, facing.x / max(0.001, facing.x + facing.z));
          const vec2 tall = vec2(0.04, 0.11);
          vec3 grain = mix(mix(texture2D(sceneryGrain, vSpot.xy * tall).rgb, texture2D(sceneryGrain, vSpot.zy * tall).rgb, turn), texture2D(sceneryGrain, vSpot.xz * 0.075).rgb, up);
          // Close rock is rough; far mountains keep only their large shapes, so nothing repeats.
          float close = vKind.x / (1.0 + vViewPosition.z * 0.006);
          diffuseColor.rgb *= 1.0 + close * (grain.r - 0.5) * 1.1;
          sceneryBump = (grain.gbr - 0.5) * close * 1.3;
        } else {
          float beat = vKind.y > -2.5 ? 0.88 + 0.12 * sin(sceneryTime * 2.4) : step(fract(sceneryTime * 0.6), 0.5) + 0.04;
          sceneryGlow = diffuseColor.rgb * vKind.x * beat;
          diffuseColor.rgb *= 0.35;
        }`);
      swap(shader, 'fragmentShader', 'normal_fragment_maps', `#include <normal_fragment_maps>
        normal = normalize(normal + mat3(viewMatrix) * sceneryBump);`);
      swap(shader, 'fragmentShader', 'emissivemap_fragment', `#include <emissivemap_fragment>
        totalEmissiveRadiance += sceneryGlow;`);
    });
  }

  function lavaMaterial() {
    return patch(new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide }), 'lava', shader => {
      swap(shader, 'vertexShader', 'common', '#include <common>\nvarying vec2 vFlow;');
      swap(shader, 'vertexShader', 'begin_vertex', '#include <begin_vertex>\nvFlow = uv;');
      swap(shader, 'fragmentShader', 'common', '#include <common>\nvarying vec2 vFlow; uniform sampler2D sceneryGrain; uniform float sceneryTime;');
      swap(shader, 'fragmentShader', 'color_fragment', `#include <color_fragment>
        float slow = 1.0 - 0.45 * vFlow.x * vFlow.x;
        vec2 run = vec2(vFlow.x * 0.09, vFlow.y * 0.03 - sceneryTime * 0.05 * slow);
        float crust = texture2D(sceneryGrain, run).r * 0.62 + texture2D(sceneryGrain, run * 2.7 + 0.31).g * 0.38;
        float heat = clamp((crust - 0.36) * 2.6 + (1.0 - abs(vFlow.x)) * 0.55, 0.0, 1.0);
        diffuseColor.rgb = mix(vec3(0.16, 0.018, 0.004), vec3(1.7, 0.27, 0.025), smoothstep(0.08, 0.55, heat));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(2.6, 1.15, 0.22), smoothstep(0.55, 1.0, heat));`);
    });
  }

  function mistMaterial() {
    return patch(new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false }), 'mist', shader => {
      swap(shader, 'vertexShader', 'common', '#include <common>\nattribute vec4 mistData; varying vec3 vPuff; uniform float sceneryTime;');
      swap(shader, 'vertexShader', 'begin_vertex', `#include <begin_vertex>
        float age = fract(mistData.y + sceneryTime * mistData.w);
        float moving = step(0.0001, mistData.w);
        transformed.y += mistData.z * age;
        transformed.x += abs(mistData.z) * age * age * 0.3 * moving;`);
      swap(shader, 'vertexShader', 'project_vertex', `
        mat4 mistMatrix = modelViewMatrix;
        #ifdef USE_INSTANCING
          mistMatrix = modelViewMatrix * instanceMatrix;
        #endif
        vec4 mvPosition = mistMatrix * vec4(transformed, 1.0);
        float grow = mistData.x * length(mistMatrix[1].xyz) * mix(1.0, 0.55 + age * 1.15, moving);
        mvPosition.xy += uv * grow;
        vPuff = vec3(uv.x / max(1.0, abs(uv.x)), uv.y, mix(1.0, smoothstep(0.0, 0.12, age) * (1.0 - smoothstep(0.45, 1.0, age)), moving));
        gl_Position = projectionMatrix * mvPosition;`);
      swap(shader, 'fragmentShader', 'common', '#include <common>\nvarying vec3 vPuff; uniform sampler2D sceneryGrain;');
      swap(shader, 'fragmentShader', 'color_fragment', `#include <color_fragment>
        float ragged = texture2D(sceneryGrain, vPuff.xy * 0.16 + 0.5).r;
        float soft = 1.0 - smoothstep(0.1, 1.0, length(vPuff.xy) + (ragged - 0.5) * 0.7);
        diffuseColor.a *= soft * soft * vPuff.z;`);
    });
  }

  function material(kind) {
    if (!uniforms.sceneryGrain.value) uniforms.sceneryGrain.value = grainTexture();
    if (!materials[kind]) materials[kind] = kind === 'lava' ? lavaMaterial() : kind === 'mist' ? mistMaterial() : solidMaterial();
    return materials[kind];
  }

  function toGeometry(source, extra) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(source.position, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(source.uv, 2));
    for (const [attribute, list, size] of extra) g.setAttribute(attribute, new THREE.Float32BufferAttribute(list, size));
    g.setIndex(source.index);
    return g;
  }
  const solidGeometry = m => toGeometry(m, [['normal', m.normal, 3], ['color', m.color, 3]]);

  // Finished geometry is kept, so coming back to a track costs nothing.
  const geometries = new Map();
  function geometry(name, kind, options) {
    const o = options || {}, key = [name, o.variant || 0, o.quality || 1].join('|');
    if (!geometries.has(key)) {
      const m = build(name, o), set = {};
      if (m.index.length) set.solid = solidGeometry(m);
      if (m.lava.index.length) set.lava = toGeometry(m.lava, []);
      if (m.mist.index.length) set.mist = toGeometry(m.mist, [['color', m.mist.color, 4], ['mistData', m.mist.data, 4]]);
      geometries.set(key, set);
    }
    return geometries.get(key)[kind || 'solid'] || null;
  }

  Object.assign(Core, {
    material, geometry, uniforms,
    coastMesh(points, nearest) { return new THREE.Mesh(solidGeometry(coastLand(points, nearest)), material('solid')); },
    setTime(seconds) { uniforms.sceneryTime.value = seconds % 3600; },
    setLight(sky, lit) { uniforms.scenerySky.value.setHex(sky); uniforms.sceneryLit.value = lit; }
  });
})(typeof window !== 'undefined' ? window : globalThis);

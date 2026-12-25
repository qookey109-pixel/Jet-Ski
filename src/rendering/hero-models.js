// Original procedural jet ski hulls + riders for the player and the three rivals.
// Four real hull silhouettes (one per selectable craft) and one shared rider rig.
// Presentation only: geometry is generated in code (no download, no texture files except a
// tiny in-memory race number), and nothing here writes transforms of `ski` or of an AI agent.
(function (root) {
  'use strict';

  const VERSION = 'HERO-1';

  // z runs stern (-) to bow (+); y = 0 is the still-water line. Half widths in metres.
  // [z, keelY, chineHalf, chineY, gunwaleHalf, gunwaleY, deckHalf, deckY]
  const HULLS = Object.freeze({
    'wave-dart': Object.freeze({
      sections: [
        [-1.72, -0.20, 0.52, -0.04, 0.60, 0.26, 0.46, 0.38],
        [-1.10, -0.26, 0.60, -0.05, 0.70, 0.29, 0.52, 0.42],
        [-0.30, -0.28, 0.62, -0.03, 0.74, 0.33, 0.52, 0.45],
        [0.50, -0.26, 0.56, 0.03, 0.70, 0.40, 0.46, 0.55],
        [1.20, -0.16, 0.38, 0.16, 0.52, 0.48, 0.32, 0.60],
        [1.72, 0.06, 0.16, 0.32, 0.26, 0.54, 0.15, 0.60],
        [1.98, 0.34, 0.03, 0.46, 0.06, 0.55, 0.03, 0.57]
      ],
      hood: { z0: -0.05, z1: 1.42, half: 0.36, top: 1.00, peak: 0.30 },
      seat: { z0: -1.42, z1: 0.12, half: 0.25, top: 0.82, step: 0.10 },
      shield: 0.26
    }),
    'reef-cruiser': Object.freeze({
      sections: [
        [-1.80, -0.20, 0.66, -0.05, 0.76, 0.30, 0.60, 0.42],
        [-1.10, -0.27, 0.74, -0.06, 0.86, 0.33, 0.66, 0.46],
        [-0.30, -0.29, 0.75, -0.04, 0.88, 0.37, 0.64, 0.50],
        [0.50, -0.27, 0.70, 0.02, 0.84, 0.44, 0.58, 0.60],
        [1.20, -0.18, 0.54, 0.12, 0.68, 0.53, 0.44, 0.68],
        [1.70, 0.00, 0.32, 0.26, 0.44, 0.60, 0.28, 0.69],
        [2.00, 0.28, 0.08, 0.44, 0.14, 0.61, 0.08, 0.65]
      ],
      hood: { z0: -0.05, z1: 1.40, half: 0.46, top: 1.06, peak: 0.28 },
      seat: { z0: -1.62, z1: 0.12, half: 0.31, top: 0.86, step: 0.05 },
      shield: 0.36, floats: true
    }),
    'storm-fin': Object.freeze({
      sections: [
        [-1.74, -0.18, 0.46, -0.03, 0.56, 0.24, 0.42, 0.34],
        [-1.10, -0.25, 0.54, -0.05, 0.66, 0.26, 0.48, 0.38],
        [-0.30, -0.27, 0.56, -0.04, 0.70, 0.29, 0.48, 0.41],
        [0.60, -0.25, 0.48, 0.01, 0.62, 0.34, 0.40, 0.49],
        [1.35, -0.16, 0.30, 0.10, 0.42, 0.38, 0.25, 0.49],
        [1.95, 0.00, 0.12, 0.22, 0.20, 0.40, 0.11, 0.45],
        [2.30, 0.20, 0.02, 0.30, 0.04, 0.38, 0.02, 0.40]
      ],
      hood: { z0: -0.05, z1: 1.55, half: 0.31, top: 0.92, peak: 0.26 },
      seat: { z0: -1.30, z1: 0.12, half: 0.22, top: 0.78, step: 0.17 },
      shield: 0.18, fin: true
    }),
    'lagoon-hopper': Object.freeze({
      sections: [
        [-1.48, -0.20, 0.58, -0.02, 0.66, 0.34, 0.50, 0.46],
        [-0.95, -0.28, 0.66, -0.03, 0.76, 0.38, 0.56, 0.50],
        [-0.25, -0.30, 0.67, 0.00, 0.80, 0.43, 0.56, 0.54],
        [0.45, -0.28, 0.62, 0.08, 0.76, 0.52, 0.52, 0.66],
        [1.02, -0.18, 0.48, 0.22, 0.62, 0.62, 0.42, 0.76],
        [1.42, 0.04, 0.28, 0.38, 0.40, 0.68, 0.26, 0.77],
        [1.64, 0.34, 0.08, 0.54, 0.14, 0.69, 0.08, 0.73]
      ],
      hood: { z0: -0.05, z1: 1.16, half: 0.42, top: 1.10, peak: 0.28 },
      seat: { z0: -1.22, z1: 0.12, half: 0.27, top: 0.88, step: 0.08 },
      shield: 0.24, lights: true
    })
  });

  // Rivals reuse the same hulls so the grid reads as one family of craft.
  const RIVALS = Object.freeze({
    coral: Object.freeze({ craft: 'wave-dart', number: '21', crest: 'stripe' }),
    tide: Object.freeze({ craft: 'storm-fin', number: '34', crest: 'fin' }),
    mango: Object.freeze({ craft: 'lagoon-hopper', number: '8', crest: 'pods' })
  });
  const NUMBERS = Object.freeze({ kai: '7', nalu: '12', riko: '23', atlas: '88', sol: '5' });

  // Water sits below the movement parent's origin (player hydrodynamics ~0.60 m, AI 0.78 m).
  const PLAYER_WATERLINE = -0.70;
  const AI_WATERLINE = -0.88;

  function catmull(a, b, c, d, t) {
    const t2 = t * t, t3 = t2 * t;
    return 0.5 * ((2 * b) + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
  }

  function sampleSections(sections, count) {
    const out = [];
    const n = sections.length;
    for (let i = 0; i < count; i++) {
      const u = (i / (count - 1)) * (n - 1);
      const k = Math.min(n - 2, Math.floor(u));
      const t = u - k;
      const p0 = sections[Math.max(0, k - 1)], p1 = sections[k], p2 = sections[k + 1], p3 = sections[Math.min(n - 1, k + 2)];
      out.push(p1.map((_, j) => catmull(p0[j], p1[j], p2[j], p3[j], t)));
    }
    return out;
  }

  const Core = {
    VERSION, HULLS, RIVALS, NUMBERS, PLAYER_WATERLINE, AI_WATERLINE, sampleSections,
    visualOnly: true, collisionAdded: false, physicsUntouched: true
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = Core;

  const THREE = root.THREE;
  if (!THREE || typeof ski === 'undefined' || typeof updateJetSki !== 'function') return;

  // ------------------------------------------------------------ geometry ----
  // Every part goes into one vertex-coloured mesh. A role per vertex lets a new livery or
  // rider recolour the buffer in place instead of rebuilding or adding draw calls.
  function Builder() {
    this.pos = []; this.nor = []; this.idx = []; this.roles = [];
  }
  Builder.prototype.add = function (geometry, role, matrix) {
    const g = geometry;
    if (matrix) g.applyMatrix4(matrix);
    const p = g.getAttribute('position'), n = g.getAttribute('normal');
    const base = this.pos.length / 3;
    for (let i = 0; i < p.count; i++) {
      this.pos.push(p.getX(i), p.getY(i), p.getZ(i));
      this.nor.push(n.getX(i), n.getY(i), n.getZ(i));
      this.roles.push(typeof role === 'function' ? role(p.getX(i), p.getY(i), p.getZ(i)) : role);
    }
    if (g.index) for (let i = 0; i < g.index.count; i++) this.idx.push(base + g.index.getX(i));
    else for (let i = 0; i < p.count; i++) this.idx.push(base + i);
    g.dispose();
    return this;
  };
  Builder.prototype.build = function () {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(this.pos.length), 3));
    g.setIndex(this.idx);
    g.userData.roles = this.roles;
    g.computeBoundingSphere();
    return g;
  };

  function recolor(geometry, palette) {
    const color = geometry.getAttribute('color');
    const cache = {};
    for (const key of Object.keys(palette)) cache[key] = new THREE.Color(palette[key]);
    const roles = geometry.userData.roles;
    for (let i = 0; i < roles.length; i++) {
      const c = cache[roles[i]] || cache.dark;
      color.setXYZ(i, c.r, c.g, c.b);
    }
    color.needsUpdate = true;
  }

  const M = (x, y, z, rx, ry, rz, sx, sy, sz) => new THREE.Matrix4().compose(
    new THREE.Vector3(x || 0, y || 0, z || 0),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(rx || 0, ry || 0, rz || 0)),
    new THREE.Vector3(sx == null ? 1 : sx, sy == null ? 1 : sy, sz == null ? 1 : sz)
  );

  // Strip between two profile curves, mirrored to both sides with outward normals.
  function strip(b, rings, from, to, role) {
    for (const side of [1, -1]) {
      const p = [], ix = [];
      for (const r of rings) {
        p.push(side * r[from][0], r[from][1], r.z, side * r[to][0], r[to][1], r.z);
      }
      for (let i = 0; i < rings.length - 1; i++) {
        const a = i * 2;
        if (side > 0) ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
        else ix.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
      g.setIndex(ix);
      g.computeVertexNormals();
      b.add(g, role);
    }
  }

  // Rivals are drawn small, so they use fewer segments than the player's craft and rider.
  const RIVAL_DETAIL = 0.6;
  let detail = 1;
  function sg(n) { return Math.min(n, Math.max(4, Math.round(n * detail))); }

  function limb(b, a, c, r0, r1, role, seg) {
    const from = new THREE.Vector3(...a), to = new THREE.Vector3(...c);
    const dir = to.clone().sub(from), len = dir.length();
    const g = new THREE.CylinderGeometry(r1, r0, len, sg(seg || 8), 1);
    const m = new THREE.Matrix4().compose(
      from.clone().add(to).multiplyScalar(0.5),
      new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize()),
      new THREE.Vector3(1, 1, 1)
    );
    b.add(g, role, m);
    b.add(new THREE.SphereGeometry(r1, sg(seg || 8), sg(6)), role, M(to.x, to.y, to.z));
  }

  function domeLoft(b, spec, role, sideRole) {
    // Rounded ridge used by the hood and the seat: cross-section is a flattened arch.
    const rings = [];
    const n = 11;
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1);
      const z = spec.z0 + (spec.z1 - spec.z0) * t;
      const s = spec.shape(t);
      rings.push({ z, 0: [s.half, s.base], 1: [s.half * 0.94, s.base + (s.top - s.base) * 0.55], 2: [s.half * 0.62, s.base + (s.top - s.base) * 0.92], 3: [0, s.top] });
    }
    strip(b, rings, 0, 1, sideRole || role);
    strip(b, rings, 1, 2, role);
    strip(b, rings, 2, 3, role);
    // End caps.
    for (const [r, dir] of [[rings[0], -1], [rings[n - 1], 1]]) {
      const pts = [r[0], r[1], r[2], r[3], [-r[2][0], r[2][1]], [-r[1][0], r[1][1]], [-r[0][0], r[0][1]]];
      const p = [], ix = [];
      for (const q of pts) p.push(q[0], q[1], r.z);
      for (let i = 1; i < pts.length - 1; i++) dir < 0 ? ix.push(0, i, i + 1) : ix.push(0, i + 1, i);
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
      g.setIndex(ix);
      g.computeVertexNormals();
      b.add(g, sideRole || role);
    }
  }

  function buildCraft(id) {
    const spec = HULLS[id] || HULLS['wave-dart'];
    const b = new Builder();
    const rings = sampleSections(spec.sections, sg(25)).map(s => ({
      z: s[0],
      0: [0, s[1]],
      1: [s[2] * 0.55, s[1] + (s[3] - s[1]) * 0.42],
      2: [s[2], s[3]],
      8: [s[2] + (s[4] - s[2]) * 0.30, s[3] + (s[5] - s[3]) * 0.26],
      9: [s[2] + (s[4] - s[2]) * 0.52, s[3] + (s[5] - s[3]) * 0.46],
      3: [s[4], s[5]],
      4: [s[4] * 1.035, s[5] + 0.035],
      5: [s[4] * 0.95, s[5] + 0.075],
      6: [s[6], s[7]],
      7: [0, s[7] + 0.015]
    }));
    const bowZ = spec.sections[spec.sections.length - 1][0];
    strip(b, rings, 0, 1, 'hull');
    strip(b, rings, 1, 2, 'hull');
    // Painted topsides with one accent flash between hull and rail.
    strip(b, rings, 2, 8, 'primary');
    strip(b, rings, 8, 9, 'accent');
    strip(b, rings, 9, 3, 'primary');
    strip(b, rings, 3, 4, 'trim');
    strip(b, rings, 4, 5, 'trim');
    strip(b, rings, 5, 6, 'primary');
    strip(b, rings, 6, 7, (x, y, z) => (z > 0.35 ? (Math.abs(x) < 0.02 ? 'accent' : 'primary') : z > -1.45 ? 'mat' : 'primary'));

    // Transom, jet pump and rear grab step.
    const t = rings[0];
    const tp = [t[0], t[2], t[3], t[5], t[7], [-t[5][0], t[5][1]], [-t[3][0], t[3][1]], [-t[2][0], t[2][1]]];
    const p = [], ix = [];
    for (const q of tp) p.push(q[0], q[1], t.z);
    for (let i = 1; i < tp.length - 1; i++) ix.push(0, i, i + 1);
    const tg = new THREE.BufferGeometry();
    tg.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    tg.setIndex(ix);
    tg.computeVertexNormals();
    b.add(tg, 'primary');
    b.add(new THREE.CylinderGeometry(0.13, 0.17, 0.24, sg(12)), 'dark', M(0, 0.00, t.z - 0.08, Math.PI / 2));
    b.add(new THREE.CylinderGeometry(0.095, 0.095, 0.05, sg(12)), 'glow', M(0, 0.00, t.z - 0.19, Math.PI / 2));
    b.add(new THREE.BoxGeometry(0.62, 0.05, 0.16), 'trim', M(0, t[3][1] + 0.02, t.z - 0.05));

    const hood = spec.hood, seat = spec.seat;
    const deckAt = z => {
      let r = rings[0];
      for (const q of rings) if (q.z <= z) r = q;
      return r[7][1] - 0.03;
    };
    domeLoft(b, {
      z0: hood.z0, z1: hood.z1,
      shape(u) {
        const rise = u < hood.peak ? 0.80 + 0.20 * Math.sin((u / hood.peak) * Math.PI / 2) : Math.pow(Math.cos(((u - hood.peak) / (1 - hood.peak)) * Math.PI / 2), 0.82);
        const base = deckAt(hood.z0 + (hood.z1 - hood.z0) * u);
        return { half: hood.half * (1 - 0.72 * Math.pow(u, 1.7)), base, top: base + Math.max(0.012, (hood.top - base) * rise) };
      }
    }, (x, y, z) => (Math.abs(x) < 0.02 && z > 0.2 ? 'accent' : 'primary'), (x, y, z) => (z < 0.45 ? 'dark' : 'primary'));
    domeLoft(b, {
      z0: seat.z0, z1: seat.z1,
      shape(u) {
        // Rider saddle with a raised rear bolster.
        const saddle = seat.top - 0.035 * Math.sin(Math.min(1, u * 1.25) * Math.PI);
        const back = u < 0.34 ? seat.step * (0.5 + 0.5 * Math.cos((u / 0.34) * Math.PI)) : 0;
        const base = deckAt(seat.z0 + (seat.z1 - seat.z0) * u);
        const taper = u < 0.08 ? 0.82 : 1 - 0.26 * u;
        return { half: seat.half * taper, base, top: saddle + back - (u < 0.08 ? 0.05 : 0) };
      }
    }, (x, y, z) => (z < seat.z0 + 0.18 ? 'accent' : 'seat'), 'dark');

    // Steering column, handlebar, grips and mirrors.
    limb(b, [0, hood.top - 0.10, 0.34], [0, hood.top + 0.16, 0.24], 0.085, 0.07, 'dark', 8);
    limb(b, [-0.40, hood.top + 0.15, 0.17], [0.40, hood.top + 0.15, 0.17], 0.030, 0.030, 'trim', 6);
    for (const s of [-1, 1]) {
      limb(b, [s * 0.30, hood.top + 0.15, 0.17], [s * 0.45, hood.top + 0.15, 0.14], 0.040, 0.040, 'trim', 7);
      b.add(new THREE.SphereGeometry(0.085, sg(8), sg(6)), 'dark', M(s * (hood.half + 0.12), hood.top - 0.01, 0.62, 0, 0, 0, 1, 0.7, 0.55));
      limb(b, [s * hood.half * 0.7, hood.top - 0.10, 0.60], [s * (hood.half + 0.08), hood.top - 0.02, 0.62], 0.025, 0.02, 'dark', 5);
      // Sponsons.
      b.add(new THREE.BoxGeometry(0.09, 0.09, 1.05), 'trim', M(s * (rings[8][2][0] + 0.05), 0.05, -0.75, 0, 0, s * 0.35));
    }

    if (spec.floats) {
      for (const s of [-1, 1]) {
        b.add(new THREE.CapsuleGeometry(0.15, 1.75, sg(4), sg(10)), 'accent', M(s * 0.98, 0.10, -0.45, Math.PI / 2));
        for (const z of [-1.0, 0.1]) b.add(new THREE.BoxGeometry(0.26, 0.07, 0.16), 'dark', M(s * 0.86, 0.22, z));
      }
    }
    if (spec.fin) {
      for (const s of [-1, 1]) b.add(new THREE.BoxGeometry(0.055, 0.52, 0.34), 'dark', M(s * 0.36, 0.68, -1.56, -0.32, 0, s * -0.12));
      b.add(new THREE.BoxGeometry(1.14, 0.055, 0.34), 'accent', M(0, 0.95, -1.66, -0.14));
      for (const s of [-1, 1]) b.add(new THREE.BoxGeometry(0.05, 0.20, 0.40), 'primary', M(s * 0.57, 0.97, -1.66, -0.14));
    }
    const lampY = hood.top - 0.20;
    if (spec.lights) {
      b.add(new THREE.BoxGeometry(0.70, 0.16, 0.10), 'dark', M(0, 0.93, 0.93, -0.35));
      for (const s of [-1, 1]) b.add(new THREE.CylinderGeometry(0.115, 0.115, 0.08, sg(14)), 'lamp', M(s * 0.20, 0.94, 0.98, Math.PI / 2 - 0.35));
    } else {
      for (const s of [-1, 1]) b.add(new THREE.BoxGeometry(0.20, 0.045, 0.10), 'lamp', M(s * 0.17, Math.min(lampY, 0.76), bowZ * 0.53, -0.25, s * 0.30, 0));
    }

    const body = new THREE.Mesh(b.build(), craftMaterial);
    body.name = 'HeroCraftBody';
    const glass = new THREE.CylinderGeometry(hood.half * 0.92, hood.half * 1.02, spec.shield, sg(12), 1, true, -0.95, 1.9);
    glass.applyMatrix4(M(0, hood.top + spec.shield * 0.34, 0.36, -0.42));
    const shield = new THREE.Mesh(glass, glassMaterial);
    shield.name = 'HeroCraftShield';
    const g = new THREE.Group();
    g.name = 'HeroCraft';
    g.userData.craftId = id;
    g.userData.barY = hood.top + 0.15;
    g.userData.seatY = seat.top;
    g.add(body, shield);
    for (const m of [body, shield]) { m.userData.visualOnly = true; m.receiveShadow = false; }
    return g;
  }

  // --------------------------------------------------------------- rider ----
  function helmetPatch(r, half, t0, t1, seg) {
    // SphereGeometry phi=PI/2 faces +Z.
    return new THREE.SphereGeometry(r, sg(seg || 14), sg(8), Math.PI / 2 - half, half * 2, t0, t1 - t0);
  }

  function buildRider(crest, number) {
    const g = new THREE.Group();
    g.name = 'HeroRider';
    const lower = new Builder(), upper = new Builder();
    for (const s of [-1, 1]) {
      limb(lower, [s * 0.13, 0.98, -0.42], [s * 0.36, 0.97, 0.10], 0.150, 0.120, 'suit', 10);
      limb(lower, [s * 0.36, 0.97, 0.10], [s * 0.40, 0.58, -0.12], 0.115, 0.085, 'suit', 9);
      lower.add(new THREE.SphereGeometry(0.115, sg(9), sg(7)), 'panel', M(s * 0.375, 0.975, 0.145, 0, 0, 0, 0.9, 1, 0.75));
      lower.add(new THREE.BoxGeometry(0.15, 0.13, 0.36), 'dark', M(s * 0.40, 0.53, -0.03));
      lower.add(new THREE.BoxGeometry(0.16, 0.045, 0.38), 'panel', M(s * 0.40, 0.475, -0.03));
    }
    lower.add(new THREE.SphereGeometry(0.235, sg(12), sg(8)), 'suit', M(0, 0.99, -0.42, 0, 0, 0, 1.05, 0.78, 0.95));

    // Upper body, authored around the hip pivot so it can lean with the craft.
    const lean = 0.42;
    const T = (x, y, z, rx, ry, rz, sx, sy, sz) => M(0, 0, 0, lean).multiply(M(x, y, z, rx, ry, rz, sx, sy, sz));
    const torso = new THREE.LatheGeometry([
      [0.0, 0.0], [0.20, 0.0], [0.215, 0.10], [0.235, 0.26], [0.275, 0.42], [0.255, 0.52], [0.14, 0.60], [0.0, 0.61]
    ].map(q => new THREE.Vector2(q[0], q[1])), 16);
    torso.computeVertexNormals();
    upper.add(torso, 'suit', T(0, 0, 0, 0, 0, 0, 1.0, 1, 0.74));
    const vest = new THREE.LatheGeometry([
      [0.232, 0.07], [0.248, 0.09], [0.262, 0.26], [0.300, 0.41], [0.282, 0.515], [0.225, 0.545]
    ].map(q => new THREE.Vector2(q[0], q[1])), 16);
    vest.computeVertexNormals();
    upper.add(vest, (x, y, z) => 'vest', T(0, 0, 0, 0, 0, 0, 1.0, 1, 0.80));
    // Vest straps + rounded back plate that carries the race number.
    for (const y of [0.17, 0.31]) {
      const belt = new THREE.CylinderGeometry(0.271 + (y - 0.17) * 0.12, 0.262 + (y - 0.17) * 0.12, 0.045, sg(16), 1, true);
      upper.add(belt, 'dark', T(0, y, 0, 0, 0, 0, 1.0, 1, 0.80));
    }
    upper.add(new THREE.CapsuleGeometry(0.055, 0.20, sg(3), sg(8)), 'panel', T(0, 0.33, -0.222, 0, 0, Math.PI / 2, 2.1, 1, 0.55));

    const inv = new THREE.Matrix4().makeRotationX(lean);
    const pt = (x, y, z) => new THREE.Vector3(x, y, z).applyMatrix4(inv).toArray();
    for (const s of [-1, 1]) {
      const shoulder = pt(s * 0.265, 0.485, 0.0);
      upper.add(new THREE.SphereGeometry(0.115, sg(10), sg(8)), 'vest', M(...shoulder));
      const elbow = [s * 0.44, 0.20, 0.36], hand = [s * 0.37, 0.155, 0.60];
      limb(upper, shoulder, elbow, 0.095, 0.075, 'suit', 9);
      limb(upper, elbow, hand, 0.072, 0.056, 'skin', 9);
      upper.add(new THREE.SphereGeometry(0.082, sg(9), sg(7)), 'glove', M(hand[0], hand[1], hand[2], 0, 0, 0, 1.15, 0.9, 1));
    }

    const neck = pt(0, 0.62, 0.0);
    const head = [0, neck[1] + 0.20, neck[2] + 0.075];
    limb(upper, [neck[0], neck[1] - 0.05, neck[2]], [head[0], head[1] - 0.10, head[2]], 0.09, 0.085, 'skin', 8);
    const H = (x, y, z, rx, ry, rz, sx, sy, sz) => M(head[0], head[1], head[2], 0.10).multiply(M(x, y, z, rx, ry, rz, sx, sy, sz));
    upper.add(new THREE.SphereGeometry(0.262, sg(20), sg(14)), 'helmet', H(0, 0, 0, 0, 0, 0, 1, 1.04, 1.08));
    upper.add(helmetPatch(0.268, 0.72, 1.66, 2.35), 'skin', H(0, 0, 0, 0, 0, 0, 1, 1.04, 1.08));
    upper.add(helmetPatch(0.274, 1.12, 1.20, 1.74, 16), 'trim', H(0, 0, 0, 0, 0, 0, 1, 1.04, 1.08));
    upper.add(helmetPatch(0.284, 0.92, 1.28, 1.66, 16), 'visor', H(0, 0, 0, 0, 0, 0, 1, 1.04, 1.08));
    upper.add(new THREE.CylinderGeometry(0.272, 0.272, 0.035, sg(20), 1, true), 'panel', H(0, -0.115, -0.01, 0, 0, 0, 0.93, 1, 0.99));
    if (crest === 'stripe') upper.add(new THREE.CylinderGeometry(0.270, 0.270, 0.12, sg(18), 1, true, Math.PI * 0.62, Math.PI * 0.98), 'panel', H(0, 0, 0, 0, 0, Math.PI / 2, 1.04, 1, 1.08));
    if (crest === 'fin') {
      upper.add(new THREE.BoxGeometry(0.05, 0.15, 0.40), 'panel', H(0, 0.285, -0.06, 0.12));
      upper.add(new THREE.BoxGeometry(0.052, 0.09, 0.20), 'panel', H(0, 0.33, -0.22, 0.45));
    }
    if (crest === 'pods') for (const s of [-1, 1]) {
      upper.add(new THREE.CylinderGeometry(0.095, 0.095, 0.07, sg(12)), 'panel', H(s * 0.265, 0.01, 0, 0, 0, Math.PI / 2));
      upper.add(new THREE.ConeGeometry(0.06, 0.20, 8), 'panel', H(s * 0.20, 0.27, -0.03, 0, 0, s * -0.45));
    }
    if (crest === 'scarf') {
      upper.add(new THREE.CylinderGeometry(0.175, 0.19, 0.11, sg(12)), 'vest', M(neck[0], neck[1] + 0.01, neck[2]));
      upper.add(new THREE.BoxGeometry(0.15, 0.035, 0.62), 'vest', M(0.06, neck[1] + 0.03, neck[2] - 0.44, 0.10, 0.10, 0.12));
      upper.add(new THREE.BoxGeometry(0.12, 0.030, 0.48), 'panel', M(-0.05, neck[1] + 0.00, neck[2] - 0.38, -0.06, -0.12, -0.10));
    }

    const lowerMesh = new THREE.Mesh(lower.build(), riderMaterial);
    lowerMesh.name = 'HeroRiderLower';
    const upperGroup = new THREE.Group();
    upperGroup.name = 'HeroRiderUpper';
    upperGroup.position.set(0, 0.98, -0.40);
    const upperMesh = new THREE.Mesh(upper.build(), riderMaterial);
    upperMesh.name = 'HeroRiderUpperMesh';
    const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.30, 0.22), new THREE.MeshBasicMaterial({
      map: numberTexture(number), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2
    }));
    plate.name = 'HeroRiderNumber';
    plate.applyMatrix4(new THREE.Matrix4().makeRotationX(lean).multiply(M(0, 0.33, -0.262, 0, Math.PI, 0)));
    upperGroup.add(upperMesh, plate);
    g.add(lowerMesh, upperGroup);
    g.userData.upper = upperGroup;
    g.userData.meshes = [lowerMesh, upperMesh];
    g.userData.plate = plate;
    for (const m of [lowerMesh, upperMesh, plate]) { m.userData.visualOnly = true; m.receiveShadow = false; }
    return g;
  }

  function numberTexture(text) {
    const c = document.createElement('canvas');
    c.width = 96; c.height = 72;
    const x = c.getContext('2d');
    x.font = '900 64px Inter,Arial,sans-serif';
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.fillStyle = '#10202c';
    x.fillText(String(text || ''), 48, 40);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }

  const craftMaterial = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.30, metalness: 0.06, side: THREE.DoubleSide });
  const riderMaterial = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0.02, side: THREE.DoubleSide });
  const glassMaterial = new THREE.MeshStandardMaterial({
    color: 0x7fd4f2, roughness: 0.12, metalness: 0.15, transparent: true, opacity: 0.52, side: THREE.DoubleSide, depthWrite: false
  });

  function craftPalette(primary, accent) {
    return {
      primary, accent, hull: 0xf2f6f5, trim: 0x1b2833, dark: 0x22303c, seat: 0x2a3743,
      mat: 0x33444f, lamp: 0xfff6cf, glow: 0x66e6ff
    };
  }
  function riderPalette(r) {
    return {
      suit: r.suit, vest: r.vest, panel: r.vestPanel, helmet: r.helmet, skin: r.skin,
      dark: 0x1c2833, trim: 0x1c2833, visor: 0x3a6f94, glove: 0x263541
    };
  }

  // ------------------------------------------------------------- install ----
  const state = { version: VERSION, playerCraft: null, playerRider: null, playerLivery: null, rivals: 0, builds: 0 };
  const craftCache = new Map();
  const player = { craftGroup: ski.getObjectByName('V01116PlayerCraftT11'), craft: null, rider: null, riderKey: '' };

  const LEGACY = /^(T11|V01116KenneyPWCShellT16|RCSCraftParts)/;
  function hideLegacyCraft(group) {
    if (!group) return;
    for (const child of group.children) if (LEGACY.test(child.name)) child.visible = false;
  }

  const riderHolder = new THREE.Group();
  riderHolder.name = 'HeroPlayerRider';
  riderHolder.position.y = PLAYER_WATERLINE;
  ski.add(riderHolder);
  const legacyRider = ski.getObjectByName('V01116PlayerRiderT7');
  const crown = ski.getObjectByName('V01110PacificCrownBadge');
  if (crown) crown.position.set(0, 0.42, -1.62);

  function fitRider(rider, craft) {
    // Same rig on every hull: sit on its saddle and reach its bar.
    rider.position.y = (craft.userData.seatY || 0.82) - 0.82;
  }

  function syncPlayer() {
    const roster = root.JETSKI_ROSTER;
    const cosmetics = root.JETSKI_COSMETICS;
    const riderSpec = roster && roster.rider;
    const craftId = roster && roster.craft && HULLS[roster.craft.id] ? roster.craft.id : 'wave-dart';
    const livery = cosmetics && cosmetics.livery;
    const liveryId = livery ? livery.id : 'default';
    if (craftId !== state.playerCraft && player.craftGroup) {
      hideLegacyCraft(player.craftGroup);
      if (player.craft) player.craftGroup.remove(player.craft);
      let craft = craftCache.get(craftId);
      if (!craft) { craft = buildCraft(craftId); craft.position.y = PLAYER_WATERLINE; craftCache.set(craftId, craft); state.builds += 1; }
      player.craft = craft;
      player.craftGroup.add(craft);
      state.playerCraft = craftId;
      state.playerLivery = null;
      if (player.rider) fitRider(player.rider, craft);
    }
    if (player.craft && liveryId !== state.playerLivery) {
      recolor(player.craft.getObjectByName('HeroCraftBody').geometry, craftPalette(livery ? livery.primary : 0xff8a2b, livery ? livery.accent : 0xfff1bd));
      state.playerLivery = liveryId;
    }
    if (riderSpec && riderSpec.id !== state.playerRider) {
      if (legacyRider) for (const child of legacyRider.children) if (child.isMesh || child.name === 'RCSRiderCrest') child.visible = false;
      if (player.rider) {
        riderHolder.remove(player.rider);
        for (const m of player.rider.userData.meshes) m.geometry.dispose();
        player.rider.userData.plate.geometry.dispose();
        player.rider.userData.plate.material.map.dispose();
        player.rider.userData.plate.material.dispose();
      }
      const rider = buildRider(riderSpec.crest, NUMBERS[riderSpec.id] || '1');
      for (const m of rider.userData.meshes) recolor(m.geometry, riderPalette(riderSpec));
      riderHolder.add(rider);
      player.rider = rider;
      if (player.craft) fitRider(rider, player.craft);
      state.playerRider = riderSpec.id;
      state.builds += 1;
    }
  }

  function installRivals() {
    const ai = root.JETSKI_RACE_AI;
    let n = 0;
    if (ai && Array.isArray(ai.racers)) for (const entry of ai.racers) {
      if (!entry || !entry.visual || !entry.config) continue;
      const visual = entry.visual;
      if (!visual.userData.hero) {
        const cfg = entry.config;
        const look = RIVALS[cfg.id] || RIVALS.coral;
        detail = RIVAL_DETAIL;
        const craft = buildCraft(look.craft);
        recolor(craft.getObjectByName('HeroCraftBody').geometry, craftPalette(cfg.color, cfg.trim));
        const rider = buildRider(look.crest, look.number);
        detail = 1;
        const suit = new THREE.Color(cfg.helmet).lerp(new THREE.Color(0x1d2b38), 0.35).getHex();
        for (const m of rider.userData.meshes) recolor(m.geometry, riderPalette({
          suit, vest: cfg.color, vestPanel: 0xffffff, helmet: cfg.helmet, skin: 0xf2c39c
        }));
        fitRider(rider, craft);
        const hero = new THREE.Group();
        hero.name = 'HeroRival';
        hero.position.y = AI_WATERLINE;
        hero.scale.setScalar(0.97);
        hero.add(craft, rider);
        visual.add(hero);
        visual.userData.hero = { rider, lean: 0, yaw: visual.rotation.y };
        state.builds += 1;
      }
      hideLegacyCraft(visual.getObjectByName(`V01116AICraftT11-${entry.config.id}`));
      if (visual.userData.rider) for (const child of visual.userData.rider.children) child.visible = false;
      n += 1;
    }
    state.rivals = n;
  }

  // ----------------------------------------------------------- animation ----
  function approach(a, b, rate, dt) { return a + (b - a) * (1 - Math.exp(-rate * dt)); }
  const pose = { lean: 0, tuck: 0 };
  function animate(dt, t) {
    const upper = player.rider && player.rider.userData.upper;
    if (upper) {
      const ratio = Math.max(0, Math.min(1, speed / physics.maxSpeed));
      const boost = root.JETSKI_BOOST && root.JETSKI_BOOST.state && root.JETSKI_BOOST.state.active;
      pose.lean = approach(pose.lean, steeringValue * (0.10 + 0.16 * ratio), 7, dt);
      pose.tuck = approach(pose.tuck, 0.02 + ratio * 0.10 + (boost ? 0.12 : 0) - (input.brake ? 0.12 : 0), 5, dt);
      upper.rotation.z = -pose.lean;
      upper.rotation.x = pose.tuck + Math.sin(t * 7.5) * 0.010 * ratio;
      upper.position.x = pose.lean * 0.18;
    }
    const ai = root.JETSKI_RACE_AI;
    if (ai && Array.isArray(ai.racers)) for (const entry of ai.racers) {
      const hero = entry && entry.visual && entry.visual.userData.hero;
      if (!hero) continue;
      let turn = entry.visual.rotation.y - hero.yaw;
      if (turn > Math.PI) turn -= Math.PI * 2; else if (turn < -Math.PI) turn += Math.PI * 2;
      hero.yaw = entry.visual.rotation.y;
      const target = dt > 0 ? Math.max(-0.24, Math.min(0.24, (turn / dt) * 0.22)) : 0;
      hero.lean = approach(hero.lean, target, 5, dt);
      hero.rider.userData.upper.rotation.z = -hero.lean;
      hero.rider.userData.upper.rotation.x = 0.06;
      hero.rider.userData.upper.position.x = hero.lean * 0.18;
    }
  }

  const previousUpdateJetSki = updateJetSki;
  updateJetSki = function heroModelsUpdate(dt, t) {
    previousUpdateJetSki(dt, t);
    syncPlayer();
    installRivals();
    animate(dt, t);
  };

  syncPlayer();
  installRivals();
  root.JETSKI_HERO_MODELS = Object.assign({ state, player, buildCraft, buildRider, recolor, sync: syncPlayer }, Core);
})(typeof window !== 'undefined' ? window : globalThis);

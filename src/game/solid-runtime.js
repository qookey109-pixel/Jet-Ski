// Solid scenery: the craft can no longer ride through what is drawn on the water. Mountains,
// rocks, islands, quays, boats, ice and arch feet stop it; buoys and course markers give way
// with a small loss of speed. It reads the visible meshes, so whatever is on screen counts,
// in races and in Free Ride. Coast land and the lake shore already have their own collision.
(function (root) {
  'use strict';

  const Core = root.JETSKI_SOLID_CORE;
  const THREE = root.THREE;
  if (!Core || !THREE || typeof scene === 'undefined' || typeof ski === 'undefined' || typeof updateJetSki !== 'function') return;

  const HULL = Core.HULL;
  const NOSE = Math.max(...HULL.probes.map(Math.abs));

  // Where the water stands on a thing, in metres of world height above its origin: things that
  // ride the waves carry it with them, land stands at the mean sea level.
  const ride = offset => () => offset;
  const fixed = world => -world.elements[13];
  const GROUPS = [
    { name: 'V01116ThemedTrackScenery', water: (world, mesh) => mesh.userData.floatSink != null ? mesh.userData.floatSink : -world.elements[13], only: mesh => mesh.userData.solid },
    { name: 'V01116TropicalIslands', water: fixed },
    { name: 'V01116TropicalPolish', water: fixed, only: mesh => /Rocks|DistantIslands/.test(mesh.name) },
    { name: 'V01116TropicalArcadeGates', water: ride(0) },
    { name: 'V01116TropicalArcade', water: ride(-0.28), only: mesh => /Buoys/.test(mesh.name), soft: true },
    { name: 'V01116VendoredVenueT15', water: ride(-0.29), soft: true },
    { name: 'V01116RaceVenueT10', water: ride(0), only: mesh => !mesh.isInstancedMesh, soft: true },
    { name: 'V01116LandmarkLayerT14', water: ride(0), soft: true }
  ];

  const shapes = new Map();   // footprints, built the first time the craft comes near
  const radii = new WeakMap();
  const near = [];
  const world = new THREE.Matrix4();
  const state = { obstacles: 0, shapes: 0, hits: 0, softHits: 0, touching: false, lastImpact: 0 };

  function radiusOf(geometry) {
    let r = radii.get(geometry);
    if (r === undefined) {
      const p = geometry.attributes.position.array;
      r = 0;
      for (let i = 0; i < p.length; i += 3) r = Math.max(r, Math.hypot(p[i], p[i + 2]));
      radii.set(geometry, r);
    }
    return r;
  }

  function shapeFor(geometry, scale, water) {
    const s = Math.round(scale * 20) / 20 || 0.05, w = Math.round(water * 4) / 4;
    const key = `${geometry.id}|${s}|${w}`;
    let shape = shapes.get(key);
    if (shape === undefined) {
      shape = Core.footprint(geometry.attributes.position.array, geometry.index && geometry.index.array, {
        lo: (w + HULL.low) / s, hi: (w + HULL.high) / s, pad: HULL.radius / s,
        cell: Math.max(0.4 / s, radiusOf(geometry) / 220)
      });
      shapes.set(key, shape);
      state.shapes = shapes.size;
    }
    return shape;
  }

  // Remember the horizontal part of a placed mesh if the craft could reach it this frame.
  function consider(group, mesh, matrix, x, z, range) {
    const e = matrix.elements;
    const a = e[0], b = e[8], c = e[2], d = e[10], det = a * d - b * c;
    const scale = Math.sqrt(Math.abs(det));
    if (!(scale > 1e-4)) return;
    const reach = radiusOf(mesh.geometry) * Math.max(Math.hypot(a, c), Math.hypot(b, d)) + range;
    if (Math.abs(e[12] - x) > reach || Math.abs(e[14] - z) > reach) return;
    const shape = shapeFor(mesh.geometry, scale, group.water(matrix, mesh));
    if (!shape) return;
    near.push({ x: e[12], z: e[14], ia: d / det, ib: -b / det, ic: -c / det, id: a / det, shape, soft: Boolean(group.soft), name: mesh.name });
  }

  function walk(group, object, x, z, range) {
    if (!object.visible) return;
    if (object.isMesh && object.geometry && object.geometry.attributes.position && (!group.only || group.only(object))) {
      object.updateWorldMatrix(true, false);
      if (object.isInstancedMesh) {
        for (let i = 0; i < object.count; i++) {
          world.fromArray(object.instanceMatrix.array, i * 16).premultiply(object.matrixWorld);
          consider(group, object, world, x, z, range);
        }
      } else consider(group, object, object.matrixWorld, x, z, range);
    }
    // The gates have their own entry; do not take them twice through their parent.
    for (const child of object.children) if (child.name !== 'V01116TropicalArcadeGates') walk(group, child, x, z, range);
  }

  function gather(x, z, range) {
    near.length = 0;
    for (const group of GROUPS) {
      if (!group.object) group.object = scene.getObjectByName(group.name);
      let shown = Boolean(group.object);
      for (let o = group.object && group.object.parent; o && shown; o = o.parent) shown = o.visible;
      if (shown) walk(group, group.object, x, z, range);
    }
    state.obstacles = near.length;
  }

  function hit(x, z, yaw) {
    const fx = Math.sin(yaw), fz = Math.cos(yaw);
    let soft = null;
    for (const item of near) {
      for (const along of HULL.probes) {
        const dx = x + fx * along - item.x, dz = z + fz * along - item.z;
        if (!Core.contains(item.shape, item.ia * dx + item.ib * dz, item.ic * dx + item.id * dz)) continue;
        if (!item.soft) return item;
        soft = item;
        break;
      }
    }
    return soft;
  }

  function offset() {
    const ocean = root.V093_IRREGULAR_INFINITE_OCEAN;
    return (ocean && ocean.worldOffset) || { x: 0, y: 0 };
  }

  let clear = Infinity; // seconds of riding since the craft last touched something

  function settle(dt, from) {
    // The ocean may have moved the origin in this frame: bring the course and scenery along.
    const sync = root.JETSKI_RACE_ORIGIN_SYNC;
    if (sync && typeof sync.syncFromOceanOffset === 'function') sync.syncFromOceanOffset();
    const o = offset();
    const start = { x: from.x - o.x, z: from.z - o.y };
    const end = { x: ski.position.x, z: ski.position.z };
    gather(end.x, end.z, NOSE + HULL.radius + 8);
    state.touching = false;
    if (!near.length) return;
    const result = Core.resolve(hit, start, end, yaw);
    if (!result.contact) return;

    const fresh = clear > 0.25;
    clear = 0;
    ski.position.x = result.x;
    ski.position.z = result.z;
    const steer = (input.left ? 1 : 0) - (input.right ? 1 : 0);
    const next = Core.respond({ speed, lateral: lateralSlip, yaw }, result.contact, fresh, steer, dt);
    speed = next.speed;
    lateralSlip = next.lateral;
    yaw = next.yaw;
    ski.rotation.y = yaw;
    // The planar layer keeps its own momentum; without this the craft would keep pushing in.
    const planar = root.V0992_PLANAR_3DOF && root.V0992_PLANAR_3DOF.state;
    if (planar) { planar.u = speed; planar.v = lateralSlip; if (!result.contact.soft && fresh) planar.r = 0; }
    if (typeof speedEl !== 'undefined' && speedEl) speedEl.textContent = Math.round(speed * 3.6);

    state.touching = true;
    state.lastImpact = next.impact;
    if (fresh) {
      if (result.contact.soft) state.softHits += 1; else state.hits += 1;
      root.dispatchEvent(new CustomEvent('jetski:scenery-hit', { detail: { soft: result.contact.soft, impact: next.impact } }));
    }
  }

  const previousUpdateJetSki = updateJetSki;
  updateJetSki = function v01116SolidScenery(dt, t) {
    clear += dt;
    const o = offset();
    const from = { x: ski.position.x + o.x, z: ski.position.z + o.y };
    previousUpdateJetSki(dt, t);
    const manager = root.JETSKI_RACE_MANAGER;
    const phase = manager && manager.state && manager.state.phase;
    if (phase === 'racing' || phase === 'free-ride') settle(dt, from);
  };

  root.JETSKI_SOLID = { version: Core.VERSION, state, gather, hit, get near() { return near.slice(); } };
})(typeof window !== 'undefined' ? window : globalThis);

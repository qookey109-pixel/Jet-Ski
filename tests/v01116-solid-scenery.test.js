'use strict';
// Solid scenery: the footprint of every model, the sweep that stops the craft, and that no
// solid thing stands in the way of any route.
const assert = require('assert');
const Solid = require('../src/game/solid-core.js');
const Models = require('../src/rendering/scenery-models.js');
const Themed = require('../src/rendering/themed-track-core.js');
const Arcade = require('../src/rendering/tropical-arcade-core.js');
const Progression = require('../src/game/progression-core.js');
const Race = require('../src/game/race-course.js');

const HULL = Solid.HULL;
const shapeOf = (positions, index, scale, water) => Solid.footprint(positions, index, {
  lo: (water + HULL.low) / scale, hi: (water + HULL.high) / scale, pad: HULL.radius / scale, cell: 0.5 / scale
});
const model = (name, options) => Models.build(name, options);

// --- footprints -------------------------------------------------------------
const volcano = model('volcano');
const cone = shapeOf(volcano.position, volcano.index, 1, 0);
assert(Solid.contains(cone, 0, 0), 'the middle of the volcano is solid');
for (let i = 0; i < 32; i++) {
  const a = i / 32 * Math.PI * 2;
  assert(Solid.contains(cone, Math.sin(a) * 40, Math.cos(a) * 40), 'volcano slope is solid');
  assert(!Solid.contains(cone, Math.sin(a) * 66, Math.cos(a) * 66), 'water round the volcano is free');
}
// Arches stop the craft at their feet and let it through the middle.
for (const [name, half, foot] of [['rock-bridge', 15, 25], ['surf-arch', 17, 21.5], ['harbour-gate', 17, 21.5], ['grand-arch', 17, null]]) {
  if (!Models.MODELS.includes(name)) continue;
  const built = model(name);
  const shape = shapeOf(built.position, built.index, 1, 0);
  assert(shape, name + ' reaches the water');
  for (let x = -half; x <= half; x++) for (let z = -20; z <= 20; z += 2) assert(!Solid.contains(shape, x, z), `${name}: lane open at ${x},${z}`);
  if (foot) for (const s of [-1, 1]) assert(Solid.contains(shape, s * foot, 0), name + ': foot is solid');
}
for (const name of Models.MODELS) {
  const built = model(name);
  assert(shapeOf(built.position, built.index, 1, 0), name + ' has something at the waterline');
}
assert.strictEqual(shapeOf(volcano.position, volcano.index, 1, 200), null, 'nothing to hit above the summit');

// --- stopping and sliding ---------------------------------------------------
const box = shape => (x, z) => Solid.contains(shape, x, z) ? { soft: false } : null;
const rock = box(cone);
// Straight at the volcano at top speed with a slow frame: 36 m/s * 1/20 s.
let at = { x: 0, z: 90 };
for (let i = 0; i < 120; i++) {
  const result = Solid.resolve(rock, at, { x: at.x, z: at.z - 1.8 }, Math.PI);
  at = { x: result.x, z: result.z };
  assert(Math.hypot(at.x, at.z) > 45, 'never inside the volcano, z=' + at.z.toFixed(1));
}
// A thin post is not skipped over, even by a long step (but not a teleport).
const post = (x, z) => Math.hypot(x, z) < 0.6 ? { soft: false } : null;
const stopped = Solid.resolve(post, { x: 0, z: 3 }, { x: 0, z: -2.5 }, Math.PI);
assert(stopped.contact && stopped.z > 0.5, 'stops before a thin post');
const put = Solid.resolve(post, { x: 0, z: 90 }, { x: 0, z: -40 }, Math.PI);
assert(!put.contact && put.z === -40, 'a craft put somewhere else is not dragged back');
// Put inside a mountain, it comes out again.
const freed = Solid.resolve(rock, { x: 5, z: 5 }, { x: 5, z: 5 }, 0);
assert(freed.contact && !rock(freed.x, freed.z), 'pushed out of the volcano');
// A glancing run slides along instead of stopping.
const wall = (x) => x > 10 ? { soft: false } : null;
const slid = Solid.resolve(wall, { x: 9.9, z: 0 }, { x: 10.5, z: 1.5 }, 0.4);
assert(slid.contact && slid.x <= 10 && slid.z > 1, 'slides along a wall');

const north = { x: 0, z: -1, soft: false }; // obstacle to the south, we head into it
const head = Solid.respond({ speed: 30, lateral: 0, yaw: 0 }, north, true, 0, 1 / 60);
assert(head.speed < 6, 'head-on knock takes nearly all speed');
const glance = Solid.respond({ speed: 30, lateral: 0, yaw: 1.3 }, north, true, 0, 1 / 60);
assert(glance.speed > 27, 'a scrape takes little');
const held = Solid.respond({ speed: 8, lateral: 0, yaw: 0 }, north, false, 1, 1 / 60);
assert(held.speed > 0.7 && held.yaw > 0, 'pushing against it, the rider can still steer away');
const buoy = Solid.respond({ speed: 30, lateral: 1, yaw: 0 }, { x: 0, z: -1, soft: true }, true, 0, 1 / 60);
assert(buoy.speed > 24 && buoy.yaw === 0, 'a buoy gives way');

// --- nothing solid in the way of a route ------------------------------------
// A 7 m half corridor round the route is what the rider and the rivals use.
const CORRIDOR = 7;
let checked = 0;
for (const event of Progression.EVENTS) {
  const course = Progression.buildCourse(event);
  const line = [];
  for (let i = 0; i < Race.segmentCount(course); i++) {
    const { a, b } = Race.segmentAt(course, i);
    const dx = b.x - a.x, dz = b.z - a.z, length = Math.hypot(dx, dz) || 1;
    for (let d = 0; d < length; d += 2) for (let side = -CORRIDOR; side <= CORRIDOR; side += 1) {
      line.push([a.x + dx * d / length + dz / length * side, a.z + dz * d / length - dx / length * side]);
    }
  }
  for (const mobile of [false, true]) for (const budgetScale of [1, 0.8, 0.6]) {
    for (const entry of Themed.derivePlacements(event, course, { mobile, budgetScale })) {
      entry.placements.forEach((p, i) => {
        if (Number.isFinite(p.baseY)) return; // on land behind a coast, which already stops the craft
        const part = entry.prop.parts.find(q => q.kind === 'solid' && q.variant === i % entry.prop.variants);
        const built = model(part.model, { variant: part.variant, quality: (mobile ? 0.7 : 1) * (entry.prop.lod || 1) });
        const water = entry.prop.float ? entry.prop.sink || 0 : entry.prop.sink || 0;
        const shape = shapeOf(built.position, built.index, p.scale, water);
        if (!shape) return;
        const cos = Math.cos(p.yaw), sin = Math.sin(p.yaw);
        for (const [x, z] of line) {
          const dx = x - p.x, dz = z - p.z;
          if (Math.hypot(dx, dz) > shape.reach * p.scale) continue;
          assert(!Solid.contains(shape, (cos * dx - sin * dz) / p.scale, (sin * dx + cos * dz) / p.scale),
            `${event.id}: ${entry.prop.id} #${i} (${mobile ? 'phone' : 'desktop'}, ${budgetScale}) stands in the lane at ${x.toFixed(0)},${z.toFixed(0)}`);
        }
        checked++;
      });
    }
  }
  // The feet of the gate arches leave the same corridor open.
  const half = Race.gateHalfWidth(course);
  const arch = Arcade.archGeometry(half);
  const shape = shapeOf(arch.positions, arch.groups[0].concat(arch.groups[1]), 1, 0);
  for (let x = -CORRIDOR; x <= CORRIDOR; x++) assert(!Solid.contains(shape, x, 0), `${event.id}: arch opening`);
  assert(Solid.contains(shape, half, 0) && Solid.contains(shape, -half, 0), `${event.id}: arch feet are solid`);
}
assert(checked > 500, 'placements were checked: ' + checked);

console.log(`solid scenery: ok (${checked} placements clear of the lane)`);

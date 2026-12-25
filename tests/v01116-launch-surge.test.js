'use strict';

// Launch surge: a real push off the line, the same at every frame rate, gone at cruising speed.
const assert = require('assert');
const Planar = require('../src/v0992-planar-3dof-runtime.js');
const Roster = require('../src/game/roster-core.js');
global.window = {};
require('../src/config.js');
const base = window.GAME_CONFIG.physics;
delete global.window;

const lerp = (a, b, t) => a + (b - a) * t;

// Straight line, flat water: the engine and drag lines of main.js, then the planar step.
function drive(p, fps, seconds, options) {
  const o = Object.assign({ from: 0, gas: true, brake: false, surge: true }, options);
  const dt = 1 / fps;
  const out = { to60: null, speeds: [] };
  let state = { u: o.from, v: 0, r: 0 }, throttle = o.from ? 1 : 0;
  for (let i = 1; i <= Math.round(seconds * fps); i++) {
    throttle = lerp(throttle, o.gas ? 1 : 0, 1 - Math.exp(-p.throttleResponse * dt));
    const ratio = state.u / p.maxSpeed;
    const engine = lerp(p.launchAcceleration, p.highSpeedAcceleration, Math.pow(ratio, 1.35)) * throttle;
    const drag = p.passiveLinearDrag + p.passiveQuadraticDrag * state.u * state.u;
    const brake = o.brake ? p.brakeDeceleration * (0.72 + ratio * 0.28) : 0;
    const pushing = o.surge && o.gas && !o.brake;
    state = Planar.stepPlanarState(state, {
      commandSurge: state.u + (engine - drag - brake) * dt,
      maxSpeed: p.maxSpeed,
      slipMax: p.slipMax,
      brakeHeld: o.brake,
      launchReady: pushing,
      launch: pushing ? Planar.launchShare(state.u, p.launchSurgeFadeStart, p.launchSurgeFadeEnd) : 0,
      launchSurge: p.launchSurge * throttle
    }, dt);
    assert(Number.isFinite(state.u) && state.u >= 0 && state.u <= p.maxSpeed);
    if (out.to60 === null && state.u >= 60 / 3.6) out.to60 = i * dt;
    if (i % fps === 0) out.speeds.push(state.u);
  }
  return out;
}

// The share is full off the line, fades smoothly and is exactly zero at cruising speed.
const share = v => Planar.launchShare(v, base.launchSurgeFadeStart, base.launchSurgeFadeEnd);
assert.strictEqual(share(0), 1);
assert.strictEqual(share(base.launchSurgeFadeStart), 1);
assert.strictEqual(share(base.launchSurgeFadeEnd), 0);
assert.strictEqual(share(base.maxSpeed), 0);
for (let v = 0; v < base.maxSpeed; v += 0.25) assert(share(v + 0.25) <= share(v));

// Every craft surges, and they keep their order.
const to60 = {};
for (const craft of Roster.CRAFTS) {
  const p = Roster.craftPhysics(base, craft.id);
  const now = drive(p, 60, 15), before = drive(p, 60, 15, { surge: false });
  to60[craft.id] = now.to60;
  assert(now.to60 < 2.8, `${craft.id}: 0-60 km/h took ${now.to60.toFixed(2)} s`);
  assert(before.to60 === null || before.to60 > now.to60 * 4, `${craft.id}: no clear gain`);
  // A slow phone and a fast display launch alike.
  for (const fps of [30, 40, 90, 120]) {
    const other = drive(p, fps, 6);
    assert(Math.abs(other.to60 - now.to60) < 0.12, `${craft.id} at ${fps} fps: ${other.to60} against ${now.to60}`);
  }
}
assert(to60['reef-cruiser'] < to60['lagoon-hopper'] && to60['lagoon-hopper'] < to60['wave-dart'] && to60['wave-dart'] < to60['storm-fin'], JSON.stringify(to60));

// At cruising speed, on the brake and with the throttle released nothing changes.
const same = (a, b, label) => a.speeds.forEach((v, i) => assert(Math.abs(v - b.speeds[i]) < 1e-9, label));
for (const fps of [30, 60]) {
  same(drive(base, fps, 8, { from: 26 }), drive(base, fps, 8, { from: 26, surge: false }), 'cruise');
  same(drive(base, fps, 4, { from: 30, gas: false }), drive(base, fps, 4, { from: 30, gas: false, surge: false }), 'coast');
  same(drive(base, fps, 4, { from: 30, brake: true }), drive(base, fps, 4, { from: 30, brake: true, surge: false }), 'brake');
}
// A 120 Hz display used to have half the engine at every speed; now it matches 60 fps.
const at60 = drive(base, 60, 8, { from: 26 }).speeds.pop(), at120 = drive(base, 120, 8, { from: 26 }).speeds.pop();
assert(Math.abs(at60 - at120) < 0.05, `${at60} against ${at120}`);

console.log('Launch surge: four crafts, five frame rates, cruise and brake unchanged PASS');

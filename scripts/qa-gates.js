'use strict';
// Browser QA helpers: ride the craft through, or past, the next gate of the running race.
// The race rule tests the path between two frames, so the craft is put in front of the arch,
// left there for a few frames, and then put behind it.

const frames = page => page.evaluate(() => new Promise(resolve =>
  requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(resolve)))));

// forward: metres past the arch, side: metres from its middle.
function place(page, forward, side) {
  return page.evaluate(pose => {
    const m = window.JETSKI_RACE_MANAGER, Race = window.JETSKI_RACE_COURSE;
    if (!m || m.state.phase !== 'racing') return { ok: false, reason: 'not-racing', phase: m && m.state.phase };
    const gate = m.state.nextCheckpointIndex, cp = m.course.checkpoints[gate];
    const heading = Race.gateYaw(m.course, gate);
    window.__qaGate = {
      x: cp.x + Math.sin(heading) * pose.forward + Math.cos(heading) * pose.side,
      z: cp.z + Math.cos(heading) * pose.forward - Math.sin(heading) * pose.side,
      yaw: heading
    };
    eval('ski.position.x = __qaGate.x; ski.position.z = __qaGate.z; yaw = __qaGate.yaw; speed = 0; lateralSlip = 0;');
    return { ok: true, gate, lap: m.state.lap, checkpointsPassed: m.state.checkpointsPassed };
  }, { forward, side });
}

function snapshot(page) {
  return page.evaluate(() => {
    const m = window.JETSKI_RACE_MANAGER, s = m.state, cp = m.course.checkpoints[s.nextCheckpointIndex];
    const craft = eval('({ x: ski.position.x, z: ski.position.z })');
    return { phase: s.phase, gate: s.nextCheckpointIndex, lap: s.lap, checkpointsPassed: s.checkpointsPassed,
      gateMissed: s.gateMissed, craft, distance: cp && Math.hypot(cp.x - craft.x, cp.z - craft.z) };
  });
}

async function crossCurrentGate(page) {
  // Twice: the main loop holds the craft within 310 m of the local origin, and a long route
  // needs the origin to follow before the craft can stand at a far gate.
  for (let i = 0; i < 2; i++) {
    const put = await place(page, -10, 0);
    if (!put.ok) return put;
    await frames(page);
  }
  const before = await place(page, 6, 0);
  if (!before.ok) return before;
  try {
    await page.waitForFunction(previous => {
      const s = window.JETSKI_RACE_MANAGER.state;
      return s.phase === 'finished' || s.checkpointsPassed > previous.checkpointsPassed;
    }, before, { timeout: 10000 });
  } catch (_) {
    return { ok: false, reason: 'gate-cross-timeout', before, now: await snapshot(page) };
  }
  return Object.assign({ ok: true }, await snapshot(page));
}

// Rides past beside the arch, where the old rule still counted, then takes the offered way back.
async function missAndReturn(page) {
  for (let i = 0; i < 2; i++) {
    const put = await place(page, -10, 15);
    if (!put.ok) return put;
    await frames(page);
  }
  const before = await place(page, 6, 15);
  await page.waitForSelector('.jr-gate-guide.show button', { state: 'visible', timeout: 10000 });
  // Turn round to face the arch, as a rider looking for it would. One who keeps riding away is
  // taken back after 6 s, and a slow software renderer needs longer than that to press a button.
  await page.evaluate(() => {
    eval('yaw += Math.PI; speed = 0;');
    const planar = window.V0992_PLANAR_3DOF && window.V0992_PLANAR_3DOF.state;
    if (planar) Object.assign(planar, { u: 0, v: 0, r: 0 });
  });
  const missed = await snapshot(page);
  const notice = await page.locator('.jr-gate-guide').innerText();
  await page.locator('.jr-gate-guide button').click();
  await frames(page);
  const back = await snapshot(page);
  const ok = missed.gateMissed && missed.gate === before.gate && missed.checkpointsPassed === before.checkpointsPassed &&
    !back.gateMissed && back.gate === before.gate && back.distance > 20 && back.distance < 50;
  return { ok, notice, before, missed, back };
}

module.exports = { crossCurrentGate, missAndReturn };

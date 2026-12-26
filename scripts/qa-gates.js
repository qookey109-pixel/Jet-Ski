'use strict';
// Browser QA helpers: ride the craft through, or past, the next gate of the running race.
// The race rule tests the path between two frames, so the craft is put in front of the arch,
// left there for a few frames, and then put behind it.

const frames = page => page.evaluate(() => new Promise(resolve =>
  requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(resolve)))));

// forward: metres past the arch, side: metres from its middle, turned: facing back toward it.
function place(page, forward, side, turned) {
  return page.evaluate(pose => {
    const m = window.JETSKI_RACE_MANAGER, Race = window.JETSKI_RACE_COURSE;
    if (!m || m.state.phase !== 'racing') return { ok: false, reason: 'not-racing', phase: m && m.state.phase };
    const gate = m.state.nextCheckpointIndex, cp = m.course.checkpoints[gate];
    const heading = Race.gateYaw(m.course, gate);
    window.__qaGate = {
      x: cp.x + Math.sin(heading) * pose.forward + Math.cos(heading) * pose.side,
      z: cp.z + Math.cos(heading) * pose.forward - Math.sin(heading) * pose.side,
      yaw: heading + (pose.turned ? Math.PI : 0)
    };
    eval('ski.position.x = __qaGate.x; ski.position.z = __qaGate.z; yaw = __qaGate.yaw; speed = 0; lateralSlip = 0;');
    return { ok: true, gate, lap: m.state.lap, checkpointsPassed: m.state.checkpointsPassed };
  }, { forward, side, turned: Boolean(turned) });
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

async function ridePast(page, turned) {
  for (let i = 0; i < 2; i++) {
    const put = await place(page, -10, 15);
    if (!put.ok) return put;
    await frames(page);
  }
  return place(page, 6, 15, turned);
}

// Rides past beside the arch, where the old rule still counted, then takes the offered way back.
// The craft faces the arch again, so the game leaves it alone however slow the browser is.
async function missAndReturn(page) {
  const before = await ridePast(page, true);
  if (!before.ok) return before;
  await page.waitForSelector('.jr-gate-guide.show button', { state: 'visible', timeout: 10000 });
  const missed = await snapshot(page);
  const notice = await page.locator('.jr-gate-guide').innerText();
  await page.locator('.jr-gate-guide button').click();
  await frames(page);
  const back = await snapshot(page);
  const ok = missed.gateMissed && missed.gate === before.gate && missed.checkpointsPassed === before.checkpointsPassed &&
    !back.gateMissed && back.gate === before.gate && back.distance > 20 && back.distance < 50;
  if (!ok) return { ok, notice, before, missed, back };

  // And a rider who faces away from a missed arch is taken back without pressing anything.
  const returns = await page.evaluate(() => window.JETSKI_GATE_GUIDE.state.returned);
  await ridePast(page, false);
  await page.waitForFunction(count => window.JETSKI_GATE_GUIDE.state.returned > count, returns, { timeout: 30000 });
  await frames(page);
  const taken = await snapshot(page);
  return { ok: !taken.gateMissed && taken.gate === before.gate && taken.distance > 20 && taken.distance < 50,
    notice, before, missed, back, taken };
}

module.exports = { crossCurrentGate, missAndReturn };

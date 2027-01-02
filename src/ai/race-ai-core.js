// V0.11.1 AI racer pure core. Reduced-order opponent logic; no player physics writes.
// Racecraft (T18): rivals corner, avoid, draft, pass and defend. They read the player's
// position and progress, but nothing here ever writes to the player.
(function (root) {
  'use strict';

  const Race = root.JETSKI_RACE_COURSE ||
    (typeof require === 'function' ? require('../game/race-course.js') : null);

  const VERSION = 'V0.11.1';

  // Deterministic driving personalities. The first three gains shape raw pace; the rest
  // shape racecraft: cut = how deep it dives inside a gate, guard = how hard it covers a
  // chaser, ease* = how it backs off once well ahead of the player.
  const STYLES = Object.freeze({
    coral: Object.freeze({ id: 'coral', straightGain: 0.015, cornerLoss: 0.055, roughLoss: 0.04,
      cut: 0.62, guard: 0.6, passSide: 1, easeStartM: 20, easeMax: 0.5, pushMax: 0.11 }),
    tide: Object.freeze({ id: 'tide', straightGain: 0.035, cornerLoss: 0.16, roughLoss: 0.07,
      cut: 0.35, guard: 1, passSide: -1, easeStartM: 40, easeMax: 0.46, pushMax: 0.12 }),
    mango: Object.freeze({ id: 'mango', straightGain: 0.005, cornerLoss: 0.075, roughLoss: 0.015,
      cut: 0.5, guard: 0.3, passSide: 1, easeStartM: 4, easeMax: 0.6, pushMax: 0.09 })
  });
  const PLAIN_STYLE = Object.freeze({ cut: 0, guard: 0, passSide: 1, easeStartM: 40, easeMax: 0, pushMax: 0 });

  // Rivals never go faster than the standard player craft can (GAME_CONFIG.physics.maxSpeed).
  const RACECRAFT = Object.freeze({
    topSpeedMps: 36,
    launchAccel: 9.5,
    cruiseAccel: 2.8,
    chaseAccelGain: 1.1,
    brakeDecel: 13,
    maxYawRate: 1.5,
    craftLengthM: 3.6,
    craftWidthM: 2.3,
    draftGain: 0.04,
    burstGain: 0.07,
    burstSeconds: 2.4,
    burstRechargeSeconds: 7,
    easeSpanM: 60,
    easeShiftM: 125,
    goodPaceMps: 33,
    gateMarginM: 1.8
  });

  function styleFor(id) {
    return Object.prototype.hasOwnProperty.call(STYLES, id) ? STYLES[id] : null;
  }

  function paceFactor(styleId, headingError, seaState) {
    const style = styleFor(styleId);
    if (!style) return 1;
    const turn = clamp(Math.abs(finite(headingError, 0)) / (Math.PI / 2), 0, 1);
    return clamp(1 + style.straightGain * (1 - turn) -
      style.cornerLoss * turn - (seaState === 'rough' || seaState === 'storm' ? style.roughLoss : 0), 0.75, 1.035);
  }

  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
  function finite(v, fallback) { return Number.isFinite(v) ? v : fallback; }
  function normalizeAngle(a) {
    let value = finite(a, 0);
    while (value > Math.PI) value -= Math.PI * 2;
    while (value < -Math.PI) value += Math.PI * 2;
    return value;
  }
  function distance2D(a, b) {
    const dx = finite(a && a.x, 0) - finite(b && b.x, 0);
    const dz = finite(a && a.z, 0) - finite(b && b.z, 0);
    return Math.hypot(dx, dz);
  }
  function targetYaw(from, to) {
    return Math.atan2(finite(to && to.x, 0) - finite(from && from.x, 0), finite(to && to.z, 0) - finite(from && from.z, 0));
  }

  function wrapIndex(i, n) { return ((i % n) + n) % n; }
  function smooth01(v) { const t = clamp(finite(v, 0), 0, 1); return t * t * (3 - 2 * t); }

  // A sprint finishes at its last gate; a loop finishes back at checkpoint 0.
  function finishIndex(course) {
    return course.format === 'sprint' ? course.checkpoints.length - 1 : 0;
  }

  // Metres to the right (+) or left (-) of the straight line between the last two gates.
  function offLineM(agent, course) {
    const points = course.checkpoints;
    const to = points[agent.nextCheckpointIndex] || points[0];
    const from = points[wrapIndex(agent.nextCheckpointIndex - 1, points.length)];
    const heading = targetYaw(from, to);
    return (agent.x - from.x) * Math.cos(heading) - (agent.z - from.z) * Math.sin(heading);
  }

  // Opening race is gentler and the final is harder; every other course is neutral.
  function coursePace(course) {
    if (course && course.finale) return 1.07;
    return course && course.id === 'open-sea-circuit' ? 0.97 : 1;
  }

  // In the opening race the rivals also wait for the player a little earlier, in the final
  // a little later.
  function courseEaseM(course) {
    if (course && course.finale) return -10;
    return course && course.id === 'open-sea-circuit' ? 8 : 0;
  }

  // Metres covered since the start line. Uses only the ordered checkpoint list, so it holds
  // for a loop and for a course whose finish is somewhere else.
  function courseDistanceM(racer, course) {
    const points = course && course.checkpoints;
    if (!racer || !Array.isArray(points) || points.length < 2) return 0;
    const n = points.length;
    let lapLength = 0;
    let before = 0;
    const next = wrapIndex(finite(racer.nextCheckpointIndex, 1), n);
    const done = next === 0 ? n - 1 : next - 1;
    for (let i = 0; i < n; i++) {
      if (i === done) before = lapLength;
      lapLength += distance2D(points[i], points[(i + 1) % n]);
    }
    const leg = distance2D(points[done], points[next]);
    return Math.max(0, finite(racer.lap, 1) - 1) * lapLength + before +
      clamp(leg - distance2D(racer, points[next]), 0, leg);
  }

  // gapM > 0: this rival is ahead of the player. Leaders ease off so a new player stays in
  // touch; chasers push a little so a good player is never alone for long. playerPaceMps is
  // how fast the player has been covering the course: the slower that is, the earlier the
  // rivals ease, which is what lets a beginner beat some of them.
  function paceAssist(styleId, gapM, playerPaceMps) {
    const style = styleFor(styleId) || PLAIN_STYLE;
    const gap = finite(gapM, 0);
    const behindPace = clamp(1 - finite(playerPaceMps, RACECRAFT.goodPaceMps) / RACECRAFT.goodPaceMps, 0, 1);
    const start = style.easeStartM - RACECRAFT.easeShiftM * Math.pow(behindPace, 0.55);
    const ease = style.easeMax * smooth01((gap - start) / RACECRAFT.easeSpanM);
    const push = gap < 0 ? style.pushMax * smooth01((-gap - 4) / 60) * (1 - clamp(behindPace * 4, 0, 1)) : 0;
    return 1 - ease + push;
  }

  // Where to aim: between the feet of the arch, moved toward the inside of the bend. Always a
  // craft's width or more clear of the feet.
  function aimPoint(agent, course) {
    const points = course.checkpoints;
    const n = points.length;
    const target = points[agent.nextCheckpointIndex] || points[0];
    // Nothing follows the finish of a sprint: aim straight at it, at full pace.
    if (agent.nextCheckpointIndex === finishIndex(course) && course.format === 'sprint') return { x: target.x, z: target.z, turn: 0 };
    const after = points[(agent.nextCheckpointIndex + 1) % n];
    const style = styleFor(agent.styleId) || PLAIN_STYLE;
    const span = distance2D(target, after);
    if (!style.cut || span < 1) return { x: target.x, z: target.z, turn: 0 };
    const turn = normalizeAngle(targetYaw(target, after) - targetYaw(agent, target));
    const reach = (Race.gateHalfWidth(course) - RACECRAFT.gateMarginM) * style.cut * smooth01(Math.abs(turn) / 0.5) * Math.sign(turn);
    const yaw = Race.gateYaw(course, agent.nextCheckpointIndex);
    return { x: target.x + Math.cos(yaw) * reach, z: target.z - Math.sin(yaw) * reach, turn: Math.abs(turn) };
  }

  // Reads the other craft around this one and answers with a small heading change, a speed
  // ceiling and whether there is someone to draft or attack.
  function readTraffic(agent, field) {
    const out = { steer: 0, ceiling: Infinity, draft: false, attack: false, side: 0 };
    if (!Array.isArray(field)) return out;
    const style = styleFor(agent.styleId) || PLAIN_STYLE;
    const fx = Math.sin(agent.yaw), fz = Math.cos(agent.yaw);
    for (const other of field) {
      if (!other || other.id === agent.id) continue;
      const dx = finite(other.x, 0) - agent.x, dz = finite(other.z, 0) - agent.z;
      const ahead = dx * fx + dz * fz;
      const lateral = dx * fz - dz * fx;
      const width = Math.abs(lateral);
      const otherSpeed = finite(other.speedMps, 0) * Math.cos(normalizeAngle(finite(other.yaw, agent.yaw) - agent.yaw));
      const closing = agent.currentSpeedMps - otherSpeed;
      const reach = clamp(9 + closing * 1.4, 9, 34);
      if (Math.abs(ahead) < RACECRAFT.craftLengthM + 0.8 && width < RACECRAFT.craftWidthM + 1) {
        // Side by side: lean away until there is a craft's width between the two.
        const away = width > 0.15 ? -Math.sign(lateral) : style.passSide;
        out.steer += away * 0.5 * (1 - width / (RACECRAFT.craftWidthM + 1));
        out.side = away;
        if (ahead > 0.5 && width < RACECRAFT.craftWidthM * 0.7) out.ceiling = Math.min(out.ceiling, Math.max(3, otherSpeed - 1.5));
      } else if (ahead > 0 && ahead < reach && width < RACECRAFT.craftWidthM + 0.9) {
        // Slower craft in front: pull out to the open side and go past.
        const away = width > 0.35 ? -Math.sign(lateral) : (agent.passSide || style.passSide);
        agent.passSide = away;
        out.steer += away * 0.42 * (1 - ahead / reach) * clamp(0.5 + closing * 0.12, 0.35, 1);
        if (ahead < RACECRAFT.craftLengthM + 2.4 && width < RACECRAFT.craftWidthM * 0.8) {
          out.ceiling = Math.min(out.ceiling, Math.max(3, otherSpeed + 0.6));
        }
      } else if (ahead < 0 && closing < -5 && ahead > closing * 1.3 && width < RACECRAFT.craftWidthM + 0.5) {
        // Someone much faster is about to run into the stern: clear the lane, do not defend.
        out.steer += (width > 0.15 ? -Math.sign(lateral) : style.passSide) * 0.45;
      } else if (ahead < -RACECRAFT.craftLengthM && ahead > -20 && closing < 0.8 && width < 7 && width > 0.8) {
        // Someone is lining up a pass: cover that side, once, without weaving.
        out.steer += Math.sign(lateral) * 0.09 * style.guard;
      }
      if (ahead > 3.5 && ahead < 19 && width < 3.4 && otherSpeed > 12) out.draft = true;
      if (ahead > 3.5 && ahead < 42 && width < 16) out.attack = true;
    }
    out.steer = clamp(out.steer, -0.6, 0.6);
    return out;
  }

  // Never drive through another craft. Only this rival gives way; the player is not moved.
  function giveRoom(agent, field, dt) {
    if (!Array.isArray(field)) return;
    const fx = Math.sin(agent.yaw), fz = Math.cos(agent.yaw);
    for (const other of field) {
      if (!other || other.id === agent.id) continue;
      const dx = finite(other.x, 0) - agent.x, dz = finite(other.z, 0) - agent.z;
      const ahead = dx * fx + dz * fz;
      const lateral = dx * fz - dz * fx;
      if (Math.abs(ahead) >= RACECRAFT.craftLengthM || Math.abs(lateral) >= RACECRAFT.craftWidthM) continue;
      const side = Math.abs(lateral) > 0.05 ? -Math.sign(lateral) : (agent.passSide || 1);
      const push = Math.min(RACECRAFT.craftWidthM - Math.abs(lateral), 14 * dt) * side;
      agent.x += fz * push;
      agent.z -= fx * push;
      agent.contacts += 1;
    }
  }

  function createAgent(config, course) {
    const c = config || {};
    const track = course || { checkpoints: [{ x: 0, z: 0 }], laps: 1 };
    return {
      id: String(c.id || 'ai'),
      name: String(c.name || 'Rival'),
      speedMps: Math.max(1, finite(c.speedMps, 10)),
      steeringResponse: Math.max(0.1, finite(c.steeringResponse, 2.8)),
      styleId: styleFor(c.styleId) ? c.styleId : null,
      currentSpeedMps: 0,
      steerBias: 0,
      assist: 1,
      passSide: 0,
      burstLeft: 0,
      burstWait: 5,
      contacts: 0,
      gatesMissed: 0,
      x: finite(c.x, 0),
      z: finite(c.z, 0),
      yaw: finite(c.yaw, 0),
      lap: 1,
      totalLaps: track.format === 'sprint' ? 1 : Math.max(1, track.laps | 0),
      nextCheckpointIndex: 1,
      finished: false,
      finishMs: 0,
      distanceTravelledM: 0
    };
  }

  function resetAgent(agent, config, course) {
    const fresh = createAgent(config, course);
    Object.assign(agent, fresh);
    return agent;
  }

  // One frame of steering and throttle. advanceAgent moves the craft and judges the gates.
  function drive(agent, dt, course, target, field) {
    const style = styleFor(agent.styleId);
    const profile = style || PLAIN_STYLE;
    const aim = aimPoint(agent, course);
    const traffic = readTraffic(agent, field);
    const distance = distance2D(agent, target);
    const headingError = normalizeAngle(targetYaw(agent, aim) - agent.yaw);

    // Traffic bends the line, a little less right before a gate so the gate is never missed,
    const room = clamp(distance / 24, 0.7, 1);
    // and never further out than the open water beside the course.
    const off = offLineM(agent, course);
    const outward = traffic.steer * off > 0 ? clamp((13 - Math.abs(off)) / 6, 0, 1) : 1;
    agent.steerBias += (traffic.steer * room * outward - agent.steerBias) * (1 - Math.exp(-7 * dt));
    const wanted = normalizeAngle(headingError + agent.steerBias) * (1 - Math.exp(-agent.steeringResponse * dt));
    agent.yaw = normalizeAngle(agent.yaw + clamp(wanted, -RACECRAFT.maxYawRate * dt, RACECRAFT.maxYawRate * dt));

    const top = RACECRAFT.topSpeedMps;
    let goal = agent.speedMps * paceFactor(agent.styleId, headingError, course.seaState);
    let chase = 0;
    if (style) {
      const me = Array.isArray(field) ? field.find(item => item && item.id === 'player') : null;
      const gap = me && Number.isFinite(me.distanceM) ? courseDistanceM(agent, course) - me.distanceM : 0;
      // Left behind by the player, off the line above all: dig in, on the straight only and
      // never above the top speed.
      chase = Math.abs(headingError) < 0.35 ? smooth01((-gap - 5) / 18) : 0;
      agent.assist += (paceAssist(style.id, gap + courseEaseM(course), me && me.paceMps) - agent.assist) * (1 - Math.exp(-0.9 * dt));
      // Slow, repeatable ebb and flow so rivals trade places among themselves.
      const form = 1 + 0.022 * Math.sin(agent.distanceTravelledM / 145 + style.cut * 9);
      goal *= coursePace(course) * agent.assist * form;

      agent.burstWait = Math.max(0, agent.burstWait - dt);
      if (agent.burstLeft > 0) agent.burstLeft = Math.max(0, agent.burstLeft - dt);
      else if (traffic.attack && agent.burstWait <= 0 && Math.abs(headingError) < 0.3 && agent.currentSpeedMps > 9) {
        agent.burstLeft = RACECRAFT.burstSeconds;
        agent.burstWait = RACECRAFT.burstSeconds + RACECRAFT.burstRechargeSeconds;
      }
      if (agent.burstLeft > 0) goal *= 1 + RACECRAFT.burstGain;
      if (traffic.draft) goal *= 1 + RACECRAFT.draftGain;

      // Lift before a sharp gate, later and less for a style that is good in corners.
      const sharp = smooth01((aim.turn - 0.75) / 1.2);
      const near = 1 - clamp((distance - 14) / 34, 0, 1);
      goal *= 1 - sharp * near * (0.44 + profile.cornerLoss);
    }
    // Slow enough that the turning circle still reaches the gate.
    const miss = Math.abs(Math.sin(clamp(headingError, -Math.PI / 2, Math.PI / 2)));
    if (miss > 0.12) goal = Math.min(goal, Math.max(5, 0.92 * RACECRAFT.maxYawRate * (distance + 6) / (2 * miss)));
    goal = Math.min(goal, traffic.ceiling, top);

    const ratio = clamp(agent.currentSpeedMps / top, 0, 1);
    const accel = (RACECRAFT.launchAccel + (RACECRAFT.cruiseAccel - RACECRAFT.launchAccel) * ratio)
      * (1 + RACECRAFT.chaseAccelGain * chase);
    agent.currentSpeedMps += clamp(goal - agent.currentSpeedMps, -RACECRAFT.brakeDecel * dt, accel * dt);
  }

  // After the flag a rival rolls on past the line instead of parking on it.
  function coast(agent, dt, field) {
    const safeDt = clamp(finite(dt, 0), 0, 1 / 20);
    if (agent.currentSpeedMps < 0.2) { agent.currentSpeedMps = 0; return agent; }
    agent.currentSpeedMps *= Math.exp(-0.75 * safeDt);
    agent.x += Math.sin(agent.yaw) * agent.currentSpeedMps * safeDt;
    agent.z += Math.cos(agent.yaw) * agent.currentSpeedMps * safeDt;
    giveRoom(agent, field, safeDt);
    return agent;
  }

  // field (optional): every craft on the water, the player included, as
  // { id, x, z, yaw, speedMps }; the player's also has distanceM and paceMps. Without it the rival simply runs alone.
  function advanceAgent(agent, dt, course, nowMs, field) {
    if (agent && agent.finished) return coast(agent, dt, field);
    if (!agent) return agent;
    const c = course;
    if (!c || !Array.isArray(c.checkpoints) || c.checkpoints.length < 2) return agent;
    const safeDt = clamp(finite(dt, 0), 0, 1 / 20);
    const target = c.checkpoints[agent.nextCheckpointIndex] || c.checkpoints[0];
    drive(agent, safeDt, c, target, field);
    const from = { x: agent.x, z: agent.z };
    const step = agent.currentSpeedMps * safeDt;
    agent.x += Math.sin(agent.yaw) * step;
    agent.z += Math.cos(agent.yaw) * step;
    agent.distanceTravelledM += step;
    giveRoom(agent, field, safeDt);

    passGate(agent, c, from, nowMs);
    return agent;
  }

  // Rivals ride through the arches by the same rule as the player. from is where the craft
  // was before it moved, however it was moved.
  function passGate(agent, c, from, nowMs) {
    if (agent.finished) return;
    const crossing = Race.gateCrossing(c, agent.nextCheckpointIndex, from, agent);
    if (crossing && !crossing.through) agent.gatesMissed += 1;
    if (crossing && crossing.through) {
      if (agent.nextCheckpointIndex === finishIndex(c)) {
        if (agent.lap >= agent.totalLaps) {
          agent.finished = true;
          agent.finishMs = Math.max(0, finite(nowMs, 0));
        } else {
          agent.lap += 1;
          agent.nextCheckpointIndex = 1;
        }
      } else {
        agent.nextCheckpointIndex += 1;
        if (agent.nextCheckpointIndex >= c.checkpoints.length) agent.nextCheckpointIndex = 0;
      }
    }
  }

  function progressScore(racer, course) {
    const c = course;
    if (!racer || !c || !Array.isArray(c.checkpoints) || !c.checkpoints.length) return 0;
    if (racer.finished) return 1e9 - finite(racer.finishMs, 0) * 1e-3;
    const lapBase = Math.max(0, finite(racer.lap, 1) - 1) * c.checkpoints.length;
    const nextIndex = Math.max(0, finite(racer.nextCheckpointIndex, 1));
    const completedThisLap = nextIndex === 0 ? c.checkpoints.length - 1 : Math.max(0, nextIndex - 1);
    const target = c.checkpoints[nextIndex] || c.checkpoints[0];
    const previousIndex = nextIndex === 0 ? c.checkpoints.length - 1 : Math.max(0, nextIndex - 1);
    const previous = c.checkpoints[previousIndex] || target;
    const segmentLength = Math.max(0.001, distance2D(previous, target));
    const remaining = distance2D(racer, target);
    const segmentProgress = clamp(1 - remaining / segmentLength, 0, 0.999);
    return lapBase + completedThisLap + segmentProgress;
  }

  function rankRacers(racers, course) {
    return (Array.isArray(racers) ? racers : []).slice().sort((a, b) => {
      if (a.finished && b.finished) return finite(a.finishMs, Infinity) - finite(b.finishMs, Infinity);
      if (a.finished) return -1;
      if (b.finished) return 1;
      return progressScore(b, course) - progressScore(a, course);
    });
  }

  const api = { VERSION, STYLES, RACECRAFT, styleFor, paceFactor, coursePace, paceAssist, courseDistanceM, readTraffic, normalizeAngle, distance2D, targetYaw, createAgent, resetAgent, advanceAgent, passGate, progressScore, rankRacers };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.JETSKI_RACE_AI_CORE = api;
})(typeof window !== 'undefined' ? window : globalThis);

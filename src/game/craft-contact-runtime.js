// Solid riders: the player and the rivals knock into each other instead of passing through.
// Loaded after the rivals have moved each frame, so what is drawn never overlaps.
(function (root) {
  'use strict';

  const Core = root.JETSKI_SOLID_CORE;
  if (!Core || typeof ski === 'undefined' || typeof updateJetSki !== 'function') return;

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const state = { bumps: 0, rivalBumps: 0, lastClosing: 0 };
  const shoves = new WeakMap(); // sideways slide a rival still carries from a knock
  let apart = Infinity;         // seconds since the player last touched a rival

  function velocity(yaw, ahead, across) {
    const fx = Math.sin(yaw), fz = Math.cos(yaw);
    return { x: fx * ahead + fz * across, z: fz * ahead - fx * across };
  }

  // Give a rival its velocity back: what runs along the hull is speed, the rest slides off.
  function settleRival(agent, v) {
    const fx = Math.sin(agent.yaw), fz = Math.cos(agent.yaw), ahead = v.x * fx + v.z * fz;
    const top = root.JETSKI_RACE_AI_CORE.RACECRAFT.topSpeedMps;
    agent.currentSpeedMps = clamp(ahead, 0, top);
    const slide = shoves.get(agent);
    slide.x = clamp(v.x - fx * agent.currentSpeedMps, -8, 8);
    slide.z = clamp(v.z - fz * agent.currentSpeedMps, -8, 8);
  }

  const riding = agent => {
    const slide = shoves.get(agent);
    const v = velocity(agent.yaw, agent.currentSpeedMps, 0);
    return { x: v.x + slide.x, z: v.z + slide.z };
  };

  function settle(dt, racing) {
    const ai = root.JETSKI_RACE_AI, manager = root.JETSKI_RACE_MANAGER;
    const course = manager.course, racers = ai.racers;
    if (!racers.length || !course) return;
    const before = racers.map(({ agent }) => ({ x: agent.x, z: agent.z }));
    for (const { agent } of racers) {
      let slide = shoves.get(agent);
      if (!slide) shoves.set(agent, slide = { x: 0, z: 0 });
      agent.x += slide.x * dt;
      agent.z += slide.z * dt;
      slide.x *= Math.exp(-4 * dt);
      slide.z *= Math.exp(-4 * dt);
    }

    apart += dt;
    const me = { x: ski.position.x, z: ski.position.z, yaw };
    let touched = false;
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < racers.length; i++) {
        const { agent, visual } = racers[i];
        // A rider jumping clean over another does not touch it.
        const contact = Math.abs(ski.position.y - visual.position.y) < 1.8 && Core.craftContact(me, agent);
        if (contact) {
          const half = contact.depth / 2;
          me.x += contact.x * half; me.z += contact.z * half;
          agent.x -= contact.x * half; agent.z -= contact.z * half;
          const mine = velocity(yaw, speed, lateralSlip), theirs = riding(agent);
          const closing = Core.exchange(mine, theirs, contact);
          if (closing) {
            speed = clamp(mine.x * Math.sin(yaw) + mine.z * Math.cos(yaw), 0, physics.maxSpeed);
            lateralSlip = clamp(mine.x * Math.cos(yaw) - mine.z * Math.sin(yaw), -physics.slipMax, physics.slipMax);
            settleRival(agent, theirs);
            state.lastClosing = closing;
          }
          if (!touched && apart > 0.25) {
            state.bumps += 1;
            root.dispatchEvent(new CustomEvent('jetski:craft-bump', { detail: { id: agent.id, closing } }));
          }
          touched = true;
        }
        for (let j = i + 1; j < racers.length; j++) {
          const other = racers[j].agent, knock = Core.craftContact(agent, other);
          if (!knock) continue;
          const half = knock.depth / 2;
          agent.x += knock.x * half; agent.z += knock.z * half;
          other.x -= knock.x * half; other.z -= knock.z * half;
          const first = riding(agent), second = riding(other);
          if (Core.exchange(first, second, knock)) { settleRival(agent, first); settleRival(other, second); }
          state.rivalBumps += 1;
        }
      }
    }

    const solid = root.JETSKI_SOLID;
    if (touched) {
      apart = 0;
      // Do not let a rival push the player into the scenery.
      const free = solid && solid.clear(me.x, me.z, yaw);
      ski.position.x = free ? free.x : me.x;
      ski.position.z = free ? free.z : me.z;
      const planar = root.V0992_PLANAR_3DOF && root.V0992_PLANAR_3DOF.state;
      if (planar) { planar.u = speed; planar.v = lateralSlip; }
      if (typeof speedEl !== 'undefined' && speedEl) speedEl.textContent = Math.round(speed * 3.6);
    }

    for (let i = 0; i < racers.length; i++) {
      const { agent, visual } = racers[i];
      if (agent.x !== before[i].x || agent.z !== before[i].z) {
        const free = solid && Math.hypot(agent.x - ski.position.x, agent.z - ski.position.z) < 8 && solid.clear(agent.x, agent.z, agent.yaw);
        if (free) { agent.x = free.x; agent.z = free.z; }
        // A knock can carry a rival through an arch.
        if (racing) root.JETSKI_RACE_AI_CORE.passGate(agent, course, before[i], performance.now() - startedAtMs);
        visual.position.x = agent.x;
        visual.position.z = agent.z;
      }
    }
  }

  let startedAtMs = 0, lastPhase = 'menu';
  const previousUpdateJetSki = updateJetSki;
  updateJetSki = function v01116CraftContact(dt, t) {
    previousUpdateJetSki(dt, t);
    const manager = root.JETSKI_RACE_MANAGER;
    const phase = manager && manager.state && manager.state.phase;
    if (phase === 'racing' && lastPhase === 'countdown') startedAtMs = performance.now();
    lastPhase = phase;
    // The rivals ride on after the player's flag, and are still solid then.
    if ((phase === 'racing' || phase === 'finished') && root.JETSKI_RACE_AI) settle(dt, true);
  };

  root.JETSKI_CRAFT_CONTACT = { state };
})(typeof window !== 'undefined' ? window : globalThis);

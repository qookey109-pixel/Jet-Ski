// V0.11.5 AI Opponents + Ranking runtime. Dynamic course-aware reduced-order rivals.
(function (root) {
  'use strict';
  const THREE = root.THREE;
  const Core = root.JETSKI_RACE_AI_CORE;
  const Manager = root.JETSKI_RACE_MANAGER;
  if (!THREE || !Core || !Manager || typeof scene === 'undefined' || typeof getWaveHeight !== 'function') return;

  const VERSION = 'V0.11.5';
  // Cruise speeds sit just under what a good player averages with Boost (about 32 m/s of a
  // 36 m/s top speed). The core adapts them to the race; see docs/V01116_RIVAL_RACECRAFT.md.
  // The player starts on the centre line, so no rival stands in that lane or in front of the
  // chase camera.
  const configs = [
    { id: 'coral', name: 'CORAL', speedMps: 32.8, steeringResponse: 2.8, color: 0xff6b6b, trim: 0xffdfb0, helmet: 0x963a45, lane: -4.2 },
    { id: 'tide', name: 'TIDE', speedMps: 34.2, steeringResponse: 3.0, color: 0x67e8f9, trim: 0xe5faff, helmet: 0x246780, lane: 4.2 },
    { id: 'mango', name: 'MANGO', speedMps: 31.0, steeringResponse: 2.65, color: 0xffc857, trim: 0x233a4d, helmet: 0xf0a423, lane: -8.4 }
  ];

  const group = new THREE.Group();
  group.name = 'V0115AIRacers';
  scene.add(group);
  const racers = [];
  // Fixed roster: retain visual resources for the lifetime of this scene.
  const visualPool = new Map();
  let visualBuilds = 0;
  let lastPhase = 'menu';
  let lastCourseId = null;
  let startedAtMs = 0;

  function currentCourse() {
    return Manager.course;
  }

  function makeVisual(config) {
    const g = new THREE.Group();
    g.rotation.order = 'YXZ'; // tilt around the craft's own axes, whichever way it is heading
    const craftVisual = root.JETSKI_CRAFT_VISUAL && typeof root.JETSKI_CRAFT_VISUAL.build === 'function'
      ? root.JETSKI_CRAFT_VISUAL.build(g, {
          kind: 'ai',
          name: `V01116AICraftT11-${config.id}`,
          primary: config.color,
          accent: config.trim,
          dark: 0x243142
        })
      : null;
    if (!craftVisual) {
      const fallback = new THREE.Mesh(
        new THREE.BoxGeometry(1.38, 0.48, 2.75),
        new THREE.MeshStandardMaterial({ color: config.color, roughness: 0.42 })
      );
      fallback.position.y = 0.42;
      fallback.name = `T11AIFallback-${config.id}`;
      g.add(fallback);
    }

    const skinMat = new THREE.MeshStandardMaterial({ color: 0xf2c39c, roughness: 0.78 });
    const vestMat = new THREE.MeshStandardMaterial({
      color: config.color,
      roughness: 0.50,
      metalness: 0.01
    });
    const vestLightMat = new THREE.MeshStandardMaterial({ color: config.trim, roughness: 0.56 });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x243142, roughness: 0.72 });
    const helmetMat = new THREE.MeshStandardMaterial({
      color: config.helmet,
      roughness: 0.34,
      metalness: 0.04
    });
    const visorMat = new THREE.MeshStandardMaterial({ color: 0x162633, roughness: 0.24, metalness: 0.20 });

    const rider = new THREE.Group();
    rider.name = `V01116AIRider-${config.id}`;
    rider.userData.visualVersion = 'V0.11.16-T7';

    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.44, 0.92, 8), vestMat);
    torso.position.y = 1.18;
    torso.rotation.x = -0.27;

    const vestPanel = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.52, 0.14), vestLightMat);
    vestPanel.name = 'A2RiderVestPanel';
    vestPanel.position.set(0, 1.18, 0.37);
    vestPanel.rotation.x = -0.27;

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.27, 10, 7), skinMat);
    head.position.set(0, 1.82, 0.10);

    const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.288, 10, 7), helmetMat);
    helmet.name = 'A2RiderHelmet';
    helmet.position.set(0, 1.91, 0.115);
    helmet.scale.set(1.04, 0.62, 1.05);

    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.08, 0.05), visorMat);
    visor.position.set(0, 1.84, 0.35);
    visor.rotation.x = 0.04;

    const hips = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.24, 0.40), darkMat);
    hips.position.set(0, 0.82, -0.02);

    const armGeo = new THREE.CylinderGeometry(0.085, 0.095, 0.72, 7);
    const leftArm = new THREE.Mesh(armGeo, skinMat);
    const rightArm = new THREE.Mesh(armGeo, skinMat);
    leftArm.position.set(-0.39, 1.19, 0.27);
    rightArm.position.set(0.39, 1.19, 0.27);
    leftArm.rotation.set(0.82, 0, -0.58);
    rightArm.rotation.set(0.82, 0, 0.58);

    const handGeo = new THREE.SphereGeometry(0.095, 7, 5);
    const leftHand = new THREE.Mesh(handGeo, skinMat);
    const rightHand = new THREE.Mesh(handGeo, skinMat);
    leftHand.position.set(-0.48, 1.03, 0.51);
    rightHand.position.set(0.48, 1.03, 0.51);

    const thighGeo = new THREE.CylinderGeometry(0.11, 0.14, 0.48, 7);
    const leftThigh = new THREE.Mesh(thighGeo, darkMat);
    const rightThigh = new THREE.Mesh(thighGeo, darkMat);
    leftThigh.position.set(-0.24, 0.69, -0.02);
    rightThigh.position.set(0.24, 0.69, -0.02);
    leftThigh.rotation.z = -0.68;
    rightThigh.rotation.z = 0.68;

    const handBar = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.08, 0.08), darkMat);
    handBar.position.set(0, 1.02, 0.51);

    for (const mesh of [
      torso, vestPanel, head, helmet, visor, hips, leftArm, rightArm,
      leftHand, rightHand, leftThigh, rightThigh, handBar
    ]) {
      mesh.castShadow = false;
      mesh.receiveShadow = false;
    }
    rider.add(
      torso, vestPanel, head, helmet, visor, hips, leftArm, rightArm,
      leftHand, rightHand, leftThigh, rightThigh, handBar
    );

    g.userData.rider = rider;
    g.userData.riderVisualVersion = 'V0.11.16-T7';
    g.userData.craftVisualVersion = craftVisual ? 'V0.11.16-T11' : 'fallback';
    g.add(rider);
    return g;
  }

  function resetAll() {
    const course = currentCourse();
    if (!course || !course.checkpoints || course.checkpoints.length < 2) return;
    const start = course.checkpoints[0];
    const next = course.checkpoints[1];
    const baseYaw = Math.atan2(next.x - start.x, next.z - start.z);
    racers.length = 0;
    field.length = 0;
    playerPaceMps = Core.RACECRAFT.goodPaceMps;
    group.clear();
    for (let i = 0; i < configs.length; i++) {
      const cfg = configs[i];
      const sideX = Math.cos(baseYaw) * cfg.lane;
      const sideZ = -Math.sin(baseYaw) * cfg.lane;
      const agent = Core.createAgent({
        id: cfg.id,
        name: cfg.name,
        speedMps: cfg.speedMps,
        steeringResponse: cfg.steeringResponse,
        styleId: cfg.id,
        x: start.x - Math.sin(baseYaw) * (5 + i * 2.6) + sideX,
        z: start.z - Math.cos(baseYaw) * (5 + i * 2.6) + sideZ,
        yaw: baseYaw
      }, course);
      let visual = visualPool.get(cfg.id);
      if (!visual) {
        visual = makeVisual(cfg);
        visualPool.set(cfg.id, visual);
        visualBuilds += 1;
      }
      visual.position.set(agent.x, 0.8, agent.z);
      visual.rotation.set(0, agent.yaw, 0);
      group.add(visual);
      racers.push({ agent, visual, config: cfg });
    }
    lastCourseId = course.id || null;
  }

  function wavePose(entry, t, dt) {
    const a = entry.agent;
    const fX = Math.sin(a.yaw), fZ = Math.cos(a.yaw);
    const rX = fZ, rZ = -fX;
    const center = getWaveHeight(a.x, a.z, t);
    const front = getWaveHeight(a.x + fX * 2.1, a.z + fZ * 2.1, t);
    const rear = getWaveHeight(a.x - fX * 2.1, a.z - fZ * 2.1, t);
    const right = getWaveHeight(a.x + rX * 1.8, a.z + rZ * 1.8, t);
    const left = getWaveHeight(a.x - rX * 1.8, a.z - rZ * 1.8, t);
    // At race speed the raw wave slope would shake the craft, so tilt settles over a moment
    // and the craft leans into its turns.
    const safeDt = Math.max(1e-3, Math.min(Number(dt) || 0, 0.05));
    const yawRate = Core.normalizeAngle(a.yaw - (Number.isFinite(entry.lastYaw) ? entry.lastYaw : a.yaw)) / safeDt;
    entry.lastYaw = a.yaw;
    const lean = Math.max(-0.3, Math.min(0.3, yawRate * a.currentSpeedMps * 0.009));
    const settle = 1 - Math.exp(-9 * safeDt);
    const pitch = -Math.atan2(front - rear, 4.2) * 0.72;
    const roll = Math.atan2(right - left, 3.6) * 0.64 - lean;
    entry.visual.position.set(a.x, center + 0.78, a.z);
    entry.visual.rotation.y = a.yaw;
    entry.visual.rotation.x += (pitch - entry.visual.rotation.x) * settle;
    entry.visual.rotation.z += (roll - entry.visual.rotation.z) * settle;
  }

  function playerSnapshot() {
    const s = Manager.state;
    return {
      id: 'player', name: 'YOU', x: ski.position.x, z: ski.position.z,
      lap: s.lap, nextCheckpointIndex: s.nextCheckpointIndex,
      finished: s.finished, finishMs: s.finishMs ? s.finishMs - startedAtMs : 0
    };
  }

  // Every craft on the water, reused each frame so racing allocates nothing here.
  const field = [];
  let playerPaceMps = Core.RACECRAFT.goodPaceMps;
  function readField(course, dt) {
    const player = playerSnapshot();
    const slot = field[0] || (field[0] = { id: 'player' });
    slot.x = player.x;
    slot.z = player.z;
    slot.yaw = typeof yaw === 'number' ? yaw : 0;
    slot.speedMps = typeof speed === 'number' ? speed : 0;
    const covered = Core.courseDistanceM(player, course);
    if (Number.isFinite(slot.distanceM) && dt > 0 && !player.finished) {
      const pace = Math.max(0, Math.min(Core.RACECRAFT.topSpeedMps * 2, (covered - slot.distanceM) / dt));
      playerPaceMps += (pace - playerPaceMps) * (1 - Math.exp(-dt / 11));
    }
    slot.distanceM = covered;
    slot.paceMps = playerPaceMps;
    for (let i = 0; i < racers.length; i++) {
      const agent = racers[i].agent;
      const item = field[i + 1] || (field[i + 1] = {});
      item.id = agent.id;
      item.x = agent.x;
      item.z = agent.z;
      item.yaw = agent.yaw;
      item.speedMps = agent.currentSpeedMps;
    }
    field.length = racers.length + 1;
    return field;
  }

  function rankedEntries() {
    const course = currentCourse();
    if (!course) return [];
    return Core.rankRacers([playerSnapshot(), ...racers.map(r => r.agent)], course);
  }

  function getPlayerRank() {
    const ranked = rankedEntries();
    const index = ranked.findIndex(r => r.id === 'player');
    return index >= 0 ? index + 1 : ranked.length || 1;
  }

  function ensureRankingHud() {
    let el = document.querySelector('[data-jr-position]');
    if (el) return el;
    const hud = document.querySelector('.jr-hud');
    if (!hud) return null;
    const item = document.createElement('div');
    item.className = 'jr-hud-item';
    item.innerHTML = '<span class="jr-hud-label">POS</span><span class="jr-hud-value" data-jr-position>1 / 4</span>';
    hud.prepend(item);
    return item.querySelector('[data-jr-position]');
  }
  const positionEl = ensureRankingHud();

  function updateRanking() {
    if (!positionEl) return;
    const ranked = rankedEntries();
    const index = ranked.findIndex(r => r.id === 'player');
    positionEl.textContent = `${Math.max(0, index) + 1} / ${ranked.length || 4}`;
  }

  function update(dt, t) {
    const phase = Manager.state.phase;
    const course = currentCourse();
    const courseId = course && course.id;
    if (courseId && courseId !== lastCourseId && phase !== 'racing') resetAll();
    if (phase !== lastPhase) {
      if (phase === 'countdown') resetAll();
      if (phase === 'racing' && lastPhase === 'countdown') startedAtMs = performance.now();
      lastPhase = phase;
    }
    group.visible = phase === 'countdown' || phase === 'racing' || phase === 'paused' || phase === 'finished';
    if (!group.visible || !course) return;
    // Rivals race on to the line after the player finishes instead of freezing in place.
    if (phase === 'racing' || phase === 'finished') {
      const now = performance.now() - startedAtMs;
      const craft = readField(course, dt);
      for (const entry of racers) Core.advanceAgent(entry.agent, dt, course, now, craft);
    }
    for (const entry of racers) wavePose(entry, t, dt);
    updateRanking();
  }

  const previousUpdateJetSki = updateJetSki;
  updateJetSki = function v0115AIRaceUpdate(dt, t) {
    previousUpdateJetSki(dt, t);
    update(dt, t);
  };

  resetAll();
  group.visible = false;
  root.JETSKI_RACE_AI = {
    version: VERSION,
    racers,
    resetAll,
    update,
    getPlayerRank,
    rankedEntries,
    reducedOrderAI: true,
    readsPlayerPosition: true,
    playerPhysicsRewritten: false,
    riderVisuals: true,
    riderVisualVersion: 'V0.11.16-T7',
    riderCount: configs.length,
    craftVisuals: true,
    craftVisualVersion: 'V0.11.16-T11',
    craftCount: configs.length,
    get visualBuilds() { return visualBuilds; },
    get pooledVisuals() { return visualPool.size; }
  };
})(typeof window !== 'undefined' ? window : globalThis);

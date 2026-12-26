// V0.11.5 Race Manager. Selectable multi-race flow over the validated craft/ocean stack.
(function (root) {
  'use strict';

  const Race = root.JETSKI_RACE_COURSE;
  const RaceUI = root.JETSKI_RACE_UI;
  const Progression = root.JETSKI_PROGRESSION_CORE;
  const CoastRoute = root.JETSKI_COAST_ROUTE;
  const THREE = root.THREE;
  if (!Race || !RaceUI || !Progression || !THREE) return;
  if (typeof ski === 'undefined' || typeof updateJetSki !== 'function' || typeof getWaveHeight !== 'function') return;

  const VERSION = 'V0.11.5';
  const CONFIG_MUTATION_KEYS = new Set(['Digit0', 'Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7', 'KeyP']);
  const PREPARE_TIMEOUT_MS = 15000;
<<<<<<< HEAD
  // Physics, disaster and capture controls are for development: add ?dev=1 to the address.
  const devTools = /[?&]dev=1(&|$)/.test(root.location && root.location.search || '');
  document.body.classList.toggle('dev-tools', devTools);
=======
  const RETURN_DISTANCE_M = 38;
  const RETURN_SPEED_MPS = 12;
  const RETURN_AFTER_M = 75;
  const RETURN_AFTER_MS = 6000;
>>>>>>> origin/feature/ride-through-arches

  let selectedEvent = Progression.EVENTS[0];
  let course = Progression.buildCourse(selectedEvent);
  let raceState = Race.createRaceState(course);
  let countdownEndMs = 0;
  let countdownLastValue = null;
  let goHideAtMs = 0;
  let pauseStartedMs = 0;
  // Where the craft was when the gates were last checked, in fixed world metres so a jump of
  // the floating origin is not mistaken for riding.
  let ridden = null;
  let missedAtMs = 0;
  let activeGateIndex = -1;
  let preparingStartedMs = 0;
  let preparingTimer = null;
  let audioContext = null;

  const worldButtons = [...document.querySelectorAll('[data-world-mode]')];
  const physicsButtons = [...document.querySelectorAll('[data-hydro-mode]')];
  const seaButtonsLocal = [...document.querySelectorAll('[data-sea]')];

  function tone(frequency, duration, gain, offset) {
    if (root.JETSKI_AUDIO && root.JETSKI_AUDIO.handlesRaceCues) return;
    try {
      if (!audioContext) audioContext = new (root.AudioContext || root.webkitAudioContext)();
      if (audioContext.state === 'suspended') audioContext.resume();
      const start = audioContext.currentTime + (offset || 0);
      const osc = audioContext.createOscillator();
      const amp = audioContext.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(frequency, start);
      amp.gain.setValueAtTime(0.0001, start);
      amp.gain.exponentialRampToValueAtTime(gain || 0.06, start + 0.012);
      amp.gain.exponentialRampToValueAtTime(0.0001, start + duration);
      osc.connect(amp);
      amp.connect(audioContext.destination);
      osc.start(start);
      osc.stop(start + duration + 0.03);
    } catch (_) {}
  }

  function checkpointTone() {
    tone(620, 0.11, 0.045, 0);
    tone(880, 0.10, 0.035, 0.06);
  }

  function finishTone() {
    tone(523, 0.20, 0.05, 0);
    tone(659, 0.20, 0.05, 0.13);
    tone(784, 0.32, 0.06, 0.26);
  }

  const ui = RaceUI.createRaceUI({
    formatTime: Race.formatRaceTime,
    onStart: startRace,
    onRecoveryOpenSea: () => startRace('open-sea-circuit'),
    onFree: enterFreeRide,
    onPause: pauseRace,
    onResume: resumeRace,
    onRestart: startRace,
    onMenu: showMainMenu
  });

  const launcher = document.createElement('button');
  launcher.type = 'button';
  launcher.className = 'jr-free-options';
  launcher.dataset.conditionsOpen = 'free';
  launcher.textContent = '☰ 選項';
  launcher.style.display = 'none';
  // The panel is built later (src/ui/conditions-runtime.js); without it the button still leads out.
  function openFreeOptions() {
    if (root.JETSKI_CONDITIONS) root.JETSKI_CONDITIONS.open('free');
    else showMainMenu();
  }
  launcher.addEventListener('click', openFreeOptions);
  document.body.appendChild(launcher);

  const courseGroup = new THREE.Group();
  courseGroup.name = 'V0115RaceCourse';
  scene.add(courseGroup);

  // Plain stand-in arches; the arcade visual layer draws the real ones and hides these.
  const gateGeometry = new THREE.TorusGeometry(1, 0.035, 10, 34, Math.PI);
  const postGeometry = new THREE.CylinderGeometry(0.32, 0.46, 3.8, 10);
  const activeMaterial = new THREE.MeshStandardMaterial({ color: 0x77f4ff, emissive: 0x19bfff, emissiveIntensity: 2.2, roughness: 0.3, metalness: 0.15 });
  const inactiveMaterial = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0x20445a, emissiveIntensity: 0.42, roughness: 0.52, metalness: 0.08, transparent: true, opacity: 0.48 });
  const finishMaterial = new THREE.MeshStandardMaterial({ color: 0xffdc72, emissive: 0xff9b18, emissiveIntensity: 2.0, roughness: 0.3, metalness: 0.08 });
  const gateGroups = [];

  function clearGateVisuals() {
    courseGroup.clear();
    gateGroups.length = 0;
    activeGateIndex = -1;
  }

  function buildGate(index) {
    const cp = course.checkpoints[index];
    const group = new THREE.Group();
    const material = index === Race.finishIndex(course) ? finishMaterial : inactiveMaterial;
    const ringMesh = new THREE.Mesh(gateGeometry, material);
    const leftPost = new THREE.Mesh(postGeometry, material);
    const rightPost = new THREE.Mesh(postGeometry, material);
    ringMesh.castShadow = false;
    leftPost.castShadow = false;
    rightPost.castShadow = false;
    const half = Race.gateHalfWidth(course);
    ringMesh.scale.setScalar(half);
    leftPost.position.set(-half, 0, 0);
    rightPost.position.set(half, 0, 0);
    group.rotation.y = Race.gateYaw(course, index);
    group.position.set(cp.x, 0, cp.z);
    group.add(ringMesh, leftPost, rightPost);
    group.userData.ring = ringMesh;
    group.userData.leftPost = leftPost;
    group.userData.rightPost = rightPost;
    courseGroup.add(group);
    gateGroups.push(group);
  }

  function rebuildCourseVisuals() {
    clearGateVisuals();
    for (let i = 0; i < course.checkpoints.length; i++) buildGate(i);
  }

  function setGateMaterial(index, active) {
    const group = gateGroups[index];
    if (!group) return;
    const material = index === Race.finishIndex(course) ? finishMaterial : active ? activeMaterial : inactiveMaterial;
    group.userData.ring.material = material;
    group.userData.leftPost.material = material;
    group.userData.rightPost.material = material;
  }

  function updateActiveGate() {
    const next = raceState.phase === 'racing' ? raceState.nextCheckpointIndex : -1;
    if (next === activeGateIndex) return;
    if (activeGateIndex >= 0) setGateMaterial(activeGateIndex, false);
    activeGateIndex = next;
    if (activeGateIndex >= 0) setGateMaterial(activeGateIndex, true);
  }

  function setCourseVisible(visible) {
    courseGroup.visible = Boolean(visible);
  }

  function raceBaselineLocked() {
    return raceState.phase === 'preparing' || raceState.phase === 'countdown' || raceState.phase === 'racing' || raceState.phase === 'paused';
  }

  function setConfigLocked(locked) {
    for (const button of worldButtons) button.disabled = Boolean(locked);
    for (const button of physicsButtons) button.disabled = Boolean(locked);
    for (const button of seaButtonsLocal) button.disabled = Boolean(locked);
  }

  // The player may choose the wave size (src/ui/conditions-runtime.js); otherwise the track's own.
  function raceSeaState() {
    const conditions = root.JETSKI_CONDITIONS;
    return conditions ? conditions.seaStateFor(selectedEvent) : selectedEvent.seaState;
  }

  function normalizeRaceConfig() {
    if (root.V097_WORLD_MODES && typeof root.V097_WORLD_MODES.setMode === 'function') {
      root.V097_WORLD_MODES.setMode(selectedEvent.worldMode);
    }
    if (typeof selectSeaState === 'function') selectSeaState(raceSeaState());
    const hydro = root.JETSKI_PHYSICS && root.JETSKI_PHYSICS.hydroModel;
    if (hydro && typeof hydro.setMode === 'function') hydro.setMode('nine-point-plus');
    if (root.V01052_NATURAL_DISASTERS && typeof root.V01052_NATURAL_DISASTERS.clearEvents === 'function') {
      root.V01052_NATURAL_DISASTERS.clearEvents();
    }
  }

  function coastRuntimeFor(event) {
    if (event.worldMode === 'hawaii-coast') return root.V097_HAWAII_COAST || null;
    if (event.worldMode === 'taiwan-coast') return root.V096_TAIWAN_COAST || null;
    return null;
  }

  function resolvePreparedCourse() {
    if (!selectedEvent.relative) return Progression.buildCourse(selectedEvent);
    const worldApi = root.V097_WORLD_MODES;
    if (!worldApi || worldApi.mode !== selectedEvent.worldMode || worldApi.pendingCoastMode) return null;
    const coastRuntime = coastRuntimeFor(selectedEvent);
    if (!coastRuntime || !coastRuntime.state || !coastRuntime.state.loaded || typeof coastRuntime.findSpawn !== 'function') return null;
    const spawn = coastRuntime.findSpawn(selectedEvent.coastSpawnDistanceM || 220);
    if (!spawn) return null;

    const offset = oceanOffset();
    if (selectedEvent.coastal && CoastRoute && Array.isArray(coastRuntime.state.coastlines)) {
      const fitted = CoastRoute.resolve(selectedEvent.points, coastRuntime.state.coastlines,
        { guardRangeM: coastRuntime.shoreGuardRangeM });
      if (fitted) {
        moveOceanOrigin(offset, fitted.points[0]);
        return Progression.buildCoastCourse(selectedEvent, fitted, { x: offset.x, z: offset.y });
      }
    }

    // No fitted route for this coastline: keep the plain layout straight out from the shore.
    let heading = typeof yaw === 'number' ? yaw : 0;
    const coastApi = root.REAL_WORLD_COAST;
    if (coastApi && typeof coastApi.nearestCoast === 'function' && coastRuntime.state.coastlines) {
      const nearest = coastApi.nearestCoast(spawn, coastRuntime.state.coastlines);
      if (nearest && nearest.waterNormal) heading = Math.atan2(nearest.waterNormal.x, nearest.waterNormal.z);
    }
    moveOceanOrigin(offset, spawn);
    return Progression.buildCourse(selectedEvent, { x: spawn.x - offset.x, z: spawn.z - offset.y }, heading);
  }

  // Coastlines use fixed world coordinates; the craft and the course live in the floating
  // origin's local frame (local = world - offset).
  function oceanOffset() {
    const ocean = root.V093_IRREGULAR_INFINITE_OCEAN;
    return ocean && ocean.worldOffset || { x: 0, y: 0 };
  }

  // A coast route can start far from where the last race ended. Put the local origin beside its
  // start first, because the main loop holds the craft within 310 m of that origin.
  function moveOceanOrigin(offset, start) {
    const ocean = root.V093_IRREGULAR_INFINITE_OCEAN;
    const quantum = ocean && ocean.recenterQuantum || 160;
    offset.x = Math.round(start.x / quantum) * quantum;
    offset.y = Math.round(start.z / quantum) * quantum;
  }

  function snapCameraToCraft() {
    if (typeof camera === 'undefined' || typeof cameraConfig === 'undefined') return;
    const dirX = Math.sin(yaw);
    const dirZ = Math.cos(yaw);
    camera.position.set(
      ski.position.x - dirX * cameraConfig.followDistance,
      ski.position.y + cameraConfig.followHeight,
      ski.position.z - dirZ * cameraConfig.followDistance
    );
    camera.lookAt(
      ski.position.x + dirX * cameraConfig.lookAhead,
      ski.position.y + cameraConfig.lookHeight,
      ski.position.z + dirZ * cameraConfig.lookAhead
    );
  }

  function resetCraftToGrid() {
    clearDrivingControls();
    const start = course.checkpoints[0];
    const next = course.checkpoints[1];
    placeCraft({ x: start.x, z: start.z, yaw: Math.atan2(next.x - start.x, next.z - start.z) }, 0);
  }

  // Puts a rider who missed the next gate back on the lane in front of it. The clock keeps
  // running and the craft starts slowly, so it always costs time.
  function returnToGate() {
    if (raceState.phase !== 'racing' || !raceState.gateMissed) return false;
    let pose = Race.gateApproach(course, raceState.nextCheckpointIndex, RETURN_DISTANCE_M);
    if (!pose) return false;
    if (Math.max(Math.abs(pose.x), Math.abs(pose.z)) > 220) {
      // Outside the area the main loop allows around the local origin: move the origin first.
      const offset = oceanOffset();
      moveOceanOrigin(offset, { x: pose.x + offset.x, z: pose.z + offset.y });
      const sync = root.JETSKI_RACE_ORIGIN_SYNC;
      if (sync && typeof sync.syncFromOceanOffset === 'function') sync.syncFromOceanOffset();
      pose = Race.gateApproach(course, raceState.nextCheckpointIndex, RETURN_DISTANCE_M);
    }
    placeCraft(pose, RETURN_SPEED_MPS);
    raceState.gateMissed = false;
    ridden = null;
    root.dispatchEvent(new CustomEvent('jetski:gate-return', { detail: { index: raceState.nextCheckpointIndex } }));
    return true;
  }

  // A rider who rides on without noticing is taken back; one who is turning round is left alone.
  function ridingAwayFromGate(nowMs) {
    const gate = course.checkpoints[raceState.nextCheckpointIndex];
    const dx = gate.x - ski.position.x, dz = gate.z - ski.position.z;
    const distance = Math.hypot(dx, dz);
    const away = dx * Math.sin(yaw) + dz * Math.cos(yaw) < 0;
    return away && (distance > RETURN_AFTER_M || nowMs - missedAtMs > RETURN_AFTER_MS);
  }

  function placeCraft(pose, startSpeed) {
    ski.position.x = pose.x;
    ski.position.z = pose.z;
    if (typeof yaw !== 'undefined') yaw = pose.yaw;
    if (typeof speed !== 'undefined') speed = startSpeed;
    if (typeof lateralSlip !== 'undefined') lateralSlip = 0;
    if (typeof steeringValue !== 'undefined') steeringValue = 0;
    if (typeof throttleValue !== 'undefined') throttleValue = 0;
    if (typeof verticalVelocity !== 'undefined') verticalVelocity = 0;
    if (typeof airborne !== 'undefined') airborne = false;
    // The planar layer keeps its own momentum and spin; without this a rider put back while
    // turning would swerve off again.
    const planar = root.V0992_PLANAR_3DOF && root.V0992_PLANAR_3DOF.state;
    if (planar) Object.assign(planar, { u: startSpeed, v: 0, r: 0 });
    const t = typeof clock !== 'undefined' ? clock.elapsedTime : 0;
<<<<<<< HEAD
    if (typeof physics !== 'undefined') ski.position.y = getWaveHeight(start.x, start.z, t) + physics.floatClearance;
    // Forget the turn the last race ended in, or the craft keeps turning through the countdown.
    const planar = root.V0992_PLANAR_3DOF && root.V0992_PLANAR_3DOF.state;
    if (planar) planar.u = planar.v = planar.r = 0;
=======
    if (typeof physics !== 'undefined') ski.position.y = getWaveHeight(pose.x, pose.z, t) + physics.floatClearance;
>>>>>>> origin/feature/ride-through-arches
    ski.rotation.y = yaw;
    ski.rotation.x = 0;
    ski.rotation.z = 0;
    snapCameraToCraft();
  }

  function selectEvent(eventId) {
    if (raceBaselineLocked()) return false;
    selectedEvent = Progression.getEvent(eventId);
    course = Progression.buildCourse(selectedEvent, { x: ski.position.x, z: ski.position.z }, typeof yaw === 'number' ? yaw : 0);
    raceState = Race.createRaceState(course);
    clearGateVisuals();
    root.dispatchEvent(new CustomEvent('jetski:race-selected', { detail: { eventId: selectedEvent.id, event: selectedEvent } }));
    return true;
  }

  function beginPreparedRace(nowMs, preparedCourse) {
    stopPreparingTimer();
    course = preparedCourse;
    course.seaState = raceSeaState();
    // Best times and ghosts only compare runs in the waves the track was made with.
    course.recordEligible = course.seaState === selectedEvent.seaState;
    // This course is already in the current floating-origin frame, whatever the origin did
    // while the world mode changed.
    const sync = root.JETSKI_RACE_ORIGIN_SYNC;
    if (sync && typeof sync.rebase === 'function') sync.rebase();
    rebuildCourseVisuals();
    setCourseVisible(true);
    resetCraftToGrid();
    raceState = Race.createRaceState(course);
    raceState.phase = 'countdown';
    countdownEndMs = nowMs + 3200;
    countdownLastValue = null;
    goHideAtMs = 0;
    pauseStartedMs = 0;
    ridden = null;
    activeGateIndex = -1;
    ui.showRaceHud();
    ui.updateHud(raceState);
    ui.setCountdown(3);
    updateActiveGate();
    root.dispatchEvent(new CustomEvent('jetski:race-ready', { detail: { eventId: selectedEvent.id, course } }));
  }

  function stopPreparingTimer() {
    if (preparingTimer !== null) root.clearTimeout(preparingTimer);
    preparingTimer = null;
  }

  function racePreparationFailed() {
    if (raceState.phase !== 'preparing') return;
    showMainMenu();
    const world = root.V097_WORLD_MODES;
    if (world && typeof world.setMode === 'function') world.setMode('open-sea');
    ui.showPreparationNotice();
  }

  function startRace(eventId) {
    stopPreparingTimer();
    ui.clearPreparationNotice();
    if (eventId && !raceBaselineLocked()) selectEvent(eventId);
    ui.root.style.display = '';
    normalizeRaceConfig();
    setConfigLocked(true);
    setCourseVisible(false);
    clearGateVisuals();
    raceState = Race.createRaceState(course);
    raceState.phase = 'preparing';
    preparingStartedMs = performance.now();
    countdownEndMs = 0;
    countdownLastValue = null;
    goHideAtMs = 0;
    ridden = null;
    ui.showRaceHud();
    ui.updateHud(raceState);
    ui.setCountdown(selectedEvent.relative ? 'LOADING' : 'READY');
    if (selectedEvent.relative) preparingTimer = root.setTimeout(racePreparationFailed, PREPARE_TIMEOUT_MS);
    launcher.style.display = 'none';

    const ready = resolvePreparedCourse();
    if (ready) beginPreparedRace(preparingStartedMs, ready);
  }

  function enterFreeRide() {
    clearDrivingControls();
    stopPreparingTimer();
    ui.clearPreparationNotice();
    raceState.phase = 'free-ride';
    setConfigLocked(false);
    setCourseVisible(false);
    ui.root.style.display = 'none';
    launcher.style.display = '';
    root.dispatchEvent(new CustomEvent('jetski:free-ride'));
  }

  function showMainMenu() {
    clearDrivingControls();
    stopPreparingTimer();
    ui.clearPreparationNotice();
    raceState.phase = 'menu';
    setConfigLocked(false);
    setCourseVisible(false);
    ui.root.style.display = '';
    ui.showMenu();
    launcher.style.display = 'none';
    if (typeof speed !== 'undefined') speed = 0;
  }

  function pauseRace() {
    if (raceState.phase !== 'racing') return;
    clearDrivingControls();
    steeringValue = 0;
    raceState.phase = 'paused';
    pauseStartedMs = performance.now();
    ui.showPause();
  }

  function resumeRace() {
    if (raceState.phase !== 'paused') return;
    clearDrivingControls();
    const now = performance.now();
    const pausedFor = Math.max(0, now - pauseStartedMs);
    raceState.raceStartMs += pausedFor;
    raceState.lapStartMs += pausedFor;
    missedAtMs += pausedFor;
    raceState.phase = 'racing';
    pauseStartedMs = 0;
    ui.showRaceHud();
  }

  function finishRace() {
    setConfigLocked(false);
    setCourseVisible(true);
    ui.setCountdown(null);
    ui.showResults(raceState);
    finishTone();
    root.dispatchEvent(new CustomEvent('jetski:race-finished', {
      detail: {
        eventId: selectedEvent.id,
        elapsedMs: raceState.elapsedMs,
        bestLapMs: raceState.bestLapMs,
        seaState: course.seaState,
        recordEligible: course.recordEligible !== false,
        finished: true
      }
    }));
  }

  function updatePreparing(nowMs) {
    if (raceState.phase !== 'preparing') return;
    const ready = resolvePreparedCourse();
    if (ready) {
      beginPreparedRace(nowMs, ready);
      return;
    }
    if (nowMs - preparingStartedMs > PREPARE_TIMEOUT_MS) {
      racePreparationFailed();
    }
  }

  function updateCountdown(nowMs) {
    if (raceState.phase !== 'countdown') return;
    const remaining = countdownEndMs - nowMs;
    if (remaining <= 0) {
      Race.beginRace(raceState, nowMs);
      ui.setCountdown('GO');
      goHideAtMs = nowMs + 650;
      countdownLastValue = 'GO';
      tone(880, 0.22, 0.06, 0);
      updateActiveGate();
      return;
    }
    const value = Math.max(1, Math.ceil(remaining / 1000));
    if (value !== countdownLastValue) {
      countdownLastValue = value;
      ui.setCountdown(value);
      tone(440 + (3 - value) * 70, 0.09, 0.045, 0);
    }
  }

  function updateGateHeights(t) {
    if (!gateGroups.length) return;
    for (let i = 0; i < gateGroups.length; i++) {
      const cp = course.checkpoints[i];
      gateGroups[i].position.y = getWaveHeight(cp.x, cp.z, t);
    }
  }

  function updateRaceProgress(nowMs) {
    if (raceState.phase !== 'racing') return;
    Race.updateRaceClock(raceState, nowMs);
    // The ocean may have moved the origin earlier in this frame: bring the course along first.
    const sync = root.JETSKI_RACE_ORIGIN_SYNC;
    if (sync && typeof sync.syncFromOceanOffset === 'function') sync.syncFromOceanOffset();
    const offset = oceanOffset();
    if (!ridden) ridden = { x: ski.position.x + offset.x, z: ski.position.z + offset.y };
    const targetIndex = raceState.nextCheckpointIndex;
    const result = Race.rideGate(raceState, { x: ridden.x - offset.x, z: ridden.z - offset.y }, ski.position, nowMs, course);
    ridden.x = ski.position.x + offset.x;
    ridden.z = ski.position.z + offset.y;
    if (result.accepted) {
      checkpointTone();
      if (result.event === 'checkpoint') ui.toast(`GATE ${targetIndex} ✓`);
      else if (result.event === 'lap') ui.toast(`LAP ${raceState.lap} / ${raceState.totalLaps}`);
      else if (result.event === 'finish') finishRace();
      updateActiveGate();
    } else if (result.event === 'missed') {
      missedAtMs = nowMs;
      tone(300, 0.16, 0.05, 0);
      tone(220, 0.24, 0.05, 0.12);
      root.dispatchEvent(new CustomEvent('jetski:gate-missed', { detail: { index: targetIndex, side: result.side } }));
    }
    if (raceState.gateMissed && ridingAwayFromGate(nowMs)) returnToGate();
    ui.updateHud(raceState);
  }

  function runtimeUpdate(dt, t) {
    const nowMs = performance.now();
    updatePreparing(nowMs);
    updateGateHeights(t);
    updateCountdown(nowMs);
    if (goHideAtMs && nowMs >= goHideAtMs) {
      ui.setCountdown(null);
      goHideAtMs = 0;
    }
    updateRaceProgress(nowMs);
  }

  function drivingLocked() {
    return raceState.phase === 'menu' || raceState.phase === 'preparing' || raceState.phase === 'countdown' || raceState.phase === 'paused' || raceState.phase === 'finished';
  }

  const previousUpdateJetSki = updateJetSki;
  updateJetSki = function v0115RaceManagedUpdate(dt, t) {
    const locked = drivingLocked();
    const gasBefore = input.gas;
    const brakeBefore = input.brake;
    const leftBefore = input.left;
    const rightBefore = input.right;
    if (locked) {
      input.gas = false;
      input.brake = false;
      input.left = false;
      input.right = false;
    }

    previousUpdateJetSki(dt, t);

    if (locked) {
      speed = 0;
      lateralSlip = 0;
      throttleValue = 0;
    }

    input.gas = gasBefore;
    input.brake = brakeBefore;
    input.left = leftBefore;
    input.right = rightBefore;
    runtimeUpdate(dt, t);
  };

  addEventListener('keydown', event => {
    if ((raceBaselineLocked() || !devTools) && CONFIG_MUTATION_KEYS.has(event.code) && !/^(INPUT|TEXTAREA)$/.test(event.target && event.target.tagName)) {
      event.preventDefault();
      event.stopImmediatePropagation();
    }
  }, true);

  addEventListener('keydown', event => {
    if (event.code === 'KeyR' && returnToGate()) {
      event.preventDefault();
      return;
    }
    if (event.code !== 'Escape') return;
    if (raceState.phase === 'racing') {
      pauseRace();
      event.preventDefault();
    } else if (raceState.phase === 'paused') {
      resumeRace();
      event.preventDefault();
    } else if (raceState.phase === 'free-ride') {
      openFreeOptions();
      event.preventDefault();
    }
  });

  setCourseVisible(false);
  setConfigLocked(false);
  ui.showMenu();

  const versionNode = document.querySelector('#version');
  if (versionNode) versionNode.textContent = VERSION;
  document.title = `Swim Ring Racing ${VERSION}`;

  root.JETSKI_RACE_MANAGER = {
    version: VERSION,
    configMutationKeys: [...CONFIG_MUTATION_KEYS],
    get state() { return raceState; },
    get course() { return course; },
    get selectedEvent() { return selectedEvent; },
    selectEvent,
    startRace,
    enterFreeRide,
    showMainMenu,
    pauseRace,
    resumeRace,
    resetCraftToGrid,
    returnToGate,
    baseOceanReplaced: false,
    hydrodynamicsRewritten: false,
    perFrameConfigAllocationAdded: false
  };
})(typeof window !== 'undefined' ? window : globalThis);

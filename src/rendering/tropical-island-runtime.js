// V0.11.16 Tropical Arcade T2: low-cost tropical island/palm dressing, visual-only.
(function (root) {
  'use strict';

  const Core = root.JETSKI_TROPICAL_ISLAND_CORE;
  const Manager = root.JETSKI_RACE_MANAGER;
  const Models = root.JETSKI_SCENERY_MODELS;
  const THREE = root.THREE;
  if (!Core || !Models || !Models.geometry || !Manager || !THREE || typeof scene === 'undefined') return;
  if (typeof getWaveHeight !== 'function') return;

  const VERSION = Core.VERSION;
  const mobileLike = Math.min(root.innerWidth || 9999, root.innerHeight || 9999) < 620
    || /iPhone|iPad|iPod|Android/i.test((root.navigator && root.navigator.userAgent) || '');
  const maxIslands = mobileLike ? Core.DEFAULTS.maxIslandsMobile : Core.DEFAULTS.maxIslandsDesktop;
  const group = new THREE.Group();
  group.name = 'V01116TropicalIslands';
  scene.add(group);

  // Beach, jungle hill, palms, rocks and a hut in one shared model, one draw call.
  const quality = mobileLike ? 0.7 : 1;
  const islands = new THREE.InstancedMesh(Models.geometry('tropical-island', 'solid', { quality }), Models.material('solid'), maxIslands);
  islands.name = 'V01116TropicalIslandLand';
  islands.castShadow = false;
  islands.receiveShadow = false;
  // Instances move on every rebuild, so the first bounding sphere would be wrong later.
  islands.frustumCulled = false;
  islands.count = 0;
  group.add(islands);
  const frondsPerPalm = quality < 0.9 ? 7 : 9;

  const matrix = new THREE.Matrix4();
  const position = new THREE.Vector3();
  const quaternion = new THREE.Quaternion();
  const scale = new THREE.Vector3();
  const upAxis = new THREE.Vector3(0, 1, 0);
  const placements = [];

  const state = {
    islandCount: 0,
    palmCount: 0,
    frondCount: 0,
    rebuilds: 0,
    visible: false,
    currentEventId: null,
    minCourseClearance: Infinity,
    drawSurfaces: 1,
    visualOnly: true,
    collisionAdded: false,
    physicsWrites: false,
    gameplayWrites: false,
    raceRuleWrites: false,
    realWorldCoastUntouched: true
  };

  function realWorld3DActive() {
    return Boolean(root.V01051_REAL_WORLD_3D
      && root.V01051_REAL_WORLD_3D.state
      && root.V01051_REAL_WORLD_3D.state.active);
  }

  function shouldShow() {
    return Core.shouldShowForEvent(Manager.selectedEvent, realWorld3DActive());
  }

  function rebuild() {
    placements.length = 0;
    const event = Manager.selectedEvent || {};
    state.currentEventId = event.id || null;

    if (!Core.shouldShowForEvent(event, false)) {
      islands.count = 0;
      state.islandCount = 0;
      state.palmCount = 0;
      state.frondCount = 0;
      state.minCourseClearance = Infinity;
      state.rebuilds += 1;
      group.visible = false;
      state.visible = false;
      return;
    }

    const course = Manager.course;
    const nextPlacements = Core.deriveIslandPlacements(course, { maxIslands });
    placements.push(...nextPlacements);
    let minClearance = Infinity;
    const t = typeof clock !== 'undefined' ? clock.elapsedTime : 0;

    placements.forEach((island, i) => {
      minClearance = Math.min(minClearance, island.courseDistance);
      position.set(island.x, getWaveHeight(island.x, island.z, t) - 0.35, island.z);
      quaternion.setFromAxisAngle(upAxis, island.yaw + i * 1.7);
      matrix.compose(position, quaternion, scale.setScalar(island.radius / Models.ISLAND.r));
      islands.setMatrixAt(i, matrix);
    });
    islands.count = placements.length;
    islands.instanceMatrix.needsUpdate = true;
    Models.setLight(0xcfe9f4, 0.05);

    state.islandCount = placements.length;
    state.palmCount = placements.length * Models.ISLAND.palms;
    state.frondCount = state.palmCount * frondsPerPalm;
    state.minCourseClearance = minClearance;
    state.rebuilds += 1;
    group.visible = shouldShow() && placements.length > 0;
    state.visible = group.visible;
  }

  function refreshVisibility() {
    const visible = shouldShow() && placements.length > 0;
    if (group.visible !== visible) group.visible = visible;
    state.visible = visible;
  }

  root.addEventListener('jetski:race-ready', rebuild);
  root.addEventListener('jetski:race-origin-shift', rebuild);
  root.addEventListener('jetski:race-selected', () => {
    group.visible = false;
    state.visible = false;
  });

  let lastVisibilityCheck = 0;
  function tick(now) {
    if (now - lastVisibilityCheck >= 500) {
      refreshVisibility();
      lastVisibilityCheck = now;
    }
    if (group.visible) Models.setTime(now / 1000);
    root.requestAnimationFrame(tick);
  }
  root.requestAnimationFrame(tick);

  const phase = Manager.state && Manager.state.phase;
  if (phase === 'countdown' || phase === 'racing' || phase === 'paused') rebuild();
  else group.visible = false;

  root.JETSKI_TROPICAL_ISLANDS = {
    version: VERSION,
    state,
    group,
    placements,
    rebuild,
    refreshVisibility,
    visualOnly: true,
    collisionAdded: false,
    physicsUntouched: true,
    gameplayUntouched: true,
    realWorldCoastUntouched: true,
    google3DRespected: true,
    instancedDressing: true,
    palmFrondGeometry: true
  };
})(typeof window !== 'undefined' ? window : globalThis);

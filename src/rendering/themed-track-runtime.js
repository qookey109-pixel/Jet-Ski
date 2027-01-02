// V0.11.16 T17 themed-track scenery runtime: harbor, jungle, volcano, sunset, glacier.
// Visual-only instanced dressing. One InstancedMesh per model, kind and variant, all sharing the
// three scenery materials; rebuilt on race-ready and moved with the floating origin.
(function (root) {
  'use strict';

  const Core = root.JETSKI_THEMED_TRACK_CORE;
  const Manager = root.JETSKI_RACE_MANAGER;
  const Models = root.JETSKI_SCENERY_MODELS;
  const THREE = root.THREE;
  if (!Core || !Models || !Models.geometry || !Manager || !THREE || typeof scene === 'undefined') return;
  if (typeof getWaveHeight !== 'function') return;

  const VERSION = Core.VERSION;
  const mobileLike = Math.min(root.innerWidth || 9999, root.innerHeight || 9999) < 620
    || /iPhone|iPad|iPod|Android/i.test((root.navigator && root.navigator.userAgent) || '');

  const group = new THREE.Group();
  group.name = 'V01116ThemedTrackScenery';
  group.visible = false;
  scene.add(group);

  const matrix = new THREE.Matrix4();
  const position = new THREE.Vector3();
  const quaternion = new THREE.Quaternion();
  const scale = new THREE.Vector3();
  const upAxis = new THREE.Vector3(0, 1, 0);

  let meshes = [];
  let floating = [];

  const state = {
    themeId: null,
    currentEventId: null,
    propCount: 0,
    instanceCount: 0,
    drawMeshes: 0,
    minCourseClearance: Infinity,
    rebuilds: 0,
    visible: false,
    mobileBudget: mobileLike,
    visualOnly: true,
    collisionAdded: false,
    physicsWrites: false,
    gameplayWrites: false,
    raceRuleWrites: false,
    externalAssets: false
  };

  function realWorld3DActive() {
    return Boolean(root.V01051_REAL_WORLD_3D && root.V01051_REAL_WORLD_3D.state && root.V01051_REAL_WORLD_3D.state.active);
  }

  function shouldShow() {
    // Scenery belongs to the track it was built for: nothing of the last track may show while
    // the next one is still loading.
    const event = Manager.selectedEvent;
    return Boolean(event) && state.currentEventId === event.id && Core.shouldShowForEvent(event, realWorld3DActive());
  }

  function budgetScale() {
    const q = root.JETSKI_QUALITY && root.JETSKI_QUALITY.state;
    const level = (q && q.appliedLevel) || 'high';
    return level === 'low' ? 0.6 : level === 'medium' ? 0.8 : 1;
  }

  function disposeMeshes() {
    for (const mesh of meshes) {
      // Geometry and materials are shared and stay; only the instance buffer goes.
      group.remove(mesh);
      if (typeof mesh.dispose === 'function') mesh.dispose();
    }
    meshes = [];
    floating = [];
  }

  function setInstance(mesh, index, placement, baseY) {
    position.set(placement.x, baseY, placement.z);
    quaternion.setFromAxisAngle(upAxis, placement.yaw);
    matrix.compose(position, quaternion, scale.setScalar(placement.scale));
    mesh.setMatrixAt(index, matrix);
  }

  function hide() {
    group.visible = false;
    state.visible = false;
  }

  function rebuild() {
    const event = Manager.selectedEvent || {};
    const theme = Core.themeFor(event);
    state.currentEventId = event.id || null;
    disposeMeshes();
    group.position.set(0, 0, 0);
    state.rebuilds += 1;
    if (!theme || !Core.shouldShowForEvent(event, false)) {
      state.themeId = null;
      state.propCount = state.instanceCount = state.drawMeshes = 0;
      state.minCourseClearance = Infinity;
      hide();
      return;
    }

    const course = Manager.course;
    const layout = Core.derivePlacements(event, course, { mobile: mobileLike, budgetScale: budgetScale() });
    const t = typeof clock !== 'undefined' ? clock.elapsedTime : 0;
    let props = 0, instances = 0, minClearance = Infinity;

    for (const entry of layout) {
      const placements = entry.placements;
      if (!placements.length) continue;
      props += placements.length;
      const sink = entry.prop.sink || 0;
      // Land stands at sea level; boats, ice and buoys ride the waves (see ride).
      const baseYs = placements.map(p => Number.isFinite(p.baseY) ? p.baseY : (entry.prop.float ? getWaveHeight(p.x, p.z, t) : 0) - sink);
      for (const p of placements) if (!p.over) minClearance = Math.min(minClearance, p.courseDistance - p.radius);

      for (const partSpec of entry.prop.parts) {
        const own = placements.map((_, i) => i).filter(i => i % entry.prop.variants === partSpec.variant);
        const geometry = own.length && Models.geometry(partSpec.model, partSpec.kind, {
          variant: partSpec.variant, quality: (mobileLike ? 0.7 : 1) * (entry.prop.lod || 1)
        });
        if (!geometry) continue;
        const mesh = new THREE.InstancedMesh(geometry, Models.material(partSpec.kind), own.length);
        mesh.name = `V01116Themed_${theme.id}_${entry.prop.id}`;
        mesh.castShadow = false;
        mesh.receiveShadow = false;
        mesh.frustumCulled = false;
        if (partSpec.kind === 'mist') mesh.renderOrder = 4;
        // For solid-runtime.js: lava and smoke lie on the rock; floating props carry the water with them.
        mesh.userData.solid = partSpec.kind === 'solid' && !entry.prop.passThrough;
        mesh.userData.floatSink = entry.prop.float ? sink : null;
        own.forEach((i, k) => setInstance(mesh, k, placements[i], baseYs[i]));
        mesh.instanceMatrix.needsUpdate = true;
        group.add(mesh);
        meshes.push(mesh);
        if (entry.prop.float) floating.push({ mesh, sink, spots: own.map(i => placements[i]) });
        instances += own.length;
      }
    }

    Models.setLight(theme.sky, theme.lit);
    state.themeId = theme.id;
    state.propCount = props;
    state.instanceCount = instances;
    state.drawMeshes = meshes.length;
    state.minCourseClearance = minClearance;
    group.visible = shouldShow() && meshes.length > 0;
    state.visible = group.visible;
  }

  // Only the height of each instance changes: one wave lookup (under a microsecond) per prop.
  function ride() {
    const t = typeof clock !== 'undefined' ? clock.elapsedTime : 0;
    for (const { mesh, sink, spots } of floating) {
      const array = mesh.instanceMatrix.array;
      for (let i = 0; i < spots.length; i++) {
        array[i * 16 + 13] = getWaveHeight(spots[i].x + group.position.x, spots[i].z + group.position.z, t) - sink;
      }
      mesh.instanceMatrix.needsUpdate = true;
    }
  }

  root.addEventListener('jetski:race-ready', rebuild);
  // Scenery does not change when the floating origin moves, and a long route crosses it many
  // times: slide the finished group instead of rebuilding meshes and shaders mid-race.
  root.addEventListener('jetski:race-origin-shift', event => {
    const shift = event && event.detail || {};
    group.position.x -= Number(shift.shiftX) || 0;
    group.position.z -= Number(shift.shiftZ) || 0;
  });
  root.addEventListener('jetski:race-selected', hide);

  let lastVisibilityCheck = 0;
  function tick(now) {
    if (now - lastVisibilityCheck >= 500) {
      const visible = shouldShow() && meshes.length > 0;
      if (group.visible !== visible) group.visible = visible;
      state.visible = visible;
      lastVisibilityCheck = now;
    }
    // One uniform moves the lava, smoke, spray and lamps.
    if (group.visible) {
      Models.setTime(now / 1000);
      ride();
    }
    root.requestAnimationFrame(tick);
  }
  root.requestAnimationFrame(tick);

  const phase = Manager.state && Manager.state.phase;
  if (phase === 'countdown' || phase === 'racing' || phase === 'paused') rebuild();

  root.JETSKI_THEMED_TRACKS = {
    version: VERSION,
    state,
    group,
    rebuild,
    get meshes() { return meshes.slice(); },
    visualOnly: true,
    collisionAdded: false,
    physicsUntouched: true,
    gameplayUntouched: true,
    externalAssets: false
  };
})(typeof window !== 'undefined' ? window : globalThis);

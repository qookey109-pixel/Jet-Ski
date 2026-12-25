// V0.11.16 T17 themed-track scenery runtime: harbor, jungle, volcano, sunset, glacier.
// Visual-only instanced dressing built from Three.js primitives. One InstancedMesh per
// prop part; rebuilt on race-ready and moved with the floating origin.
(function (root) {
  'use strict';

  const Core = root.JETSKI_THEMED_TRACK_CORE;
  const Manager = root.JETSKI_RACE_MANAGER;
  const THREE = root.THREE;
  if (!Core || !Manager || !THREE || typeof scene === 'undefined') return;
  if (typeof getWaveHeight !== 'function') return;

  const VERSION = Core.VERSION;
  const mobileLike = Math.min(root.innerWidth || 9999, root.innerHeight || 9999) < 620
    || /iPhone|iPad|iPod|Android/i.test((root.navigator && root.navigator.userAgent) || '');

  const group = new THREE.Group();
  group.name = 'V01116ThemedTrackScenery';
  group.visible = false;
  scene.add(group);

  // Shared unit primitives (1 m footprint); never disposed.
  const archGeometry = new THREE.TorusGeometry(1, 0.28, 8, 18, Math.PI);
  const geometries = {
    box: new THREE.BoxGeometry(1, 1, 1),
    cylinder: new THREE.CylinderGeometry(0.5, 0.5, 1, 12, 1),
    cone: new THREE.ConeGeometry(0.5, 1, 12, 1),
    sphere: new THREE.SphereGeometry(0.5, 10, 7),
    ico: new THREE.IcosahedronGeometry(0.5, 0),
    arch: archGeometry
  };
  const segmentGeometries = {};
  function geometryFor(partSpec) {
    if (!partSpec.segments) return geometries[partSpec.shape] || geometries.box;
    const key = partSpec.shape + ':' + partSpec.segments;
    if (!segmentGeometries[key]) {
      segmentGeometries[key] = partSpec.shape === 'cone'
        ? new THREE.ConeGeometry(0.5, 1, partSpec.segments, 1)
        : new THREE.CylinderGeometry(0.5, 0.5, 1, partSpec.segments, 1);
    }
    return segmentGeometries[key];
  }

  const matrix = new THREE.Matrix4();
  const position = new THREE.Vector3();
  const quaternion = new THREE.Quaternion();
  const scale = new THREE.Vector3();
  const euler = new THREE.Euler();

  let meshes = [];
  let animated = [];
  let smoke = [];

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
      group.remove(mesh);
      mesh.material.dispose();
      if (typeof mesh.dispose === 'function') mesh.dispose();
    }
    meshes = [];
    animated = [];
    smoke = [];
  }

  function materialFor(partSpec) {
    const opacity = Number.isFinite(partSpec.opacity) ? partSpec.opacity : 1;
    const material = new THREE.MeshStandardMaterial({
      color: partSpec.color,
      emissive: partSpec.emissive || 0x000000,
      emissiveIntensity: Number.isFinite(partSpec.emissiveIntensity) ? partSpec.emissiveIntensity : 1,
      roughness: 0.88,
      metalness: 0,
      flatShading: true,
      transparent: opacity < 1,
      opacity,
      depthWrite: opacity >= 1,
      side: partSpec.shape === 'arch' ? THREE.DoubleSide : THREE.FrontSide
    });
    material.userData.baseEmissive = material.emissiveIntensity;
    material.userData.baseOpacity = opacity;
    return material;
  }

  function composePart(mesh, index, placement, partSpec, baseY, rise) {
    const s = placement.scale;
    const cos = Math.cos(placement.yaw), sin = Math.sin(placement.yaw);
    const lx = partSpec.pos[0] * s, lz = partSpec.pos[2] * s;
    position.set(
      placement.x + lx * cos + lz * sin,
      baseY + partSpec.pos[1] * s + (rise || 0),
      placement.z - lx * sin + lz * cos
    );
    euler.set(partSpec.rot[0], placement.yaw + partSpec.rot[1], partSpec.rot[2], 'YXZ');
    quaternion.setFromEuler(euler);
    const grow = rise ? 1 + rise / 60 : 1;
    scale.set(partSpec.size[0] * s * grow, partSpec.size[1] * s * grow, partSpec.size[2] * s * grow);
    matrix.compose(position, quaternion, scale);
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
      const sink = Number.isFinite(entry.prop.sink) ? entry.prop.sink : 0.8;
      const baseYs = placements.map(p => Number.isFinite(p.baseY) ? p.baseY : getWaveHeight(p.x, p.z, t) - sink);
      for (const p of placements) if (!p.over) minClearance = Math.min(minClearance, p.courseDistance - p.radius);

      for (const partSpec of entry.prop.parts) {
        const mesh = new THREE.InstancedMesh(geometryFor(partSpec), materialFor(partSpec), placements.length);
        mesh.name = `V01116Themed_${theme.id}_${entry.prop.id}`;
        mesh.castShadow = false;
        mesh.receiveShadow = false;
        mesh.frustumCulled = false;
        if (partSpec.opacity < 1) mesh.renderOrder = 4;
        for (let i = 0; i < placements.length; i++) composePart(mesh, i, placements[i], partSpec, baseYs[i], 0);
        mesh.instanceMatrix.needsUpdate = true;
        group.add(mesh);
        meshes.push(mesh);
        instances += placements.length;
        if (partSpec.animate === 'smoke') smoke.push({ mesh, partSpec, placements, baseYs, phase: smoke.length * 0.37 });
        else if (partSpec.animate) animated.push({ mesh, partSpec });
      }
    }

    state.themeId = theme.id;
    state.propCount = props;
    state.instanceCount = instances;
    state.drawMeshes = meshes.length;
    state.minCourseClearance = minClearance;
    group.visible = shouldShow() && meshes.length > 0;
    state.visible = group.visible;
  }

  function animate(seconds) {
    for (const item of animated) {
      const m = item.mesh.material;
      const kind = item.partSpec.animate;
      if (kind === 'pulse') m.emissiveIntensity = m.userData.baseEmissive * (0.72 + 0.28 * Math.sin(seconds * 2.4));
      else if (kind === 'blink') m.emissiveIntensity = (seconds % 1.6) < 0.8 ? m.userData.baseEmissive : 0.05;
      else if (kind === 'shimmer') m.opacity = m.userData.baseOpacity * (0.86 + 0.14 * Math.sin(seconds * 7.0));
    }
    for (const item of smoke) {
      const cycle = (seconds * 0.12 + item.phase) % 1;
      const rise = cycle * 18;
      for (let i = 0; i < item.placements.length; i++) composePart(item.mesh, i, item.placements[i], item.partSpec, item.baseYs[i], rise);
      item.mesh.instanceMatrix.needsUpdate = true;
      item.mesh.material.opacity = item.mesh.material.userData.baseOpacity * (1 - cycle * 0.6);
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
  let lastAnimate = 0;
  function tick(now) {
    if (now - lastVisibilityCheck >= 500) {
      const visible = shouldShow() && meshes.length > 0;
      if (group.visible !== visible) group.visible = visible;
      state.visible = visible;
      lastVisibilityCheck = now;
    }
    // Small fixed cost: a few material uniforms and at most three smoke instances.
    if (group.visible && now - lastAnimate >= 50) {
      animate(now / 1000);
      lastAnimate = now;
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

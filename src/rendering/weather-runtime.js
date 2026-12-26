// Rain, snow and lightning for the weather the player chose. Picture only: reads the camera and
// the sea, never writes physics, rivals or race state. Falling drops are one draw call whose
// motion is computed on the graphics chip; nothing is created until a weather needs it.
(function (root) {
  'use strict';

  const Core = root.JETSKI_CONDITIONS_CORE;
  const THREE = root.THREE;
  if (!Core || !THREE || typeof scene === 'undefined' || typeof camera === 'undefined' || typeof updateCamera !== 'function') return;

  const mobileLike = Math.min(root.innerWidth, root.innerHeight) < 620
    || /iPhone|iPad|iPod|Android/i.test((root.navigator && root.navigator.userAgent) || '');
  // The sea's mirror camera only sees layer 0, so drops are not drawn a second time there.
  const WEATHER_LAYER = 1;
  // Side divides the 160 m floating-origin step, so a recentre does not shift the pattern.
  const BOX = new THREE.Vector3(40, 24, 40);
  const SPLASHES = mobileLike ? 40 : 80;
  const SPLASH_LIFE_S = 0.42;

  const state = { weather: 'clear', drops: 0, strikes: 0, flash: 0, flashEnabled: true };
  const atmosphere = root.V092_XORXOR_PASS;
  const skyUniforms = atmosphere && atmosphere.sky.material.uniforms;
  const waterUniforms = atmosphere && atmosphere.waterUniforms;
  const hemi = scene.children.find(child => child && child.isHemisphereLight);
  let weather = Core.WEATHER_BY_ID.clear;
  let drops = null, splashes = null, bolt = null;
  let time = 0;

  // ------------------------------------------------------- rain and snow ----
  function quad() {
    const geometry = new THREE.InstancedBufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
    geometry.setIndex([0, 1, 2, 0, 2, 3]);
    return geometry;
  }

  function addWeatherMesh(geometry, material, name, order) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = name;
    mesh.frustumCulled = false;
    mesh.castShadow = mesh.receiveShadow = false;
    mesh.renderOrder = order;
    mesh.layers.set(WEATHER_LAYER);
    mesh.visible = false;
    scene.add(mesh);
    return mesh;
  }

  function buildDrops() {
    const geometry = quad();
    const seeds = new Float32Array(Core.MAX_DROPS * 4);
    for (let i = 0; i < seeds.length; i++) seeds[i] = Math.random();
    geometry.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seeds, 4));
    const material = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: {
        uTime: { value: 0 }, uBox: { value: BOX }, uFall: { value: 20 }, uWind: { value: new THREE.Vector2() },
        uSway: { value: 0 }, uSize: { value: 0.01 }, uExposure: { value: 0.02 }, uOpacity: { value: 0.4 },
        uColor: { value: new THREE.Color() }, uCraftVelocity: { value: new THREE.Vector3() }, uResolution: { value: new THREE.Vector2(1, 1) }
      },
      vertexShader: `
        precision highp float;
        attribute vec4 aSeed;
        uniform float uTime, uFall, uSway, uSize, uExposure, uOpacity;
        uniform vec2 uWind, uResolution;
        uniform vec3 uBox, uCraftVelocity;
        varying vec3 vShape;
        varying float vAlpha;
        void main() {
          // A box of drops that wraps around a point ahead of the camera.
          vec3 ahead = -vec3(viewMatrix[0][2], 0.0, viewMatrix[2][2]);
          // Every third drop falls in a box twice as wide, which gives the rain depth.
          vec3 box = uBox * vec3(1.0 + step(0.67, aSeed.w), 1.0, 1.0 + step(0.67, aSeed.w));
          vec3 center = cameraPosition + ahead * box.x * 0.38;
          float pace = 0.8 + 0.4 * aSeed.w;
          vec3 velocity = vec3(uWind.x, -uFall, uWind.y) * pace;
          vec3 p = aSeed.xyz * box + velocity * uTime;
          p.xz += uSway * sin(uTime * (0.9 + aSeed.w) + aSeed.xy * 40.0);
          p = center + mod(p - center, box) - 0.5 * box;
          // The streak is the path the drop took past the moving rider.
          vec4 head = projectionMatrix * viewMatrix * vec4(p, 1.0);
          vec4 tail = projectionMatrix * viewMatrix * vec4(p - (velocity - uCraftVelocity) * uExposure, 1.0);
          if (head.w < 0.7 || tail.w < 0.7) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
          vec2 a = head.xy / head.w * uResolution * 0.5;
          vec2 b = tail.xy / tail.w * uResolution * 0.5;
          vec2 along = b - a;
          float len = length(along);
          along = len > 0.001 ? along / len : vec2(0.0, 1.0);
          float wanted = uSize * uResolution.y * projectionMatrix[1][1] * 0.5 / head.w;
          float halfWidth = clamp(wanted, 0.75, 9.0);
          float end = step(0.0, position.y);
          vec2 at = mix(a, b, end) + (vec2(-along.y, along.x) * position.x + along * position.y) * halfWidth;
          vShape = vec3(position.x, mix(-1.0, len / halfWidth + 1.0, end), len / halfWidth);
          float edge = length((p.xz - center.xz) / box.xz);
          vAlpha = uOpacity * sqrt(min(1.0, wanted / halfWidth)) * smoothstep(0.8, 3.2, head.w) * (1.0 - smoothstep(0.38, 0.5, edge));
          gl_Position = vec4(at / (uResolution * 0.5), head.z / head.w, 1.0);
        }`,
      fragmentShader: `
        precision mediump float;
        uniform vec3 uColor;
        varying vec3 vShape;
        varying float vAlpha;
        void main() {
          float past = vShape.y < 0.0 ? -vShape.y : max(0.0, vShape.y - vShape.z);
          float r = length(vec2(vShape.x, past));
          float fade = 1.0 - 0.65 * clamp(vShape.y / max(vShape.z, 1.0), 0.0, 1.0);
          gl_FragColor = vec4(uColor, (1.0 - smoothstep(0.35, 1.0, r)) * vAlpha * fade);
        }`
    });
    return addWeatherMesh(geometry, material, 'JetWeatherDrops', 12);
  }

  // Short-lived splashes where rain meets the sea near the rider.
  function buildSplashes() {
    const geometry = quad();
    const data = new Float32Array(SPLASHES * 4);
    for (let i = 0; i < SPLASHES; i++) data[i * 4 + 3] = -10;
    const attribute = new THREE.InstancedBufferAttribute(data, 4);
    attribute.setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute('aDrop', attribute);
    geometry.instanceCount = SPLASHES;
    const material = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { uTime: { value: 0 }, uLife: { value: SPLASH_LIFE_S } },
      vertexShader: `
        precision highp float;
        attribute vec4 aDrop;
        uniform float uTime, uLife;
        varying vec2 vUv;
        varying float vAge;
        void main() {
          vAge = (uTime - aDrop.w) / uLife;
          vUv = position.xy;
          vec4 view = viewMatrix * vec4(aDrop.xyz, 1.0);
          view.xy += vec2(position.x * 0.42, position.y * 0.2 + 0.14);
          view.z += 0.35;
          gl_Position = vAge < 0.0 || vAge > 1.0 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * view;
        }`,
      fragmentShader: `
        precision mediump float;
        varying vec2 vUv;
        varying float vAge;
        void main() {
          vec2 ring = (vUv - vec2(0.0, -0.55)) / vec2(0.22 + 0.72 * vAge, 0.10 + 0.32 * vAge);
          float a = (1.0 - smoothstep(0.0, 0.34, abs(length(ring) - 0.82)));
          // The little jet that jumps up from the middle of the ring.
          float top = -0.5 + 5.2 * vAge * (1.0 - vAge);
          a = max(a, (1.0 - smoothstep(0.03, 0.10, abs(vUv.x))) * step(-0.6, vUv.y) * (1.0 - smoothstep(top - 0.25, top, vUv.y)));
          gl_FragColor = vec4(0.93, 0.98, 1.0, a * (1.0 - vAge) * 0.62);
        }`
    });
    return addWeatherMesh(geometry, material, 'JetWeatherSplashes', 11);
  }

  let splashCursor = 0, splashDebt = 0;
  function updateSplashes(dt, seaTime) {
    const attribute = splashes.geometry.attributes.aDrop;
    splashDebt = Math.min(6, splashDebt + SPLASHES * weather.splash / SPLASH_LIFE_S * dt);
    if (splashDebt < 1) return;
    camera.getWorldDirection(look);
    const heading = Math.atan2(look.x, look.z);
    while (splashDebt >= 1) {
      splashDebt -= 1;
      const distance = 5 + 24 * Math.random();
      const angle = heading + (Math.random() - 0.5) * 1.7;
      const x = camera.position.x + Math.sin(angle) * distance;
      const z = camera.position.z + Math.cos(angle) * distance;
      attribute.setXYZW(splashCursor, x, getWaveHeight(x, z, seaTime), z, time);
      splashCursor = (splashCursor + 1) % SPLASHES;
    }
    attribute.needsUpdate = true;
  }

  // ------------------------------------------------------------ lightning ----
  const BOLT_POINTS = 14;
  const BOLT_QUADS = (BOLT_POINTS - 1) + 3 * 5;
  const look = new THREE.Vector3();
  let nextStrikeS = 4, strikeAgeS = Infinity;

  function buildBolt() {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(BOLT_QUADS * 12), 3));
    geometry.setAttribute('aSide', new THREE.BufferAttribute(new Float32Array(BOLT_QUADS * 4), 1));
    const index = [];
    for (let i = 0; i < BOLT_QUADS; i++) {
      const v = i * 4;
      index.push(v, v + 1, v + 2, v + 1, v + 3, v + 2);
      geometry.attributes.aSide.array.set([-1, 1, -1, 1], v);
    }
    geometry.setIndex(index);
    const material = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      uniforms: { uLight: { value: 0 } },
      vertexShader: `
        attribute float aSide;
        varying float vSide;
        void main() { vSide = aSide; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `
        precision mediump float;
        uniform float uLight;
        varying float vSide;
        void main() {
          float d = abs(vSide);
          float core = 1.0 - smoothstep(0.08, 0.24, d);
          float glow = pow(1.0 - d, 2.5) * 0.42;
          gl_FragColor = vec4(mix(vec3(0.55, 0.68, 1.0), vec3(1.0), core), (core + glow) * uLight);
        }`
    });
    return addWeatherMesh(geometry, material, 'JetWeatherLightning', 10);
  }

  // A new jagged path, 380 to 620 m away and roughly ahead, facing the camera.
  function strike() {
    if (!bolt) bolt = buildBolt();
    camera.getWorldDirection(look);
    const heading = Math.atan2(look.x, look.z) + (Math.random() - 0.5) * 1.1;
    const distance = 380 + Math.random() * 240;
    bolt.position.set(camera.position.x + Math.sin(heading) * distance, 0, camera.position.z + Math.cos(heading) * distance);
    bolt.rotation.y = heading;
    const top = distance * 0.52;
    const positions = bolt.geometry.attributes.position.array;
    let quadIndex = 0;
    function segment(x0, y0, x1, y1, w0, w1) {
      const length = Math.hypot(x1 - x0, y1 - y0) || 1;
      const nx = -(y1 - y0) / length, ny = (x1 - x0) / length;
      positions.set([x0 - nx * w0, y0 - ny * w0, 0, x0 + nx * w0, y0 + ny * w0, 0,
        x1 - nx * w1, y1 - ny * w1, 0, x1 + nx * w1, y1 + ny * w1, 0], quadIndex * 12);
      quadIndex += 1;
    }
    const path = [];
    let x = (Math.random() - 0.5) * 40;
    for (let i = 0; i < BOLT_POINTS; i++) {
      path.push([x, top * (1 - i / (BOLT_POINTS - 1))]);
      x += (Math.random() - 0.5) * top * 0.13;
    }
    const width = distance * 0.02;
    for (let i = 1; i < BOLT_POINTS; i++) segment(...path[i - 1], ...path[i], width * (1.05 - i * 0.03), width * (1.02 - i * 0.03));
    for (let b = 0; b < 3; b++) {
      let [bx, by] = path[2 + b * 3];
      const side = Math.random() < 0.5 ? -1 : 1;
      for (let i = 0; i < 5; i++) {
        const nx = bx + side * top * (0.025 + Math.random() * 0.05), ny = by - top * (0.02 + Math.random() * 0.05);
        segment(bx, by, nx, ny, width * (0.62 - i * 0.1), width * (0.52 - i * 0.1));
        bx = nx; by = ny;
      }
    }
    bolt.geometry.attributes.position.needsUpdate = true;
    if (skyUniforms) skyUniforms.uFlashDir.value.set(Math.sin(heading), 0.3, Math.cos(heading)).normalize();
    strikeAgeS = 0;
    state.strikes += 1;
    root.dispatchEvent(new CustomEvent('jetski:lightning', { detail: { distanceM: distance, thunderDelayS: distance / 340 } }));
  }

  let hemiBoost = 0;
  function updateLightning(dt) {
    strikeAgeS += dt;
    if (weather.lightning) {
      nextStrikeS -= dt;
      if (nextStrikeS <= 0) {
        strike();
        nextStrikeS = Core.STRIKE_GAP_S[0] + Math.random() * (Core.STRIKE_GAP_S[1] - Core.STRIKE_GAP_S[0]);
      }
    }
    const light = Core.flashLevel(strikeAgeS);
    if (bolt) {
      bolt.visible = light > 0;
      bolt.material.uniforms.uLight.value = light * 0.95;
    }
    state.flash = state.flashEnabled ? light * Core.FLASH_PEAK : 0;
    if (skyUniforms) skyUniforms.uFlash.value = state.flash;
    const boost = state.flash * 1.2;
    if (hemi && boost !== hemiBoost) hemi.intensity = Math.max(0, hemi.intensity + boost - hemiBoost);
    hemiBoost = boost;
  }

  // ------------------------------------------------------------------ run ----
  function qualityLevel() {
    const quality = root.JETSKI_QUALITY && root.JETSKI_QUALITY.state;
    return quality && quality.appliedLevel || 'medium';
  }

  function setWeather(id) {
    const next = Core.WEATHER_BY_ID[id] || Core.WEATHER_BY_ID.clear;
    if (next === weather) return;
    if (next.lightning && !weather.lightning) nextStrikeS = 2.5;
    weather = next;
    state.weather = next.id;
    if (next.drops && !drops) {
      drops = buildDrops();
      camera.layers.enable(WEATHER_LAYER);
    }
    if (next.splash && !splashes) splashes = buildSplashes();
    if (drops) drops.visible = Boolean(next.drops);
    if (splashes) splashes.visible = Boolean(next.splash);
    if (!next.drops) { state.drops = 0; return; }
    const u = drops.material.uniforms, d = next.drops;
    u.uFall.value = d.fall;
    u.uWind.value.set(d.wind[0], d.wind[1]);
    u.uSway.value = d.sway;
    u.uSize.value = d.size;
    u.uExposure.value = d.exposure;
    u.uOpacity.value = d.opacity;
    u.uColor.value.setRGB((d.color >> 16 & 255) / 255, (d.color >> 8 & 255) / 255, (d.color & 255) / 255);
  }

  let overcast = 0;
  function update(dt) {
    time += dt;
    const target = weather.overcast || 0;
    overcast += (target - overcast) * (1 - Math.exp(-1.8 * dt));
    if (skyUniforms) skyUniforms.uOvercast.value = overcast < 0.002 && !target ? 0 : overcast;
    if (weather.drops) {
      const u = drops.material.uniforms;
      state.drops = drops.geometry.instanceCount = Core.dropCount(weather.id, qualityLevel(), mobileLike);
      u.uTime.value = time;
      u.uCraftVelocity.value.set(Math.sin(yaw) * speed, 0, Math.cos(yaw) * speed);
      renderer.getDrawingBufferSize(u.uResolution.value);
    }
    if (weather.splash) {
      splashes.material.uniforms.uTime.value = time;
      updateSplashes(dt, clock.elapsedTime);
      // Raindrops roughen the sea's fine ripples; the swell the craft rides is untouched.
      if (waterUniforms) waterUniforms.distortionScale.value *= 1 + 0.45 * weather.splash;
    }
    if (weather.lightning || strikeAgeS < 2) updateLightning(dt);
  }

  const previousUpdateCamera = updateCamera;
  updateCamera = function weatherCamera(dt) {
    previousUpdateCamera(dt);
    update(dt);
  };

  root.JETSKI_WEATHER = {
    version: Core.VERSION,
    state,
    setWeather,
    setFlash(enabled) { state.flashEnabled = Boolean(enabled); },
    // Called by art-direction-runtime.js for the colours it eases towards.
    profileFor(base) { return Core.weatherProfile(base, state.weather); },
    strike,
    visualOnly: true,
    physicsUntouched: true
  };
})(typeof window !== 'undefined' ? window : globalThis);

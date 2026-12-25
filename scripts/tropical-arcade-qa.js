'use strict';

const fs = require('fs');
const path = require('path');
const { webkit } = require('playwright');
const { startStaticServer } = require('./static-server.js');

const ROOT = path.resolve(__dirname, '..');
const DIST = path.join(ROOT, 'dist');
const OUT = path.join(ROOT, 'artifacts', 'tropical-arcade-qa');
const PORT = Number(process.env.TROPICAL_ARCADE_QA_PORT) || 4195;
const BASE = `http://127.0.0.1:${PORT}/`;

function assert(value, message) {
  if (!value) throw new Error(message);
}

async function preparePage(context, viewport) {
  const page = await context.newPage();
  if (viewport) await page.setViewportSize(viewport);
  await page.goto(BASE, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.waitForFunction(() => Boolean(
    window.JETSKI_RELEASE && window.JETSKI_RELEASE.version === 'V0.11.16' &&
    window.JETSKI_RACE_MANAGER && window.JETSKI_TROPICAL_ARCADE && window.JETSKI_TROPICAL_ARCADE_CORE &&
    window.JETSKI_TROPICAL_ISLANDS && window.JETSKI_TROPICAL_ISLAND_CORE &&
    window.JETSKI_TROPICAL_POLISH && window.JETSKI_TROPICAL_POLISH_CORE &&
    window.JETSKI_ARCADE_FEEDBACK && window.JETSKI_ARCADE_FEEDBACK_CORE &&
    window.JETSKI_ROUTE_LANDMARKS && window.JETSKI_ROUTE_LANDMARK_CORE &&
    window.JETSKI_RACE_AI
  ), null, { timeout: 30000 });
  return page;
}

async function startOpenSeaRace(page) {
  await page.evaluate(() => {
    try {
      localStorage.setItem('swimRing.onboarding.v01112', JSON.stringify({ version: 1, seen: true, opens: 0 }));
    } catch (_) {}
    window.JETSKI_RACE_MANAGER.selectEvent('open-sea-circuit');
    window.JETSKI_RACE_MANAGER.startRace();
  });
  await page.waitForFunction(() => {
    const manager = window.JETSKI_RACE_MANAGER;
    const arcade = window.JETSKI_TROPICAL_ARCADE;
    const islands = window.JETSKI_TROPICAL_ISLANDS;
    const polish = window.JETSKI_TROPICAL_POLISH;
    const feedback = window.JETSKI_ARCADE_FEEDBACK;
    const staging = window.JETSKI_RACE_STAGING;
    const landmarks = window.JETSKI_ROUTE_LANDMARKS;
    return manager && arcade && islands && polish && feedback && staging && landmarks &&
      (manager.state.phase === 'countdown' || manager.state.phase === 'racing') &&
      arcade.state.gateCount > 0 && arcade.state.buoyCount > 0 && arcade.rootGroup.visible &&
      islands.state.islandCount > 0 && islands.state.palmCount > 0 && islands.group.visible &&
      polish.state.rockCount > 0 && polish.state.foamCount > 0 && polish.state.shallowCount > 0 && polish.group.visible &&
      feedback.visualOnly === true &&
      staging.state.tileCount > 0 && staging.state.pylonCount === 2 && staging.group.visible &&
      landmarks.state.landmarkCount >= 4 && landmarks.state.activeBeaconVisible === true && landmarks.group.visible;
  }, null, { timeout: 20000 });
  await page.waitForFunction(() => Boolean(document.querySelector('.v01116-arcade-boost')), null, { timeout: 5000 });
  await page.waitForTimeout(700);
}

async function collect(page) {
  return page.evaluate(() => {
    const arcade = window.JETSKI_TROPICAL_ARCADE;
    const core = window.JETSKI_TROPICAL_ARCADE_CORE;
    const manager = window.JETSKI_RACE_MANAGER;
    const islands = window.JETSKI_TROPICAL_ISLANDS;
    const islandCore = window.JETSKI_TROPICAL_ISLAND_CORE;
    const polish = window.JETSKI_TROPICAL_POLISH;
    const polishCore = window.JETSKI_TROPICAL_POLISH_CORE;
    const feedback = window.JETSKI_ARCADE_FEEDBACK;
    const feedbackCore = window.JETSKI_ARCADE_FEEDBACK_CORE;
    const ai = window.JETSKI_RACE_AI;
    const presentation = window.JETSKI_RACE_PRESENTATION;
    const staging = window.JETSKI_RACE_STAGING;
    const craftCore = window.JETSKI_CRAFT_CORE;
    const craftVisual = window.JETSKI_CRAFT_VISUAL;
    const vendorPwc = window.JETSKI_VENDOR_PWC;
    const vendorPwcData = window.JETSKI_VENDOR_PWC_GEOMETRY;
    const wake = window.JETSKI_WAKE_SPRAY;
    const wakeCore = window.JETSKI_WAKE_CORE;
    const audio = window.JETSKI_AUDIO;
    const audioCore = window.JETSKI_AUDIO_CORE;
    const landmarks = window.JETSKI_ROUTE_LANDMARKS;
    const landmarkCore = window.JETSKI_ROUTE_LANDMARK_CORE;
    const ringRoot = arcade && arcade.rootGroup;
    const gateLayer = arcade && arcade.gateLayer;
    const buoyMesh = arcade && arcade.buoyMesh;
    const legacyCourse = typeof scene !== 'undefined' ? scene.getObjectByName('V0115RaceCourse') : null;
    const body = document.body;
    const hud = document.querySelector('.jr-hud');
    const gas = document.querySelector('#gas');
    const boost = document.querySelector('.v01116-arcade-boost');
    const gates = gateLayer ? gateLayer.children : [];
    const activeIndex = manager && manager.state ? Number(manager.state.nextCheckpointIndex) : -1;
    const startGate = [...gates].find(gate => gate.userData && gate.userData.courseIndex === 0) || null;
    const activeGate = [...gates].find(gate => gate.userData && gate.userData.courseIndex === activeIndex) || null;
    const playerRider = typeof ski !== 'undefined' && ski.getObjectByName
      ? ski.getObjectByName('V01116PlayerRiderT7') : null;
    const playerCraft = typeof ski !== 'undefined' && ski.getObjectByName
      ? ski.getObjectByName('V01116PlayerCraftT11') : null;
    const playerVendorPwc = playerCraft && playerCraft.getObjectByName('V01116KenneyPWCShellT16');
    const hiddenPlayerShellParts = playerCraft
      ? ['T11Hull','T11Bow','T11Deck','T11RearDeck','T11NoseStripe','T11BowBumper']
        .filter(name => { const mesh = playerCraft.getObjectByName(name); return mesh && !mesh.visible; }).length
      : 0;
    const aiVendorPwcCount = ai && Array.isArray(ai.racers)
      ? ai.racers.filter(entry => Boolean(entry && entry.visual && entry.visual.getObjectByName('V01116KenneyPWCShellT16'))).length
      : 0;
    let playerLegacyTorusCount = 0;
    if (typeof ski !== 'undefined' && ski.traverse) {
      ski.traverse(node => {
        if (node && node.geometry && node.geometry.type === 'TorusGeometry') playerLegacyTorusCount += 1;
      });
    }
    let aiLegacyTorusCount = 0;
    if (ai && Array.isArray(ai.racers)) {
      for (const entry of ai.racers) {
        if (!entry.visual || !entry.visual.traverse) continue;
        entry.visual.traverse(node => {
          if (node && node.geometry && node.geometry.type === 'TorusGeometry') aiLegacyTorusCount += 1;
        });
      }
    }
    const eventIntro = document.querySelector('.jr-event-intro.show');
    const countdown = document.querySelector('.jr-countdown.show');
    const introRect = eventIntro ? eventIntro.getBoundingClientRect() : null;
    const countdownRect = countdown ? countdown.getBoundingClientRect() : null;
    const coursePoints = manager && manager.course && Array.isArray(manager.course.checkpoints)
      ? manager.course.checkpoints : [];
    let courseLengthM = 0;
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (let i = 0; i < coursePoints.length; i++) {
      const a = coursePoints[i];
      const b = coursePoints[(i + 1) % coursePoints.length] || a;
      courseLengthM += Math.hypot((b.x || 0) - (a.x || 0), (b.z || 0) - (a.z || 0));
      minX = Math.min(minX, Number(a.x) || 0);
      maxX = Math.max(maxX, Number(a.x) || 0);
      minZ = Math.min(minZ, Number(a.z) || 0);
      maxZ = Math.max(maxZ, Number(a.z) || 0);
    }
    return {
      phase: manager && manager.state && manager.state.phase,
      version: arcade && arcade.version,
      bodyClass: body.className,
      visualOnly: arcade && arcade.visualOnly,
      physicsUntouched: arcade && arcade.physicsUntouched,
      raceRulesUntouched: arcade && arcade.raceRulesUntouched,
      boostAuthorityUntouched: arcade && arcade.boostAuthorityUntouched,
      state: arcade && Object.assign({}, arcade.state),
      coreDefaults: core && Object.assign({}, core.DEFAULTS),
      courseLengthM,
      courseSpanX: Number.isFinite(minX) && Number.isFinite(maxX) ? maxX - minX : 0,
      courseSpanZ: Number.isFinite(minZ) && Number.isFinite(maxZ) ? maxZ - minZ : 0,
      courseCheckpointRadiusM: manager && manager.course ? manager.course.checkpointRadiusM : null,
      rootVisible: Boolean(ringRoot && ringRoot.visible),
      gateChildren: gateLayer ? gateLayer.children.length : -1,
      visibleGateCount: gateLayer ? [...gateLayer.children].filter(gate => gate.visible).length : -1,
      activeIndex,
      startGateVisible: startGate ? startGate.visible : null,
      activeGateVisible: activeGate ? activeGate.visible : null,
      buoyCount: buoyMesh ? buoyMesh.count : -1,
      legacyCourseFound: Boolean(legacyCourse),
      legacyCourseVisible: legacyCourse ? legacyCourse.visible : null,
      hudVisible: hud ? getComputedStyle(hud).display !== 'none' : false,
      gasVisible: gas ? getComputedStyle(gas).display !== 'none' : false,
      boostArcadeClass: Boolean(boost),
      boostLabel: boost ? (boost.getAttribute('aria-label') || boost.textContent || '').trim() : '',
      fov: typeof camera !== 'undefined' ? camera.fov : null,
      cameraDistance: typeof camera !== 'undefined' && typeof ski !== 'undefined' ? camera.position.distanceTo(ski.position) : null,
      cameraHeightDelta: typeof camera !== 'undefined' && typeof ski !== 'undefined' ? camera.position.y - ski.position.y : null,
      islandVersion: islands && islands.version,
      islandVisualOnly: islands && islands.visualOnly,
      islandCollisionAdded: islands && islands.collisionAdded,
      islandPhysicsUntouched: islands && islands.physicsUntouched,
      islandGameplayUntouched: islands && islands.gameplayUntouched,
      islandGoogle3DRespected: islands && islands.google3DRespected,
      islandState: islands && Object.assign({}, islands.state),
      islandDefaults: islandCore && Object.assign({}, islandCore.DEFAULTS),
      islandGroupVisible: Boolean(islands && islands.group && islands.group.visible),
      polishVersion: polish && polish.version,
      polishVisualOnly: polish && polish.visualOnly,
      polishCollisionAdded: polish && polish.collisionAdded,
      polishPhysicsUntouched: polish && polish.physicsUntouched,
      polishGameplayUntouched: polish && polish.gameplayUntouched,
      polishRaceRulesUntouched: polish && polish.raceRulesUntouched,
      polishWaterPhysicsUntouched: polish && polish.waterPhysicsUntouched,
      polishGoogle3DRespected: polish && polish.google3DRespected,
      polishState: polish && Object.assign({}, polish.state),
      polishDefaults: polishCore && Object.assign({}, polishCore.DEFAULTS),
      polishGroupVisible: Boolean(polish && polish.group && polish.group.visible),
      feedbackVersion: feedback && feedback.version,
      feedbackVisualOnly: feedback && feedback.visualOnly,
      feedbackPhysicsUntouched: feedback && feedback.physicsUntouched,
      feedbackGameplayUntouched: feedback && feedback.gameplayUntouched,
      feedbackRaceRulesUntouched: feedback && feedback.raceRulesUntouched,
      feedbackBoostAuthorityUntouched: feedback && feedback.boostAuthorityUntouched,
      feedbackCameraUntouched: feedback && feedback.cameraUntouched,
      feedbackCollisionAdded: feedback && feedback.collisionAdded,
      feedbackState: feedback && Object.assign({}, feedback.state),
      feedbackDefaults: feedbackCore && Object.assign({}, feedbackCore.DEFAULTS),
      playerRiderVisualVersion: typeof ski !== 'undefined' && ski.userData ? ski.userData.riderVisualVersion : null,
      playerRiderPresent: Boolean(playerRider),
      playerRiderChildCount: playerRider ? playerRider.children.length : 0,
      aiRiderVisuals: ai && ai.riderVisuals,
      aiRiderVisualVersion: ai && ai.riderVisualVersion,
      aiRiderCount: ai && ai.riderCount,
      aiVisualRidersPresent: Boolean(ai && Array.isArray(ai.racers) && ai.racers.length === 3 &&
        ai.racers.every(entry => entry.visual && entry.visual.userData && entry.visual.userData.rider)),
      aiRiderMinChildCount: ai && Array.isArray(ai.racers) && ai.racers.length
        ? Math.min(...ai.racers.map(entry => entry.visual && entry.visual.userData && entry.visual.userData.rider
          ? entry.visual.userData.rider.children.length : 0))
        : 0,
      aiRiderVersionsMatch: Boolean(ai && Array.isArray(ai.racers) && ai.racers.length === 3 &&
        ai.racers.every(entry => entry.visual && entry.visual.userData &&
          entry.visual.userData.riderVisualVersion === 'V0.11.16-T7' &&
          entry.visual.userData.rider && entry.visual.userData.rider.userData.visualVersion === 'V0.11.16-T7')),
      aiPlayerPhysicsRewritten: ai && ai.playerPhysicsRewritten,
      startPresentationVersion: presentation && presentation.version,
      startPresentationPolished: presentation && presentation.startPresentationPolished,
      startPresentationGameplayUntouched: presentation && presentation.gameplayUntouched,
      startPresentationCountdownAuthorityUntouched: presentation && presentation.countdownAuthorityUntouched,
      eventIntroVisible: Boolean(eventIntro),
      eventIntroWidth: introRect ? introRect.width : 0,
      eventIntroHeight: introRect ? introRect.height : 0,
      countdownVisible: Boolean(countdown),
      countdownWidth: countdownRect ? countdownRect.width : 0,
      countdownHeight: countdownRect ? countdownRect.height : 0,
      countdownText: countdown ? String(countdown.textContent || '').trim() : '',
      stagingVersion: staging && staging.version,
      stagingVisualOnly: staging && staging.visualOnly,
      stagingCollisionAdded: staging && staging.collisionAdded,
      stagingPhysicsUntouched: staging && staging.physicsUntouched,
      stagingGameplayUntouched: staging && staging.gameplayUntouched,
      stagingRaceRulesUntouched: staging && staging.raceRulesUntouched,
      stagingCheckpointAuthorityUntouched: staging && staging.checkpointAuthorityUntouched,
      stagingState: staging && Object.assign({}, staging.state),
      stagingVisible: Boolean(staging && staging.group && staging.group.visible),
      craftCoreVersion: craftCore && craftCore.VERSION,
      craftCoreVisualOnly: craftCore && craftCore.visualOnly,
      craftCoreCollisionAdded: craftCore && craftCore.collisionAdded,
      craftCorePhysicsUntouched: craftCore && craftCore.physicsUntouched,
      craftCoreGameplayUntouched: craftCore && craftCore.gameplayUntouched,
      craftBuilderVersion: craftVisual && craftVisual.version,
      playerCraftVisualVersion: typeof ski !== 'undefined' && ski.userData ? ski.userData.craftVisualVersion : null,
      playerCraftPresent: Boolean(playerCraft),
      playerCraftMeshCount: playerCraft && playerCraft.userData ? playerCraft.userData.meshCount : 0,
      vendorPwcVersion: vendorPwc && vendorPwc.version,
      vendorPwcVisualOnly: vendorPwc && vendorPwc.visualOnly,
      vendorPwcCollisionAdded: vendorPwc && vendorPwc.collisionAdded,
      vendorPwcPhysicsUntouched: vendorPwc && vendorPwc.physicsUntouched,
      vendorPwcGameplayUntouched: vendorPwc && vendorPwc.gameplayUntouched,
      vendorPwcAiUntouched: vendorPwc && vendorPwc.aiMovementUntouched,
      vendorPwcRaceRulesUntouched: vendorPwc && vendorPwc.raceRulesUntouched,
      vendorPwcSaveUntouched: vendorPwc && vendorPwc.saveUntouched,
      vendorPwcDataVertexCount: vendorPwcData && vendorPwcData.vertexCount,
      vendorPwcDataTriangleCount: vendorPwcData && vendorPwcData.triangleCount,
      // The baked shell still carries the livery buffer; the visible hull is the hero model.
      vendorPwcPlayerPresent: Boolean(playerVendorPwc),
      heroPlayerCraftVisible: Boolean(playerCraft && playerCraft.getObjectByName('HeroCraftBody') &&
        playerCraft.getObjectByName('HeroCraft').visible && !(playerVendorPwc && playerVendorPwc.visible)),
      heroPlayerRiderVisible: Boolean(ski.getObjectByName('HeroRiderUpperMesh') && ski.getObjectByName('HeroRider').visible),
      heroRivalCount: ai && Array.isArray(ai.racers)
        ? ai.racers.filter(entry => entry.visual && entry.visual.getObjectByName('HeroRival') &&
          entry.visual.getObjectByName('HeroRiderUpperMesh')).length : 0,
      vendorPwcPlayerGeometryVertices: playerVendorPwc && playerVendorPwc.geometry && playerVendorPwc.geometry.attributes.position.count,
      vendorPwcAiCount: aiVendorPwcCount,
      vendorPwcHiddenPlayerShellParts: hiddenPlayerShellParts,
      vendorPwcState: vendorPwc && Object.assign({}, vendorPwc.state),
      playerLegacyTorusCount,
      aiCraftVisuals: ai && ai.craftVisuals,
      aiCraftVisualVersion: ai && ai.craftVisualVersion,
      aiCraftCount: ai && ai.craftCount,
      aiCraftVersionsMatch: Boolean(ai && Array.isArray(ai.racers) && ai.racers.length === 3 &&
        ai.racers.every(entry => entry.visual && entry.visual.userData &&
          entry.visual.userData.craftVisualVersion === 'V0.11.16-T11' &&
          entry.visual.getObjectByName && entry.visual.getObjectByName(`V01116AICraftT11-${entry.config.id}`))),
      aiLegacyTorusCount,
      wakeVersion: wake && wake.version,
      wakeVisualOnly: wake && wake.visualOnly,
      wakeCollisionAdded: wake && wake.collisionAdded,
      wakePhysicsUntouched: wake && wake.physicsUntouched,
      wakeGameplayUntouched: wake && wake.gameplayUntouched,
      wakeAiMovementUntouched: wake && wake.aiMovementUntouched,
      wakeRaceRulesUntouched: wake && wake.raceRulesUntouched,
      wakeCameraUntouched: wake && wake.cameraUntouched,
      wakeState: wake && Object.assign({}, wake.state),
      wakeDefaults: wakeCore && Object.assign({}, wakeCore.DEFAULTS),
      wakeFoamTextureReady: Boolean(wake && wake.foamTexture && wake.foamTexture.image &&
        wake.foamTexture.image.width === 64 && wake.foamTexture.image.height === 256),
      audioVersion: audio && audio.version,
      audioCoreVersion: audioCore && audioCore.VERSION,
      audioProceduralOnly: audio && audio.proceduralOnly,
      audioExternalAssets: audio && audio.externalAssets,
      audioCentralizedMix: audio && audio.centralizedMix,
      audioHandlesRaceCues: audio && audio.handlesRaceCues,
      audioHandlesBoostAudio: audio && audio.handlesBoostAudio,
      audioEngineAudio: audio && audio.engineAudio,
      audioWaterRushAudio: audio && audio.waterRushAudio,
      audioPhysicsUntouched: audio && audio.physicsUntouched,
      audioGameplayUntouched: audio && audio.gameplayUntouched,
      audioRaceRulesUntouched: audio && audio.raceRulesUntouched,
      audioBoostAuthorityUntouched: audio && audio.boostAuthorityUntouched,
      audioState: audio && Object.assign({}, audio.state),
      audioPrefs: audio && audio.preferences,
      audioMix: audio && audio.computeCurrentMix ? audio.computeCurrentMix() : null,
      landmarkVersion: landmarks && landmarks.version,
      landmarkVisualOnly: landmarks && landmarks.visualOnly,
      landmarkCollisionAdded: landmarks && landmarks.collisionAdded,
      landmarkPhysicsUntouched: landmarks && landmarks.physicsUntouched,
      landmarkGameplayUntouched: landmarks && landmarks.gameplayUntouched,
      landmarkRaceRulesUntouched: landmarks && landmarks.raceRulesUntouched,
      landmarkCheckpointAuthorityUntouched: landmarks && landmarks.checkpointAuthorityUntouched,
      landmarkCameraUntouched: landmarks && landmarks.cameraUntouched,
      landmarkCourseMutation: landmarks && landmarks.courseMutation,
      landmarkGoogle3DRespected: landmarks && landmarks.google3DRespected,
      landmarkState: landmarks && Object.assign({}, landmarks.state),
      landmarkDefaults: landmarkCore && Object.assign({}, landmarkCore.DEFAULTS),
      landmarkGroupVisible: Boolean(landmarks && landmarks.group && landmarks.group.visible)
    };
  });
}

async function main() {
  fs.mkdirSync(OUT, { recursive: true });
  const receipt = {
    release: 'V0.11.16',
    feature: 'Tropical Arcade T1-T4 + T5-T14 Award Vertical Slice',
    status: 'RUNNING',
    generatedAt: new Date().toISOString(),
    profiles: [],
    screenshots: []
  };
  const server = startStaticServer(DIST, PORT);
  let browser;
  try {
    await new Promise(resolve => setTimeout(resolve, 250));
    browser = await webkit.launch({ headless: true });

    const profiles = [
      { name: 'webkit-desktop-1280x720', viewport: { width: 1280, height: 720 }, mobile: false },
      { name: 'webkit-mobile-landscape-844x390', viewport: { width: 844, height: 390 }, mobile: true }
    ];

    for (const profile of profiles) {
      const context = await browser.newContext({
        viewport: profile.viewport,
        hasTouch: profile.mobile,
        isMobile: profile.mobile,
        userAgent: profile.mobile
          ? 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1'
          : undefined
      });
      await context.addInitScript(() => {
        try {
          localStorage.clear();
          localStorage.setItem('swimRing.onboarding.v01112', JSON.stringify({ version: 1, seen: true, opens: 0 }));
        } catch (_) {}
      });
      // Override the general QA texture stub for this visual profile only.
      // Exercise real runtime fallback after a simulated upstream network failure.
      await context.route('https://raw.githubusercontent.com/mrdoob/three.js/r152/examples/textures/waternormals.jpg',
        route => route.abort('failed'));
      const page = await preparePage(context);
      await page.waitForFunction(() => window.V091_VIRTOCEAN_WATER &&
        window.V091_VIRTOCEAN_WATER.normalLoadState === 'failed', null, { timeout: 5000 });
      const normalFallback = await page.evaluate(() => {
        const water = window.V091_VIRTOCEAN_WATER;
        const texture = water.uniforms.normalSampler.value;
        const image = texture.image;
        return { source: water.normalSource, loadState: water.normalLoadState,
          width: image.width, height: image.height, bytes: image.data && image.data.length,
          repeat: texture.wrapS === THREE.RepeatWrapping && texture.wrapT === THREE.RepeatWrapping,
          dataTexture: texture.isDataTexture === true };
      });
      assert(normalFallback.source === 'procedural-fallback' && normalFallback.loadState === 'failed' &&
        normalFallback.width === 64 && normalFallback.height === 64 && normalFallback.bytes === 16384 &&
        normalFallback.repeat && normalFallback.dataTexture,
        profile.name + ': invalid water normal fallback ' + JSON.stringify(normalFallback));
      await startOpenSeaRace(page);
      const data = await collect(page);
      data.waterNormalFallback = normalFallback;
      const oceanIdentity = await page.evaluate(() => {
        const art = window.JETSKI_ART_DIRECTION;
        const atmosphere = window.V092_XORXOR_PASS;
        const profiles = window.JETSKI_ART_DIRECTION_CORE.PROFILES;
        const samples = Object.entries(profiles).map(([key, profile]) => {
          atmosphere.blendWaterPalette(profile, 1);
          const palette = atmosphere.getWaterPalette();
          return { key, palette, matches: palette.calm === profile.waterCalm &&
            palette.normal === profile.waterNormal && palette.rough === profile.waterRough && palette.sun === profile.sun };
        });
        atmosphere.blendWaterPalette(art.profile, 1);
        const boats = art.dressing.children.filter(node => node.isInstancedMesh);
        return { samples, active: art.profile === profiles['open-sea'],
          boats: boats.map(node => ({ count: node.count, capacity: node.instanceMatrix.count })) };
      });
      assert(oceanIdentity.active && oceanIdentity.samples.length === 5 &&
        oceanIdentity.samples.every(sample => sample.matches) &&
        oceanIdentity.boats.length === 2 &&
        oceanIdentity.boats.every(boat => boat.count >= 0 && boat.count <= boat.capacity),
        profile.name + ': ocean visual identity mismatch ' + JSON.stringify(oceanIdentity));
      data.oceanIdentity = oceanIdentity;

      const screenshot = `${profile.name}.png`;
      await page.screenshot({ path: path.join(OUT, screenshot), fullPage: false });
      receipt.screenshots.push(screenshot);

      await page.waitForFunction(() => window.JETSKI_RACE_MANAGER &&
        window.JETSKI_RACE_MANAGER.state.phase === 'racing', null, { timeout: 5000 });
      await page.waitForFunction(() => {
        const countdown = document.querySelector('.jr-countdown');
        return !countdown || !countdown.classList.contains('show');
      }, null, { timeout: 2500 });
      await page.waitForTimeout(100);
      const stateBeforePreview = await page.evaluate(() => {
        const manager = window.JETSKI_RACE_MANAGER;
        return manager ? {
          phase: manager.state.phase,
          lap: manager.state.lap,
          nextCheckpointIndex: manager.state.nextCheckpointIndex,
          elapsedMs: manager.state.elapsedMs
        } : null;
      });
      await page.evaluate(() => {
        window.JETSKI_ARCADE_FEEDBACK.preview('checkpoint');
        window.JETSKI_WAKE_SPRAY.preview();
        window.JETSKI_AUDIO.previewCue('checkpoint');
      });
      await page.waitForTimeout(70);
      const feedbackPreview = await page.evaluate(() => {
        const manager = window.JETSKI_RACE_MANAGER;
        const feedback = window.JETSKI_ARCADE_FEEDBACK;
        const wake = window.JETSKI_WAKE_SPRAY;
        const audio = window.JETSKI_AUDIO;
        const banner = document.querySelector('.v01116-feedback-banner');
        return {
          state: feedback && Object.assign({}, feedback.state),
          wakeState: wake && Object.assign({}, wake.state),
          audioState: audio && Object.assign({}, audio.state),
          bannerText: banner ? banner.textContent : '',
          bannerVisible: banner ? banner.classList.contains('show') && Number(getComputedStyle(banner).opacity) > 0 : false,
          race: manager ? {
            phase: manager.state.phase,
            lap: manager.state.lap,
            nextCheckpointIndex: manager.state.nextCheckpointIndex,
            elapsedMs: manager.state.elapsedMs
          } : null
        };
      });
      const feedbackScreenshot = `${profile.name}-feedback.png`;
      await page.screenshot({ path: path.join(OUT, feedbackScreenshot), fullPage: false });
      receipt.screenshots.push(feedbackScreenshot);

      assert(data.version === 'V0.11.16-T1', `${profile.name}: wrong Tropical Arcade version ${data.version}`);
      assert(data.visualOnly === true && data.physicsUntouched === true && data.raceRulesUntouched === true,
        `${profile.name}: authority boundary changed`);
      assert(data.boostAuthorityUntouched === true && data.state.boostFovWrites === false,
        `${profile.name}: Boost/FOV authority changed`);
      assert(data.state.physicsWrites === false && data.state.gameplayWrites === false && data.state.raceRuleWrites === false,
        `${profile.name}: visual layer reports forbidden writes`);
      assert(data.rootVisible === true, `${profile.name}: tropical course layer not visible`);
      assert(data.gateChildren >= 4, `${profile.name}: too few decorated gates ${data.gateChildren}`);
      assert(data.visibleGateCount >= 3, `${profile.name}: too few visible tropical gates ${data.visibleGateCount}`);
      assert(data.activeGateVisible === true, `${profile.name}: current target gate was hidden`);
      if (data.activeIndex !== 0) {
        assert(data.startGateVisible === false && data.state.nearNonActiveGateSuppressed === true,
          `${profile.name}: nearby non-target start/finish gate still obstructs the launch view`);
      }
      assert(data.buoyCount >= 12, `${profile.name}: too few lane buoys ${data.buoyCount}`);
      assert(data.buoyCount <= (profile.mobile ? 64 : 96), `${profile.name}: lane buoy density exceeded visual budget ${data.buoyCount}`);
      assert(data.coreDefaults.gateRadius >= 7 && data.coreDefaults.gateRadius <= 7.5 &&
        data.coreDefaults.laneHalfWidth >= 11 && data.coreDefaults.laneHalfWidth <= 12 &&
        data.coreDefaults.buoySpacing >= 16,
        `${profile.name}: T5 widened course defaults outside guarded range`);
      assert(data.courseLengthM > 900 && data.courseLengthM < 1200,
        `${profile.name}: T6 Open Sea grand-loop length outside guarded range ${data.courseLengthM}`);
      assert(data.courseSpanX >= 230 && data.courseSpanZ >= 220,
        `${profile.name}: T6 Open Sea course footprint is still too compact ${data.courseSpanX}x${data.courseSpanZ}`);
      assert(data.courseCheckpointRadiusM === 16,
        `${profile.name}: T6 checkpoint radius drifted ${data.courseCheckpointRadiusM}`);
      assert(data.state.lastNearestGateScale >= 0.55 && data.state.lastNearestGateScale <= 0.75,
        `${profile.name}: near gate scale left the guarded readability range ${data.state.lastNearestGateScale}`);
      assert(data.legacyCourseFound === true && data.legacyCourseVisible === false && data.state.legacyGateVisualSuppressed === true,
        `${profile.name}: duplicate legacy gate renderer is still visible`);
      assert(data.state.lastCameraDistanceExtra >= 2.5, `${profile.name}: camera pull-back missing ${data.state.lastCameraDistanceExtra}`);
      assert(data.state.lastCameraHeightExtra >= 0.65, `${profile.name}: camera lift missing ${data.state.lastCameraHeightExtra}`);
      assert(Number.isFinite(data.cameraDistance) && data.cameraDistance < 30,
        `${profile.name}: camera framing drifted too far ${data.cameraDistance}`);
      assert(data.hudVisible === true, `${profile.name}: race HUD hidden`);
      assert(data.boostArcadeClass === true && data.state.boostSkinAttached === true,
        `${profile.name}: localization-safe Boost skin not attached`);

      assert(data.startPresentationVersion === 'V0.11.16-T9' &&
        data.startPresentationPolished === true &&
        data.startPresentationGameplayUntouched === true &&
        data.startPresentationCountdownAuthorityUntouched === true,
        `${profile.name}: T9 presentation boundary/version missing`);
      assert(data.eventIntroVisible === true && data.eventIntroHeight > 0 &&
        data.eventIntroHeight <= (profile.mobile ? 72 : 78),
        `${profile.name}: T9 event intro still blocks too much race view ${data.eventIntroWidth}x${data.eventIntroHeight}`);
      assert(data.countdownVisible === true &&
        data.countdownWidth <= (profile.mobile ? 92 : 122) &&
        data.countdownHeight <= (profile.mobile ? 92 : 122),
        `${profile.name}: T9 countdown remains oversized ${data.countdownWidth}x${data.countdownHeight}`);
      assert(/^(3|2|1|GO)$/.test(data.countdownText),
        `${profile.name}: T9 countdown text unexpected ${data.countdownText}`);

      assert(data.stagingVersion === 'V0.11.16-T10' && data.stagingVisualOnly === true &&
        data.stagingCollisionAdded === false && data.stagingPhysicsUntouched === true &&
        data.stagingGameplayUntouched === true && data.stagingRaceRulesUntouched === true &&
        data.stagingCheckpointAuthorityUntouched === true,
        `${profile.name}: T10 staging authority/version boundary changed`);
      assert(data.stagingVisible === true && data.stagingState.visible === true,
        `${profile.name}: T10 race venue not visible at start`);
      assert(data.stagingState.tileCount >= (profile.mobile ? 10 : 12) &&
        data.stagingState.pylonCount === 2 && data.stagingState.lightCount === 6,
        `${profile.name}: T10 race venue geometry budget missing ${JSON.stringify(data.stagingState)}`);
      assert(['red','amber','green','ready'].includes(data.stagingState.countdownStage),
        `${profile.name}: T10 start lights not linked to countdown ${data.stagingState.countdownStage}`);
      assert(data.stagingState.physicsWrites === false && data.stagingState.gameplayWrites === false &&
        data.stagingState.raceRuleWrites === false && data.stagingState.checkpointWrites === false &&
        data.stagingState.realWorldCoastUntouched === true,
        `${profile.name}: T10 staging reports forbidden writes`);

      assert(data.craftCoreVersion === 'V0.11.16-T11' && data.craftBuilderVersion === 'V0.11.16-T11' &&
        data.craftCoreVisualOnly === true && data.craftCoreCollisionAdded === false &&
        data.craftCorePhysicsUntouched === true && data.craftCoreGameplayUntouched === true,
        `${profile.name}: T11 craft authority/version boundary changed`);
      assert(data.playerCraftVisualVersion === 'V0.11.16-T11' && data.playerCraftPresent === true &&
        data.playerCraftMeshCount >= 11 && data.playerCraftMeshCount <= 16,
        `${profile.name}: T11 player Jet Ski craft incomplete ${data.playerCraftMeshCount}`);

      assert(data.vendorPwcVersion === 'V0.11.16-T16' && data.vendorPwcVisualOnly === true &&
        data.vendorPwcCollisionAdded === false && data.vendorPwcPhysicsUntouched === true &&
        data.vendorPwcGameplayUntouched === true && data.vendorPwcAiUntouched === true &&
        data.vendorPwcRaceRulesUntouched === true && data.vendorPwcSaveUntouched === true,
        `${profile.name}: T16 Kenney PWC authority boundary changed`);
      assert(data.vendorPwcDataVertexCount === 398 && data.vendorPwcDataTriangleCount === 234 &&
        data.vendorPwcPlayerPresent === true && data.vendorPwcPlayerGeometryVertices === 398,
        `${profile.name}: T16 player PWC model missing`);
      assert(data.heroPlayerCraftVisible && data.heroPlayerRiderVisible && data.heroRivalCount === 3,
        `${profile.name}: hero craft/rider models missing ${JSON.stringify([data.heroPlayerCraftVisible, data.heroPlayerRiderVisible, data.heroRivalCount])}`);
      assert(data.vendorPwcAiCount === 3 && data.vendorPwcHiddenPlayerShellParts === 6 &&
        data.vendorPwcState && data.vendorPwcState.aiApplied === 3 &&
        data.vendorPwcState.meshCount === 4 && data.vendorPwcState.playerApplied === true,
        `${profile.name}: T16 player/AI PWC shell installation incomplete ` +
        JSON.stringify({aiMeshes: data.vendorPwcAiCount, hiddenPlayerShellParts: data.vendorPwcHiddenPlayerShellParts, runtime: data.vendorPwcState}));
      assert(data.vendorPwcState.runtimeLoaderAdded === false &&
        data.vendorPwcState.realTimeAssetFetches === 0 &&
        data.vendorPwcState.physicsWrites === false && data.vendorPwcState.gameplayWrites === false &&
        data.vendorPwcState.raceRuleWrites === false && data.vendorPwcState.checkpointWrites === false &&
        data.vendorPwcState.aiMovementWrites === false && data.vendorPwcState.cameraWrites === false &&
        data.vendorPwcState.saveWrites === false,
        `${profile.name}: T16 PWC reports forbidden writes`);

      assert(data.playerLegacyTorusCount === 0,
        `${profile.name}: legacy player swim-ring geometry remains visible ${data.playerLegacyTorusCount}`);
      assert(data.aiCraftVisuals === true && data.aiCraftVisualVersion === 'V0.11.16-T11' &&
        data.aiCraftCount === 3 && data.aiCraftVersionsMatch === true,
        `${profile.name}: T11 AI Jet Ski craft visuals missing`);
      assert(data.aiLegacyTorusCount === 0,
        `${profile.name}: legacy AI swim-ring geometry remains visible ${data.aiLegacyTorusCount}`);

      assert(data.wakeVersion === 'V0.11.16-T12' && data.wakeVisualOnly === true &&
        data.wakeCollisionAdded === false && data.wakePhysicsUntouched === true &&
        data.wakeGameplayUntouched === true && data.wakeAiMovementUntouched === true &&
        data.wakeRaceRulesUntouched === true && data.wakeCameraUntouched === true,
        `${profile.name}: T12 wake/spray authority/version boundary changed`);
      assert(data.wakeDefaults.maxWakeInstancesDesktop <= 32 &&
        data.wakeDefaults.maxWakeInstancesMobile <= 24 &&
        data.wakeDefaults.maxSprayInstancesDesktop <= 16 &&
        data.wakeDefaults.maxSprayInstancesMobile <= 12,
        `${profile.name}: T12 wake/spray budget exceeded`);
      assert(data.wakeDefaults.surfaceOffset >= 0.10 && data.wakeDefaults.surfaceOffset <= 0.20 &&
        data.wakeDefaults.wakeOpacity >= 0.45 && data.wakeDefaults.wakeOpacity <= 0.70 &&
        data.wakeDefaults.sprayOpacity >= 0.60 && data.wakeDefaults.sprayOpacity <= 0.82,
        `${profile.name}: T12 foam/spray readability defaults drifted`);
      assert(data.wakeFoamTextureReady === true,
        `${profile.name}: T12 procedural foam texture missing`);
      assert(data.wakeState.trackedCrafts === 4,
        `${profile.name}: T12 did not track player + 3 AI craft ${data.wakeState.trackedCrafts}`);
      assert(data.wakeState.physicsWrites === false && data.wakeState.gameplayWrites === false &&
        data.wakeState.aiMovementWrites === false && data.wakeState.raceRuleWrites === false &&
        data.wakeState.cameraWrites === false,
        `${profile.name}: T12 wake/spray reports forbidden writes`);

      assert(data.audioVersion === 'V0.11.16-T13' && data.audioCoreVersion === 'V0.11.16-T13' &&
        data.audioProceduralOnly === true && data.audioExternalAssets === false &&
        data.audioCentralizedMix === true && data.audioHandlesRaceCues === true &&
        data.audioHandlesBoostAudio === true && data.audioEngineAudio === true &&
        data.audioWaterRushAudio === true,
        `${profile.name}: T13 centralized audio identity missing`);
      assert(data.audioPhysicsUntouched === true && data.audioGameplayUntouched === true &&
        data.audioRaceRulesUntouched === true && data.audioBoostAuthorityUntouched === true,
        `${profile.name}: T13 audio authority boundary changed`);
      assert(data.audioPrefs && Number.isFinite(data.audioPrefs.effects) &&
        data.audioPrefs.effects >= 0 && data.audioPrefs.effects <= 1,
        `${profile.name}: T13 effects preference missing`);
      assert(data.audioMix && Number.isFinite(data.audioMix.engine) &&
        Number.isFinite(data.audioMix.waterRush) && Number.isFinite(data.audioMix.sfx),
        `${profile.name}: T13 engine/water/SFX mix missing`);
      assert(data.audioState && data.audioState.physicsWrites === false &&
        data.audioState.gameplayWrites === false && data.audioState.raceRuleWrites === false &&
        data.audioState.boostWrites === false,
        `${profile.name}: T13 audio reports forbidden writes`);

      assert(data.landmarkVersion === 'V0.11.16-T14' && data.landmarkVisualOnly === true &&
        data.landmarkCollisionAdded === false && data.landmarkPhysicsUntouched === true &&
        data.landmarkGameplayUntouched === true && data.landmarkRaceRulesUntouched === true &&
        data.landmarkCheckpointAuthorityUntouched === true && data.landmarkCameraUntouched === true &&
        data.landmarkCourseMutation === false,
        `${profile.name}: T14 landmark authority/version boundary changed`);
      assert(data.landmarkGoogle3DRespected === true && data.landmarkState.realWorldCoastUntouched === true,
        `${profile.name}: T14 landmarks no longer respect real-world visual authority`);
      assert(data.landmarkGroupVisible === true && data.landmarkState.visible === true &&
        data.landmarkState.landmarkCount === 4 && data.landmarkState.uniqueTypes === 4,
        `${profile.name}: T14 landmark set incomplete ${JSON.stringify(data.landmarkState)}`);
      assert(data.landmarkState.activeBeaconVisible === true && data.landmarkState.activeIndex === data.activeIndex,
        `${profile.name}: T14 active checkpoint beacon not synced`);
      assert(data.landmarkState.physicsWrites === false && data.landmarkState.gameplayWrites === false &&
        data.landmarkState.raceRuleWrites === false && data.landmarkState.checkpointWrites === false &&
        data.landmarkState.cameraWrites === false,
        `${profile.name}: T14 landmark layer reports forbidden writes`);
      assert(data.landmarkDefaults.landmarkOffset >= data.landmarkDefaults.minLandmarkOffset &&
        data.landmarkDefaults.landmarkOffset <= data.landmarkDefaults.maxLandmarkOffset &&
        data.landmarkDefaults.landmarkOffset > data.coreDefaults.laneHalfWidth,
        `${profile.name}: T14 landmarks drifted into the race corridor`);

      assert(data.islandVersion === 'V0.11.16-T2', `${profile.name}: wrong T2 island version ${data.islandVersion}`);
      assert(data.islandVisualOnly === true && data.islandCollisionAdded === false &&
        data.islandPhysicsUntouched === true && data.islandGameplayUntouched === true,
        `${profile.name}: island authority boundary changed`);
      assert(data.islandGoogle3DRespected === true && data.islandState.realWorldCoastUntouched === true,
        `${profile.name}: island dressing no longer respects real-world visual authority`);
      assert(data.islandState.physicsWrites === false && data.islandState.gameplayWrites === false &&
        data.islandState.raceRuleWrites === false,
        `${profile.name}: island layer reports forbidden writes`);
      assert(data.islandGroupVisible === true && data.islandState.visible === true,
        `${profile.name}: tropical island group not visible in open-sea race`);
      assert(data.islandState.islandCount >= 2 && data.islandState.islandCount <= (profile.mobile ? 3 : 4),
        `${profile.name}: island count outside visual budget ${data.islandState.islandCount}`);
      assert(data.islandState.palmCount >= data.islandState.islandCount * 2,
        `${profile.name}: too few palms for readable tropical silhouette ${data.islandState.palmCount}`);
      assert(data.islandState.frondCount >= data.islandState.palmCount * 6,
        `${profile.name}: palm frond dressing missing ${data.islandState.frondCount}`);
      assert(data.islandState.drawSurfaces <= 6,
        `${profile.name}: tropical island draw-surface budget exceeded ${data.islandState.drawSurfaces}`);
      assert(data.islandState.minCourseClearance >= data.islandDefaults.minCourseClearance,
        `${profile.name}: island encroached on guarded race corridor ${data.islandState.minCourseClearance}`);

      assert(data.polishVersion === 'V0.11.16-T3', `${profile.name}: wrong T3 polish version ${data.polishVersion}`);
      assert(data.polishVisualOnly === true && data.polishCollisionAdded === false &&
        data.polishPhysicsUntouched === true && data.polishGameplayUntouched === true &&
        data.polishRaceRulesUntouched === true && data.polishWaterPhysicsUntouched === true,
        `${profile.name}: T3 visual authority boundary changed`);
      assert(data.polishGoogle3DRespected === true && data.polishState.realWorldCoastUntouched === true,
        `${profile.name}: T3 no longer respects real-world visual authority`);
      assert(data.polishState.physicsWrites === false && data.polishState.gameplayWrites === false &&
        data.polishState.raceRuleWrites === false && data.polishState.waterPhysicsWrites === false,
        `${profile.name}: T3 reports forbidden writes`);
      assert(data.polishGroupVisible === true && data.polishState.visible === true,
        `${profile.name}: T3 polish group not visible`);
      assert(data.polishState.rockCount >= data.islandState.islandCount * 3,
        `${profile.name}: T3 rock shoreline detail missing ${data.polishState.rockCount}`);
      assert(data.polishState.foamCount === data.islandState.islandCount,
        `${profile.name}: T3 shoreline foam count mismatch ${data.polishState.foamCount}`);
      assert(data.polishState.shallowCount === data.islandState.islandCount,
        `${profile.name}: T3 shallow-water count mismatch ${data.polishState.shallowCount}`);
      assert(data.polishState.distantIslandCount >= (profile.mobile ? 2 : 4),
        `${profile.name}: T3 distant island silhouettes missing ${data.polishState.distantIslandCount}`);
      assert(data.polishState.drawSurfaces <= 4,
        `${profile.name}: T3 draw-surface budget exceeded ${data.polishState.drawSurfaces}`);

      assert(data.feedbackVersion === 'V0.11.16-T4', `${profile.name}: wrong T4 feedback version ${data.feedbackVersion}`);
      assert(data.feedbackVisualOnly === true && data.feedbackPhysicsUntouched === true &&
        data.feedbackGameplayUntouched === true && data.feedbackRaceRulesUntouched === true &&
        data.feedbackBoostAuthorityUntouched === true && data.feedbackCameraUntouched === true &&
        data.feedbackCollisionAdded === false,
        `${profile.name}: T4 feedback authority boundary changed`);
      assert(data.feedbackState.physicsWrites === false && data.feedbackState.gameplayWrites === false &&
        data.feedbackState.raceRuleWrites === false && data.feedbackState.boostWrites === false &&
        data.feedbackState.cameraWrites === false,
        `${profile.name}: T4 feedback reports forbidden writes`);
      assert(data.feedbackDefaults.worldBurstPoolDesktop <= 5 && data.feedbackDefaults.worldBurstPoolMobile <= 3,
        `${profile.name}: T4 world-burst pool exceeded budget`);
      assert(feedbackPreview.state.previewCount >= 1 && feedbackPreview.state.lastType === 'checkpoint',
        `${profile.name}: T4 visual preview did not fire`);
      assert(feedbackPreview.wakeState && feedbackPreview.wakeState.previewCount >= 1 &&
        feedbackPreview.wakeState.previewActive === true &&
        feedbackPreview.wakeState.wakeInstances === 2 * feedbackPreview.wakeState.budgetTrail &&
        feedbackPreview.wakeState.sprayInstances === feedbackPreview.wakeState.budgetSpray,
        `${profile.name}: T12 wake/spray visual preview did not render ${JSON.stringify(feedbackPreview.wakeState)}`);
      assert(feedbackPreview.audioState && feedbackPreview.audioState.previewCueCount >= 1 &&
        feedbackPreview.audioState.lastCue === 'checkpoint',
        `${profile.name}: T13 procedural cue preview did not fire`);
      assert(feedbackPreview.state.activeWorldBursts >= 1,
        `${profile.name}: T4 checkpoint world burst not active`);
      assert(feedbackPreview.bannerVisible === true && ['CHECKPOINT', '通過檢查點'].includes(feedbackPreview.bannerText),
        `${profile.name}: T4 checkpoint banner not visible`);
      assert(stateBeforePreview && feedbackPreview.race &&
        stateBeforePreview.phase === feedbackPreview.race.phase &&
        stateBeforePreview.lap === feedbackPreview.race.lap &&
        stateBeforePreview.nextCheckpointIndex === feedbackPreview.race.nextCheckpointIndex,
        `${profile.name}: T4 preview mutated race progress`);

      assert(data.aiRiderVisuals === true && data.aiRiderCount === 3 && data.aiVisualRidersPresent === true,
        `${profile.name}: T5 AI rider visuals missing`);
      assert(data.aiPlayerPhysicsRewritten === false,
        `${profile.name}: T5 AI visual pass rewrote player physics`);

      assert(data.playerRiderVisualVersion === 'V0.11.16-T7' && data.playerRiderPresent === true,
        `${profile.name}: T7 player rider polish missing`);
      assert(data.playerRiderChildCount >= 12,
        `${profile.name}: T7 player rider silhouette incomplete ${data.playerRiderChildCount}`);
      assert(data.aiRiderVisualVersion === 'V0.11.16-T7' && data.aiRiderVersionsMatch === true,
        `${profile.name}: T7 AI rider polish version missing`);
      assert(data.aiRiderMinChildCount >= 12,
        `${profile.name}: T7 AI rider silhouette incomplete ${data.aiRiderMinChildCount}`);

      const wakeBudget = await page.evaluate(() => {
        const quality = window.JETSKI_QUALITY;
        const wake = window.JETSKI_WAKE_SPRAY;
        const old = quality.state.mode;
        const geometry = wake.sprayMesh.geometry, matrix = wake.sprayMesh.instanceMatrix;
        const snapshot = level => {
          quality.setMode(level);
          wake.preview();
          return { level: wake.state.qualityLevel, wake: wake.wakeMesh.count, spray: wake.sprayMesh.count };
        };
        const low = snapshot('low'), high = snapshot('high');
        quality.setMode(old);
        return { low, high, reused: wake.sprayMesh.geometry === geometry && wake.sprayMesh.instanceMatrix === matrix };
      });
      assert(wakeBudget.low.level === 'low' && wakeBudget.low.wake === 4 && wakeBudget.low.spray === 1 &&
        wakeBudget.high.level === 'high' && wakeBudget.high.wake === (profile.mobile ? 6 : 8) &&
        wakeBudget.high.spray === (profile.mobile ? 3 : 4) && wakeBudget.reused,
        profile.name + ': adaptive wake quality budget failed ' + JSON.stringify(wakeBudget));
      data.adaptiveWakeBudget = wakeBudget;
      receipt.profiles.push({ name: profile.name, status: 'PASS', metrics: data });
      await context.close();
    }

    receipt.status = 'PASS';
  } catch (error) {
    receipt.status = 'FAIL';
    receipt.failure = String(error && error.stack || error);
    process.exitCode = 1;
  } finally {
    fs.writeFileSync(path.join(OUT, 'receipt.json'), JSON.stringify(receipt, null, 2));
    if (browser) await browser.close().catch(() => {});
    await new Promise(resolve => server.close(resolve));
    console.log(JSON.stringify(receipt, null, 2));
  }
}

main().catch(error => {
  console.error(error && error.stack || error);
  process.exitCode = 1;
});
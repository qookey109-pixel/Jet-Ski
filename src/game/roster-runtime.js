// V0.11.16 Rider & Craft Select runtime.
// Flow: Main Menu "Start Race" -> Rider & Craft screen -> existing race start.
// Looks: recolors the existing T7 player rider materials, adds tiny accessory
// meshes, and rescales the T11/T16 player craft visual group within a narrow band.
// Handling (T18): loads the chosen craft's numbers from roster-core. The `ski`
// movement parent, live speed and position, AI, checkpoints and scoring are never
// written.
(function (root) {
  'use strict';

  const Core = root.JETSKI_ROSTER_CORE;
  const Manager = root.JETSKI_RACE_MANAGER;
  const THREE = root.THREE;
  if (!Core || !Manager || !THREE || typeof document === 'undefined' || typeof ski === 'undefined') return;

  const VERSION = Core.VERSION;
  const STORAGE = 'swimRing.roster.v01116';

  let selection = Core.sanitizeSelection(null);
  try { selection = Core.sanitizeSelection(localStorage.getItem(STORAGE)); } catch (_) {}

  const state = {
    riderApplied: null,
    craftApplied: null,
    screenOpens: 0,
    racesStartedFromSelect: 0,
    accessoryMeshes: 0,
    handlingApplied: null,
    aiWrites: false,
    raceRuleWrites: false,
    networkAssetFetches: 0
  };

  // ---------------------------------------------------------------- rider ----
  // main.js declares these as classic-script lexical bindings (see cosmetics-runtime).
  const riderMaterials = {
    suit: typeof riderMat !== 'undefined' ? riderMat : null,
    vest: typeof riderVestMat !== 'undefined' ? riderVestMat : null,
    vestPanel: typeof riderVestLightMat !== 'undefined' ? riderVestLightMat : null,
    helmet: typeof riderHelmetMat !== 'undefined' ? riderHelmetMat : null,
    skin: typeof riderSkinMat !== 'undefined' ? riderSkinMat : null
  };
  const riderGroup = ski.getObjectByName ? ski.getObjectByName('V01116PlayerRiderT7') : null;

  function visualMesh(geometry, material, name) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = name;
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    mesh.userData.visualOnly = true;
    return mesh;
  }

  const crestMaterial = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.42, metalness: 0.04 });
  const crestGroup = new THREE.Group();
  crestGroup.name = 'RCSRiderCrest';
  crestGroup.userData.visualOnly = true;
  // riderBody is rotated by PI around Y: its front (visor) is -Z. Helmet centre ~ (0, 0.82, 0).
  const crests = {
    fin: [visualMesh(new THREE.BoxGeometry(0.06, 0.16, 0.46), crestMaterial, 'RCSCrestFin')],
    pods: [
      visualMesh(new THREE.SphereGeometry(0.085, 8, 6), crestMaterial, 'RCSCrestPodL'),
      visualMesh(new THREE.SphereGeometry(0.085, 8, 6), crestMaterial, 'RCSCrestPodR')
    ],
    stripe: [visualMesh(new THREE.BoxGeometry(0.11, 0.035, 0.6), crestMaterial, 'RCSCrestStripe')],
    scarf: [
      visualMesh(new THREE.BoxGeometry(0.48, 0.1, 0.1), crestMaterial, 'RCSCrestScarfWrap'),
      visualMesh(new THREE.BoxGeometry(0.14, 0.06, 0.42), crestMaterial, 'RCSCrestScarfTail')
    ]
  };
  crests.fin[0].position.set(0, 1.03, 0.04);
  crests.pods[0].position.set(-0.31, 0.83, 0.02);
  crests.pods[1].position.set(0.31, 0.83, 0.02);
  crests.stripe[0].position.set(0, 1.01, 0.02);
  crests.scarf[0].position.set(0, 0.47, 0.02);
  crests.scarf[1].position.set(0.08, 0.44, 0.3);
  crests.scarf[1].rotation.set(0.35, 0.18, 0);
  for (const list of Object.values(crests)) for (const mesh of list) { mesh.visible = false; crestGroup.add(mesh); }
  if (riderGroup) riderGroup.add(crestGroup);

  function setColor(material, hex) {
    if (!material || !material.color || typeof material.color.setHex !== 'function') return;
    material.color.setHex(hex);
    material.needsUpdate = true;
  }

  function applyRider(id) {
    const rider = Core.RIDER_BY_ID[Core.sanitizeRider(id)];
    setColor(riderMaterials.suit, rider.suit);
    setColor(riderMaterials.vest, rider.vest);
    setColor(riderMaterials.vestPanel, rider.vestPanel);
    setColor(riderMaterials.helmet, rider.helmet);
    setColor(riderMaterials.skin, rider.skin);
    crestMaterial.color.setHex(rider.crest === 'scarf' ? rider.vest : rider.vestPanel);
    for (const [type, list] of Object.entries(crests)) {
      for (const mesh of list) mesh.visible = rider.crest === type;
    }
    state.riderApplied = rider.id;
    return rider;
  }

  // ---------------------------------------------------------------- craft ----
  const craftGroup = ski.getObjectByName ? ski.getObjectByName('V01116PlayerCraftT11') : null;
  const partAccent = new THREE.MeshStandardMaterial({ color: 0xfff1bd, roughness: 0.38, metalness: 0.02 });
  const partTrim = new THREE.MeshStandardMaterial({ color: 0x0f1720, roughness: 0.5, metalness: 0.12 });
  const partLight = new THREE.MeshStandardMaterial({ color: 0xfff7d6, emissive: 0xffd27a, emissiveIntensity: 0.9, roughness: 0.25 });
  const partsGroup = new THREE.Group();
  partsGroup.name = 'RCSCraftParts';
  partsGroup.userData.visualOnly = true;
  // Craft group front (bow) is +Z.
  const parts = {
    floats: [
      visualMesh(new THREE.CylinderGeometry(0.15, 0.15, 1.7, 10), partAccent, 'RCSFloatL'),
      visualMesh(new THREE.CylinderGeometry(0.15, 0.15, 1.7, 10), partAccent, 'RCSFloatR')
    ],
    fin: [
      visualMesh(new THREE.BoxGeometry(0.07, 0.62, 0.56), partAccent, 'RCSTailFin'),
      visualMesh(new THREE.BoxGeometry(1.06, 0.06, 0.26), partAccent, 'RCSSpoiler')
    ],
    lights: [
      visualMesh(new THREE.SphereGeometry(0.11, 10, 7), partLight, 'RCSHeadlightL'),
      visualMesh(new THREE.SphereGeometry(0.11, 10, 7), partLight, 'RCSHeadlightR'),
      visualMesh(new THREE.BoxGeometry(0.9, 0.08, 0.12), partTrim, 'RCSLightBar')
    ]
  };
  parts.floats[0].rotation.x = Math.PI / 2;
  parts.floats[1].rotation.x = Math.PI / 2;
  parts.floats[0].position.set(-0.98, 0.36, -0.3);
  parts.floats[1].position.set(0.98, 0.36, -0.3);
  parts.fin[0].position.set(0, 1.0, -1.5);
  parts.fin[1].position.set(0, 1.3, -1.62);
  parts.lights[0].position.set(-0.32, 0.74, 1.42);
  parts.lights[1].position.set(0.32, 0.74, 1.42);
  parts.lights[2].position.set(0, 0.7, 1.36);
  for (const list of Object.values(parts)) for (const mesh of list) { mesh.visible = false; partsGroup.add(mesh); }
  if (craftGroup) craftGroup.add(partsGroup);
  state.accessoryMeshes = Object.values(crests).flat().length + Object.values(parts).flat().length;

  function syncPartColors() {
    const cosmetics = root.JETSKI_COSMETICS;
    const livery = cosmetics && cosmetics.livery;
    partAccent.color.setHex(livery && Number.isFinite(livery.accent) ? livery.accent : 0xfff1bd);
    partAccent.needsUpdate = true;
  }

  function applyCraft(id) {
    const craft = Core.CRAFT_BY_ID[Core.sanitizeCraft(id)];
    const scale = Core.craftScale(craft.id);
    if (craftGroup) craftGroup.scale.set(scale.x, scale.y, scale.z);
    for (const [type, list] of Object.entries(parts)) {
      for (const mesh of list) mesh.visible = craft.parts === type;
    }
    syncPartColors();
    state.craftApplied = craft.id;
    return craft;
  }

  // ------------------------------------------------------------- handling ----
  // Both sources stay as shipped; each craft is computed from them, never from the last craft.
  const calibration = root.V0101_CALIBRATION;
  const acceptedContract = calibration && calibration.contract;

  function applyHandling(id) {
    if (typeof physics !== 'undefined' && root.GAME_CONFIG) {
      Object.assign(physics, Core.craftPhysics(root.GAME_CONFIG.physics, id));
    }
    // The yaw and planar layers cache on the contract's identity, so swapping it is enough.
    if (calibration && acceptedContract) calibration.contract = Core.craftContract(acceptedContract, id);
    state.handlingApplied = Core.sanitizeCraft(id);
  }

  function persist() {
    try { localStorage.setItem(STORAGE, Core.serialize(selection)); } catch (_) {}
  }

  function select(next) {
    selection = Core.sanitizeSelection(Object.assign({}, selection, next || {}));
    applyRider(selection.riderId);
    applyCraft(selection.craftId);
    applyHandling(selection.craftId);
    persist();
    render();
    return selection;
  }

  // --------------------------------------------------------------- screen ----
  function hex(value) { return `#${Number(value).toString(16).padStart(6, '0')}`; }

  function riderSvg(rider) {
    return `<svg viewBox="0 0 64 64" aria-hidden="true" class="rcs-art">
      <rect x="18" y="34" width="28" height="26" rx="9" fill="${hex(rider.suit)}"/>
      <rect x="22" y="37" width="20" height="18" rx="5" fill="${hex(rider.vest)}"/>
      <rect x="27" y="41" width="10" height="9" rx="2" fill="${hex(rider.vestPanel)}"/>
      <circle cx="32" cy="24" r="12" fill="${hex(rider.skin)}"/>
      <path d="M19 24a13 13 0 0 1 26 0z" fill="${hex(rider.helmet)}"/>
      <rect x="24" y="23" width="16" height="4" rx="2" fill="#162633"/>
      ${rider.crest === 'fin' ? `<rect x="30" y="6" width="4" height="9" rx="2" fill="${hex(rider.vestPanel)}"/>` : ''}
      ${rider.crest === 'pods' ? `<circle cx="19" cy="21" r="3.5" fill="${hex(rider.vestPanel)}"/><circle cx="45" cy="21" r="3.5" fill="${hex(rider.vestPanel)}"/>` : ''}
      ${rider.crest === 'stripe' ? `<rect x="30" y="11" width="4" height="12" fill="${hex(rider.vestPanel)}"/>` : ''}
      ${rider.crest === 'scarf' ? `<rect x="21" y="33" width="22" height="4" rx="2" fill="${hex(rider.vest)}"/><rect x="40" y="34" width="12" height="3" rx="1.5" fill="${hex(rider.vest)}"/>` : ''}
    </svg>`;
  }

  function craftSvg(craft, primary, accent) {
    const s = Core.craftScale(craft.id);
    const len = 44 * s.z;
    const h = 10 * s.y;
    const x0 = 32 - len / 2;
    const y0 = 40 - h;
    const nose = x0 + len;
    const body = `<path d="M${x0.toFixed(1)} ${y0.toFixed(1)}h${(len * 0.72).toFixed(1)}l${(len * 0.28).toFixed(1)} ${(h * 0.7).toFixed(1)}l-${(len * 0.12).toFixed(1)} ${(h * 0.3).toFixed(1)}H${(x0 + 2).toFixed(1)}z" fill="${primary}"/>`;
    const seat = `<rect x="${(x0 + len * 0.18).toFixed(1)}" y="${(y0 - 4).toFixed(1)}" width="${(len * 0.34).toFixed(1)}" height="4" rx="2" fill="#182029"/>`;
    const bar = `<rect x="${(x0 + len * 0.6).toFixed(1)}" y="${(y0 - 9).toFixed(1)}" width="2.4" height="9" fill="#0f1720"/>`;
    let extra = '';
    if (craft.parts === 'floats') extra = `<rect x="${(x0 + 4).toFixed(1)}" y="${(y0 + h - 3).toFixed(1)}" width="${(len * 0.55).toFixed(1)}" height="5" rx="2.5" fill="${accent}"/>`;
    if (craft.parts === 'fin') extra = `<path d="M${(x0 + 1).toFixed(1)} ${y0.toFixed(1)}l3-9h3l-1 9z" fill="${accent}"/><rect x="${(x0 - 2).toFixed(1)}" y="${(y0 - 10).toFixed(1)}" width="10" height="2" fill="#0f1720"/>`;
    if (craft.parts === 'lights') extra = `<circle cx="${(nose - len * 0.16).toFixed(1)}" cy="${(y0 + 2).toFixed(1)}" r="2.6" fill="#ffd27a"/>`;
    return `<svg viewBox="2 20 60 29" aria-hidden="true" class="rcs-art craft"><rect x="4" y="44" width="56" height="3" rx="1.5" fill="rgba(143,233,255,.35)"/>${body}${seat}${bar}${extra}</svg>`;
  }

  const style = document.createElement('style');
  style.textContent = `
    .rcs-panel{position:fixed;inset:0;z-index:74;display:none;align-items:center;justify-content:flex-end;padding:max(12px,env(safe-area-inset-top)) max(16px,env(safe-area-inset-right)) max(12px,env(safe-area-inset-bottom)) max(16px,env(safe-area-inset-left));background:linear-gradient(90deg,rgba(1,8,16,.12),rgba(1,8,16,.72));font-family:Inter,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;color:#fff}
    .rcs-panel.show{display:flex}
    body.rcs-selecting [data-jr-screen="menu"]{visibility:hidden}
    .rcs-card{width:min(600px,92vw);max-height:calc(100vh - 24px);overflow:auto;padding:22px 24px;border:1px solid rgba(255,255,255,.18);border-radius:24px;background:linear-gradient(145deg,rgba(5,28,45,.95),rgba(3,17,31,.92));box-shadow:0 30px 90px rgba(0,0,0,.44)}
    .rcs-kicker{font-size:11px;font-weight:900;letter-spacing:.24em;color:#8fe9ff;margin-bottom:6px}
    .rcs-title{font-size:clamp(26px,5vw,42px);font-weight:950;line-height:1;margin:0 0 6px}
    .rcs-label{font-size:10px;font-weight:900;letter-spacing:.2em;opacity:.62;margin:14px 0 7px}
    .rcs-grid{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:8px}
    .rcs-grid.crafts{grid-template-columns:repeat(4,minmax(0,1fr))}
    .rcs-option{appearance:none;display:flex;flex-direction:column;align-items:center;gap:4px;min-height:96px;padding:8px 6px;border-radius:16px;border:1px solid rgba(255,255,255,.13);background:rgba(255,255,255,.045);color:#fff;cursor:pointer;text-align:center}
    .rcs-option:focus-visible{outline:2px solid #8ff3ff;outline-offset:2px}
    .rcs-option.selected{border-color:#8ff3ff;background:rgba(143,243,255,.10);box-shadow:inset 0 0 0 1px rgba(143,243,255,.22)}
    .rcs-art{width:52px;height:52px}
    .rcs-art.craft{width:84px;height:40px}
    .rcs-name{font-size:11px;font-weight:950;line-height:1.2}
    .rcs-tag{font-size:9px;opacity:.62;line-height:1.25}
    .rcs-stats{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:5px;width:100%;margin-top:auto}
    .rcs-stat{font-size:9px;font-weight:800;line-height:1.2;white-space:nowrap;opacity:.86}
    .rcs-stat i{display:block;height:3px;margin-top:2px;border-radius:2px;background:linear-gradient(90deg,#8ff3ff var(--v),rgba(255,255,255,.16) var(--v))}
    .rcs-summary{margin-top:14px;font-size:12px;line-height:1.5;opacity:.78}
    .rcs-actions{display:flex;gap:10px;justify-content:flex-end;flex-wrap:wrap;margin-top:14px}
    @media(max-height:480px){.rcs-art.craft{width:68px;height:32px}.rcs-card{padding:12px 16px}.rcs-kicker{margin-bottom:2px}.rcs-title{font-size:22px;margin-bottom:2px}.rcs-option{min-height:62px;padding:4px;gap:2px}.rcs-art{width:34px;height:34px}.rcs-tag{display:none}.rcs-label{margin:6px 0 4px}.rcs-summary{margin-top:6px;font-size:11px}.rcs-actions{margin-top:6px}}
    @media(max-width:560px){.rcs-grid{grid-template-columns:repeat(3,minmax(0,1fr))}.rcs-grid.crafts{grid-template-columns:repeat(2,minmax(0,1fr))}}
  `;
  document.head.appendChild(style);

  const panel = document.createElement('div');
  panel.className = 'rcs-panel';
  panel.dataset.rosterScreen = '1';
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-label', 'Rider and craft select');
  panel.innerHTML = `
    <div class="rcs-card">
      <div class="rcs-kicker">RIDER &amp; CRAFT</div>
      <h2 class="rcs-title">CHOOSE YOUR RIDE</h2>
      <div class="rcs-label">RIDER</div>
      <div class="rcs-grid" data-roster-riders></div>
      <div class="rcs-label">CRAFT</div>
      <div class="rcs-grid crafts" data-roster-crafts></div>
      <div class="rcs-summary" data-roster-summary></div>
      <div class="rcs-actions">
        <button type="button" class="jr-btn" data-roster-action="back">Back</button>
        <button type="button" class="jr-btn primary" data-roster-action="race">Race</button>
      </div>
    </div>`;
  document.body.appendChild(panel);

  const riderGrid = panel.querySelector('[data-roster-riders]');
  const craftGrid = panel.querySelector('[data-roster-crafts]');
  const summary = panel.querySelector('[data-roster-summary]');

  // Top speed, acceleration and turning out of 5, so the trade-off shows before the race.
  function statRow(craftId) {
    const row = document.createElement('span');
    row.className = 'rcs-stats';
    const stats = Core.handlingFor(craftId).stats;
    for (const { key, label } of Core.STATS) {
      const cell = document.createElement('span');
      cell.className = 'rcs-stat';
      cell.dataset.craftStat = key;
      const name = document.createElement('span');
      name.textContent = label;
      const bar = document.createElement('i');
      bar.setAttribute('aria-hidden', 'true');
      bar.style.setProperty('--v', `${stats[key] * 20}%`);
      cell.append(name, document.createTextNode(` ${stats[key]}`), bar);
      row.appendChild(cell);
    }
    return row;
  }

  function optionButton(kind, item, selected, art) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = `rcs-option${selected ? ' selected' : ''}`;
    button.dataset.rosterKind = kind;
    button.dataset.rosterId = item.id;
    button.setAttribute('aria-pressed', selected ? 'true' : 'false');
    button.innerHTML = `${art}<span class="rcs-name"></span><span class="rcs-tag"></span>`;
    // Text nodes stay exact strings so the zh-Hant layer can translate them.
    button.querySelector('.rcs-name').textContent = item.name;
    button.querySelector('.rcs-tag').textContent = item.tagline;
    if (kind === 'craft') button.appendChild(statRow(item.id));
    button.addEventListener('click', () => select(kind === 'rider' ? { riderId: item.id } : { craftId: item.id }));
    return button;
  }

  function render() {
    const cosmetics = root.JETSKI_COSMETICS;
    const livery = cosmetics && cosmetics.livery;
    const primary = hex(livery ? livery.primary : 0xff8a2b);
    const accent = hex(livery ? livery.accent : 0xfff1bd);
    riderGrid.innerHTML = '';
    for (const rider of Core.RIDERS) riderGrid.appendChild(optionButton('rider', rider, rider.id === selection.riderId, riderSvg(rider)));
    craftGrid.innerHTML = '';
    for (const craft of Core.CRAFTS) craftGrid.appendChild(optionButton('craft', craft, craft.id === selection.craftId, craftSvg(craft, primary, accent)));
    const event = Manager.selectedEvent;
    summary.innerHTML = '';
    const parts = [
      ['RIDER', Core.RIDER_BY_ID[selection.riderId].name],
      ['CRAFT', Core.CRAFT_BY_ID[selection.craftId].name],
      ['TRACK', event && event.name ? event.name : '']
    ];
    parts.forEach(([label, value], i) => {
      if (!value) return;
      if (i) summary.appendChild(document.createTextNode(' · '));
      const l = document.createElement('span');
      l.textContent = label;
      l.style.opacity = '.6';
      const v = document.createElement('strong');
      v.textContent = value;
      summary.append(l, document.createTextNode(' '), v);
    });
  }

  let lastFocus = null;
  function open() {
    state.screenOpens += 1;
    lastFocus = document.activeElement;
    render();
    panel.classList.add('show');
    document.body.classList.add('rcs-selecting');
    const race = panel.querySelector('[data-roster-action="race"]');
    if (race && typeof race.focus === 'function') race.focus({ preventScroll: true });
  }

  function close() {
    panel.classList.remove('show');
    document.body.classList.remove('rcs-selecting');
    if (lastFocus && typeof lastFocus.focus === 'function' && document.contains(lastFocus)) lastFocus.focus({ preventScroll: true });
  }

  function confirmAndRace() {
    close();
    state.racesStartedFromSelect += 1;
    Manager.startRace();
  }

  panel.querySelector('[data-roster-action="back"]').addEventListener('click', close);
  panel.querySelector('[data-roster-action="race"]').addEventListener('click', confirmAndRace);

  panel.addEventListener('keydown', event => {
    if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); close(); return; }
    if (event.key === 'Enter' && event.target === panel) { event.preventDefault(); confirmAndRace(); }
  });

  // Main Menu "Start Race" opens this screen first; the confirm button then
  // calls the unchanged Manager.startRace(). Restart / Race Again / Next Race /
  // onboarding start keep their direct path with the saved selection.
  document.addEventListener('click', event => {
    const target = event.target && event.target.closest
      ? event.target.closest('[data-jr-screen="menu"] [data-jr-action="start"]') : null;
    if (!target || Manager.state.phase !== 'menu') return;
    event.preventDefault();
    event.stopImmediatePropagation();
    open();
  }, true);

  function installMenuButton() {
    const target = document.querySelector('[data-jr-screen="menu"] .jr-actions');
    if (!target || target.querySelector('[data-roster-open]')) return;
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'jr-btn';
    button.dataset.rosterOpen = '1';
    button.textContent = 'Rider & Craft';
    button.addEventListener('click', open);
    target.appendChild(button);
  }

  // Garage livery changes repaint craft parts to the new accent.
  document.addEventListener('click', event => {
    const card = event.target && event.target.closest ? event.target.closest('.jr-livery-card') : null;
    if (card) setTimeout(() => { syncPartColors(); if (panel.classList.contains('show')) render(); }, 0);
  });

  installMenuButton();
  applyRider(selection.riderId);
  applyCraft(selection.craftId);
  applyHandling(selection.craftId);

  root.JETSKI_ROSTER = {
    version: VERSION,
    storageKey: STORAGE,
    state,
    get selection() { return selection; },
    get rider() { return Core.RIDER_BY_ID[selection.riderId]; },
    get craft() { return Core.CRAFT_BY_ID[selection.craftId]; },
    get isOpen() { return panel.classList.contains('show'); },
    select,
    open,
    close,
    confirmAndRace,
    ridersVisualOnly: true,
    craftHandling: true,
    defaultCraftHandlingUnchanged: true,
    massUntouched: true,
    collisionAdded: false,
    aiMovementUntouched: true,
    raceRulesUntouched: true,
    runtimeLoaderAdded: false
  };
})(typeof window !== 'undefined' ? window : globalThis);

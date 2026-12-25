// V0.11.16 Rider & Craft Select: pure roster data + selection policy.
// Riders are looks only. Crafts also trade top speed, acceleration and turning (T18).
// Wave Dart drives on GAME_CONFIG.physics as it stands; the other three are multipliers
// around it. All four share the launch surge, scaled by accel. Mass, buoyancy, collision, Boost and AI are the same for all.
(function (root) {
  'use strict';

  const VERSION = 'V0.11.16-RCS';

  // Original player riders. CORAL / TIDE / MANGO stay reserved for the AI rivals.
  // KAI keeps the exact T7 rider palette so the default look is unchanged.
  const RIDERS = Object.freeze([
    Object.freeze({
      id: 'kai', name: 'KAI', tagline: 'Rookie wave chaser', crest: 'none',
      suit: 0x2463eb, vest: 0xffd447, vestPanel: 0xfff3be, helmet: 0x173d8f, skin: 0xf2c6a0
    }),
    Object.freeze({
      id: 'nalu', name: 'NALU', tagline: 'Reef-born racer', crest: 'fin',
      suit: 0x0f766e, vest: 0x5eead4, vestPanel: 0xecfeff, helmet: 0x134e4a, skin: 0xc68642
    }),
    Object.freeze({
      id: 'riko', name: 'RIKO', tagline: 'Harbor street star', crest: 'pods',
      suit: 0x9d174d, vest: 0xf472b6, vestPanel: 0xfde2f3, helmet: 0x581c87, skin: 0xe0ac69
    }),
    Object.freeze({
      id: 'atlas', name: 'ATLAS', tagline: 'Storm-season veteran', crest: 'stripe',
      suit: 0x1f2937, vest: 0xa3e635, vestPanel: 0xecfccb, helmet: 0x111827, skin: 0x8d5524
    }),
    Object.freeze({
      id: 'sol', name: 'SOL', tagline: 'Sunset coast drifter', crest: 'scarf',
      suit: 0xb45309, vest: 0xfde68a, vestPanel: 0xfffbeb, helmet: 0x7c2d12, skin: 0xffdbac
    })
  ]);

  // Craft styles change silhouette and add small visual parts on the existing
  // shell. Scale stays inside a narrow band so the rider still sits on the seat
  // and the wake/spray anchors stay plausible.
  const CRAFTS = Object.freeze([
    Object.freeze({
      id: 'wave-dart', name: 'Wave Dart', tagline: 'Classic balanced hull',
      parts: 'none', scale: Object.freeze({ x: 1, y: 1, z: 1 })
    }),
    Object.freeze({
      id: 'reef-cruiser', name: 'Reef Cruiser', tagline: 'Fast launch, steady grip',
      parts: 'floats', scale: Object.freeze({ x: 1.08, y: 0.96, z: 1.05 })
    }),
    Object.freeze({
      id: 'storm-fin', name: 'Storm Fin', tagline: 'Highest top speed, wide turns',
      parts: 'fin', scale: Object.freeze({ x: 0.94, y: 1, z: 1.1 })
    }),
    Object.freeze({
      id: 'lagoon-hopper', name: 'Lagoon Hopper', tagline: 'Sharpest turns, lower top speed',
      parts: 'lights', scale: Object.freeze({ x: 1.02, y: 1.06, z: 0.92 })
    })
  ]);

  // Multipliers on the accepted values. top = maxSpeed; accel = engine push; turn = steering
  // force and turn-rate limit; grip = how quickly a slide settles; brake; landing = share of
  // the usual speed loss after a jump. stats are the 1-5 bars on the select screen.
  const HANDLING = Object.freeze({
    'wave-dart': Object.freeze({ top: 1, accel: 1, turn: 1, grip: 1, brake: 1, landing: 1,
      stats: Object.freeze({ top: 3, accel: 3, turn: 3 }) }),
    'reef-cruiser': Object.freeze({ top: 0.965, accel: 1.28, turn: 0.94, grip: 1.25, brake: 1.12, landing: 0.7,
      stats: Object.freeze({ top: 2, accel: 5, turn: 2 }) }),
    'storm-fin': Object.freeze({ top: 1.06, accel: 0.88, turn: 0.92, grip: 1.05, brake: 0.94, landing: 1.1,
      stats: Object.freeze({ top: 5, accel: 2, turn: 2 }) }),
    'lagoon-hopper': Object.freeze({ top: 0.95, accel: 1.08, turn: 1.18, grip: 0.9, brake: 1, landing: 1,
      stats: Object.freeze({ top: 1, accel: 4, turn: 5 }) })
  });

  const STATS = Object.freeze([
    Object.freeze({ key: 'top', label: 'SPEED' }),
    Object.freeze({ key: 'accel', label: 'ACCEL' }),
    Object.freeze({ key: 'turn', label: 'TURN' })
  ]);

  function indexById(list) {
    return Object.freeze(list.reduce((map, item) => { map[item.id] = item; return map; }, {}));
  }

  const RIDER_BY_ID = indexById(RIDERS);
  const CRAFT_BY_ID = indexById(CRAFTS);
  const RESERVED_AI_IDS = Object.freeze(['coral', 'tide', 'mango']);
  const SCALE_MIN = 0.9;
  const SCALE_MAX = 1.12;

  function has(map, id) {
    return typeof id === 'string' && Object.prototype.hasOwnProperty.call(map, id);
  }

  function sanitizeRider(id) {
    return has(RIDER_BY_ID, id) ? id : RIDERS[0].id;
  }

  function sanitizeCraft(id) {
    return has(CRAFT_BY_ID, id) ? id : CRAFTS[0].id;
  }

  function sanitizeSelection(value) {
    let raw = value;
    if (typeof raw === 'string') {
      try { raw = JSON.parse(raw); } catch (_) { raw = null; }
    }
    const v = raw && typeof raw === 'object' ? raw : {};
    return Object.freeze({ riderId: sanitizeRider(v.riderId), craftId: sanitizeCraft(v.craftId) });
  }

  function serialize(selection) {
    const s = sanitizeSelection(selection);
    return JSON.stringify({ riderId: s.riderId, craftId: s.craftId });
  }

  function cycle(list, currentId, step) {
    const index = Math.max(0, list.findIndex(item => item.id === currentId));
    const n = list.length;
    return list[(((index + (step | 0)) % n) + n) % n].id;
  }

  function nextRider(currentId, step) { return cycle(RIDERS, currentId, step == null ? 1 : step); }
  function nextCraft(currentId, step) { return cycle(CRAFTS, currentId, step == null ? 1 : step); }

  function clampScale(value) {
    const n = Number(value);
    if (!Number.isFinite(n)) return 1;
    return Math.max(SCALE_MIN, Math.min(SCALE_MAX, n));
  }

  function craftScale(id) {
    const craft = CRAFT_BY_ID[sanitizeCraft(id)];
    return Object.freeze({ x: clampScale(craft.scale.x), y: clampScale(craft.scale.y), z: clampScale(craft.scale.z) });
  }

  function handlingFor(id) { return HANDLING[sanitizeCraft(id)]; }

  function scaled(source, factors) {
    const out = Object.assign({}, source);
    for (const [key, factor] of Object.entries(factors)) {
      if (Number.isFinite(source[key])) out[key] = source[key] * factor;
    }
    return out;
  }

  // GAME_CONFIG.physics in, the chosen craft's values out. The input is never changed.
  function craftPhysics(base, id) {
    const h = handlingFor(id);
    return scaled(base, {
      maxSpeed: h.top,
      launchAcceleration: h.accel,
      highSpeedAcceleration: h.accel,
      launchSurge: h.accel,
      brakeDeceleration: h.brake,
      lowSpeedSteerRate: h.turn,
      midSpeedSteerRate: h.turn,
      highSpeedSteerRate: h.turn,
      slipGripLowSpeed: h.grip,
      slipGripHighSpeed: h.grip,
      landingSpeedLoss: h.landing,
      hardLandingSpeedLoss: h.landing
    });
  }

  // The 9-Point+ yaw model reads its steering numbers from the calibration contract. The
  // default craft gets the accepted contract object itself; others get a scaled copy.
  function craftContract(base, id) {
    const h = handlingFor(id);
    if (!base || h.turn === 1) return base;
    return Object.assign({}, base, {
      steering: scaled(base.steering || {}, { maxSteeringForceN: h.turn, maxYawMomentNm: h.turn }),
      responseLimits: scaled(base.responseLimits || {}, { maxYawRate: h.turn, maxYawAcceleration: h.turn })
    });
  }

  const api = {
    VERSION,
    RIDERS,
    CRAFTS,
    HANDLING,
    STATS,
    RIDER_BY_ID,
    CRAFT_BY_ID,
    RESERVED_AI_IDS,
    SCALE_MIN,
    SCALE_MAX,
    sanitizeRider,
    sanitizeCraft,
    sanitizeSelection,
    serialize,
    nextRider,
    nextCraft,
    craftScale,
    handlingFor,
    craftPhysics,
    craftContract,
    ridersVisualOnly: true,
    craftHandling: true,
    defaultCraftHandlingUnchanged: true,
    massUntouched: true,
    collisionAdded: false,
    aiMovementUntouched: true,
    raceRulesUntouched: true
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.JETSKI_ROSTER_CORE = api;
})(typeof window !== 'undefined' ? window : globalThis);

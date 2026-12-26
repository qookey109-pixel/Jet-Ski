// V0.11.6 Multi-race catalog + championship progression pure core.
(function (root) {
  'use strict';

  const VERSION = 'V0.11.6';
  const PROFILE_VERSION = 3;
  const Race = root.JETSKI_RACE_COURSE ||
    (typeof require === 'function' ? require('./race-course.js') : null);

  // To add a track, add one track({...}) entry before the finale:
  //   format 'loop'    laps around a closed route; the first point is start and finish
  //   format 'sprint'  one run from the first point to the last point
  //   route            [x, z] metres in open water, or [along, offshore] metres when coastal
  //   theme            optional scenery id from src/rendering/themed-track-core.js
  // Menu, unlocks, stars, tier, rules, AI, gates, scenery and records follow from the entry.
  function track(spec) {
    const sprint = spec.format === 'sprint';
    const last = spec.route.length - 1;
    const points = spec.route.map(([a, b], i) => {
      const id = i === 0 ? 'start' : `cp${i}`;
      const label = i === 0 ? (sprint ? 'START' : 'START / FINISH')
        : sprint && i === last ? 'FINISH' : `${spec.gateLabel || 'GATE'} ${i}`;
      return Object.freeze(spec.coastal
        ? { id, label, along: a, offshore: b, right: a - spec.route[0][0], forward: b - spec.route[0][1] }
        : { id, label, x: a, z: b });
    });
    const event = {
      id: spec.id,
      name: spec.name,
      subtitle: spec.subtitle,
      theme: spec.theme || null,
      format: sprint ? 'sprint' : 'loop',
      worldMode: spec.worldMode || 'open-sea',
      seaState: spec.seaState || 'normal',
      laps: sprint ? 1 : Math.max(1, spec.laps | 0),
      laneHalfWidth: spec.laneHalfWidth || 11.5,
      relative: Boolean(spec.coastal),
      coastal: Boolean(spec.coastal),
      finale: Boolean(spec.finale),
      points: Object.freeze(points)
    };
    event.routeKey = routeKey(event);
    return Object.freeze(event);
  }

  // Fingerprint of what a lap time depends on. A personal best or ghost only counts for the
  // route it was driven on, so changing a route retires its old record by itself. The gate
  // width is part of it: records from when a gate counted from 16 m away, on any side of it,
  // rode shorter lines.
  function routeKey(event) {
    const text = [event.format, event.laps, event.relative ? 'relative' : 'fixed', `arch${Race.gateHalfWidth(event)}`]
      .concat(event.points.map(p => event.relative
        ? `${finite(p.along, p.right)},${finite(p.offshore, p.forward)}` : `${p.x},${p.z}`)).join('|');
    let hash = 2166136261;
    for (let i = 0; i < text.length; i++) hash = Math.imul(hash ^ text.charCodeAt(i), 16777619) >>> 0;
    return hash.toString(36);
  }

  // One tour, in order. The finale is always last.
  const EVENTS = Object.freeze([
    track({
      id: 'open-sea-circuit',
      name: 'Open Sea Circuit',
      subtitle: 'Island bay loop',
      format: 'loop',
      laps: 2,
      seaState: 'normal',
      laneHalfWidth: 14,
      route: [
        [0, 138], [85, 127], [145, 66], [125, -13], [164, -85], [103, -147], [13, -123],
        [-72, -158], [-149, -99], [-127, -11], [-162, 66], [-88, 129]
      ]
    }),
    track({
      id: 'harbor-city-sprint',
      name: 'Harbor City Circuit',
      subtitle: 'Breakwater chicanes',
      theme: 'harbor',
      format: 'loop',
      laps: 2,
      seaState: 'calm',
      route: [
        [0, 130], [92, 118], [150, 52], [104, -12], [152, -86], [70, -142], [-56, -126],
        [-136, -40], [-96, 70]
      ]
    }),
    track({
      id: 'sunset-coast-cruise',
      name: 'Sunset Coast Cruise',
      subtitle: 'Sea arches into the setting sun',
      theme: 'sunset',
      format: 'sprint',
      seaState: 'calm',
      route: [
        [0, 0], [75, 130], [207, 178], [272, 290], [186, 413], [41, 452], [-29, 573], [57, 696],
        [169, 761], [194, 899], [86, 989], [24, 1169]
      ]
    }),
    track({
      id: 'waikiki-offshore',
      name: 'Waikīkī Offshore Sprint',
      subtitle: 'Along the Oʻahu shore to Diamond Head',
      theme: 'waikiki',
      format: 'sprint',
      worldMode: 'hawaii-coast',
      seaState: 'normal',
      coastal: true,
      laneHalfWidth: 14,
      route: [
        [-820, 130], [-720, 170], [-640, 260], [-530, 300], [-430, 230], [-360, 140], [-250, 120],
        [-170, 200], [-90, 290], [10, 270], [80, 170], [180, 140], [290, 220], [400, 130]
      ]
    }),
    track({
      id: 'glacier-drift',
      name: 'Glacier Drift',
      subtitle: 'Iceberg slalom',
      theme: 'glacier',
      format: 'loop',
      laps: 2,
      seaState: 'calm',
      route: [
        [0, 140], [96, 104], [64, 28], [150, -30], [96, -118], [-12, -96], [-106, -146],
        [-158, -48], [-98, 54]
      ]
    }),
    track({
      id: 'jungle-canyon-run',
      name: 'Jungle Canyon Run',
      subtitle: 'Winding river down to the sea',
      theme: 'jungle',
      format: 'sprint',
      seaState: 'calm',
      route: [
        [0, 0], [28, 106], [127, 142], [209, 85], [304, 140], [277, 241], [161, 272], [115, 372],
        [196, 453], [316, 443], [371, 538], [289, 619], [186, 657], [186, 777], [237, 918]
      ]
    }),
    track({
      id: 'qixingtan-bluewater',
      name: 'Qixingtan Bluewater Run',
      subtitle: 'Hualien bay, deep water to the lighthouse',
      theme: 'qixingtan',
      format: 'sprint',
      worldMode: 'taiwan-coast',
      seaState: 'normal',
      coastal: true,
      laneHalfWidth: 14,
      // South-east along the bay, from the beach to Qilaibi, the cape with the lighthouse.
      route: [
        [-500, 120], [-610, 140], [-700, 230], [-780, 330], [-900, 350], [-980, 260], [-1050, 160],
        [-1160, 130], [-1260, 200], [-1330, 300], [-1440, 320], [-1530, 230], [-1600, 140],
        [-1710, 150], [-1820, 230], [-1940, 120]
      ]
    }),
    track({
      id: 'volcano-isle-loop',
      name: 'Volcano Isle Loop',
      subtitle: 'Lava ring',
      theme: 'volcano',
      format: 'loop',
      laps: 2,
      seaState: 'normal',
      route: [
        [0, 150], [112, 112], [168, 8], [118, -98], [6, -164], [-110, -112], [-160, -6],
        [-104, 104]
      ]
    }),
    track({
      id: 'pacific-crown-final',
      name: 'Pacific Crown Final',
      subtitle: 'Rough ocean championship final',
      theme: 'crown',
      format: 'loop',
      laps: 3,
      seaState: 'rough',
      laneHalfWidth: 14,
      finale: true,
      gateLabel: 'CROWN',
      route: [
        [0, 132], [86, 123], [146, 67], [84, 14], [150, -53], [104, -128], [12, -151], [-81, -123],
        [-148, -56], [-84, 5], [-150, 72], [-81, 127]
      ]
    })
  ]);

  const EVENT_BY_ID = Object.freeze(EVENTS.reduce((map, event) => {
    map[event.id] = event;
    return map;
  }, {}));

  // This many tour stops are open from the start. Every other stop opens when one more
  // track is finished for the first time, and the finale when all the others are finished.
  const OPEN_AT_START = 3;
  const MAX_STARS = EVENTS.length * 3;

  // Saves from before the tour (profile version 1-2). These five tracks were always open,
  // the other four had their own 12-star tier, and records carried no route key.
  const LEGACY = Object.freeze({
    alwaysOpen: Object.freeze(['harbor-city-sprint', 'jungle-canyon-run', 'volcano-isle-loop', 'sunset-coast-cruise', 'glacier-drift']),
    championship: Object.freeze(['open-sea-circuit', 'waikiki-offshore', 'qixingtan-bluewater', 'pacific-crown-final']),
    routeKeys: Object.freeze({
      'open-sea-circuit': '8ut3tw',
      'waikiki-offshore': 'g1pe71',
      'qixingtan-bluewater': '1oiwa87',
      'pacific-crown-final': 'rm1ivc',
      'harbor-city-sprint': '1a6v0ab',
      'jungle-canyon-run': '2e1crr',
      'volcano-isle-loop': '6niuqi',
      'sunset-coast-cruise': 'fl7kra',
      'glacier-drift': 'yf7rf3'
    })
  });

  const TIERS = Object.freeze(['QUALIFYING', 'BRONZE', 'SILVER', 'GOLD', 'PACIFIC CROWN']);

  function finite(value, fallback) {
    return Number.isFinite(value) ? Number(value) : fallback;
  }

  function getEvent(id) {
    return EVENT_BY_ID[id] || EVENTS[0];
  }

  function transformRelativePoint(point, anchor, heading) {
    const a = anchor || { x: 0, z: 0 };
    const yaw = finite(heading, 0);
    const forward = finite(point && point.forward, 0);
    const right = finite(point && point.right, 0);
    const forwardX = Math.sin(yaw);
    const forwardZ = Math.cos(yaw);
    const rightX = Math.cos(yaw);
    const rightZ = -Math.sin(yaw);
    return {
      id: point.id,
      label: point.label,
      x: finite(a.x, 0) + forwardX * forward + rightX * right,
      z: finite(a.z, 0) + forwardZ * forward + rightZ * right
    };
  }

  function courseFrom(event, checkpoints, shore) {
    return {
      id: event.id,
      name: event.name,
      subtitle: event.subtitle,
      format: event.format,
      worldMode: event.worldMode,
      seaState: event.seaState,
      laps: event.laps,
      laneHalfWidth: event.laneHalfWidth,
      finale: event.finale,
      theme: event.theme,
      checkpoints,
      shore: shore || null
    };
  }

  function buildCourse(eventOrId, anchor, heading) {
    const event = typeof eventOrId === 'string' ? getEvent(eventOrId) : (eventOrId || EVENTS[0]);
    return courseFrom(event, event.relative
      ? event.points.map(point => transformRelativePoint(point, anchor, heading))
      : event.points.map(point => ({ id: point.id, label: point.label, x: point.x, z: point.z })));
  }

  // Coast tracks: route and shore line already fitted to the real coastline
  // (src/game/coast-route-core.js), moved into the current floating-origin frame.
  function buildCoastCourse(event, fitted, offset) {
    const ox = finite(offset && offset.x, 0), oz = finite(offset && offset.z, 0);
    return courseFrom(event,
      event.points.map((point, i) => ({ id: point.id, label: point.label, x: fitted.points[i].x - ox, z: fitted.points[i].z - oz })),
      fitted.shore.map(p => ({ x: p.x - ox, z: p.z - oz, nx: p.nx, nz: p.nz })));
  }

  function openEventIds(completions) {
    const stops = EVENTS.filter(event => !event.finale);
    const finished = stops.filter(event => (completions[event.id] || 0) > 0).length;
    return EVENTS.filter(event => event.finale
      ? finished === stops.length
      : stops.indexOf(event) < OPEN_AT_START + finished).map(event => event.id);
  }

  // How many tracks still have to be finished for the first time before this one opens.
  function tracksToUnlock(profile, eventId) {
    if (isUnlocked(profile, eventId)) return 0;
    const p = sanitizeProfile(profile);
    const stops = EVENTS.filter(event => !event.finale);
    const finished = stops.filter(event => p.completions[event.id]).length;
    const index = stops.findIndex(event => event.id === eventId);
    return index < 0 ? stops.length - finished : index + 1 - OPEN_AT_START - finished;
  }

  function createProfile() {
    return {
      version: PROFILE_VERSION,
      unlocked: openEventIds({}),
      bestTimes: {},
      bestRoutes: {},
      retiredTimes: {},
      completions: {},
      stars: {},
      bestTier: TIERS[0],
      totalFinishes: 0
    };
  }

  function sanitizeProfile(input) {
    const base = createProfile();
    if (!input || typeof input !== 'object') return base;
    const legacy = !(Number(input.version) >= 3);
    const read = (key, id) => Number(input[key] && input[key][id]);
    for (const event of EVENTS) {
      const best = read('bestTimes', event.id);
      if (Number.isFinite(best) && best > 0) {
        const key = legacy ? LEGACY.routeKeys[event.id] : String(input.bestRoutes && input.bestRoutes[event.id] || '');
        if (key === event.routeKey) {
          base.bestTimes[event.id] = best;
          base.bestRoutes[event.id] = event.routeKey;
        } else base.retiredTimes[event.id] = best;
      }
      const retired = read('retiredTimes', event.id);
      if (Number.isFinite(retired) && retired > 0 && !base.retiredTimes[event.id]) base.retiredTimes[event.id] = retired;
      const completions = Math.max(0, Math.floor(read('completions', event.id) || 0));
      if (completions) base.completions[event.id] = completions;
      const stars = Math.max(0, Math.min(3, Math.floor(read('stars', event.id) || 0)));
      if (stars) base.stars[event.id] = stars;
    }
    const open = new Set([
      ...(Array.isArray(input.unlocked) ? input.unlocked : []),
      ...(legacy ? LEGACY.alwaysOpen : []),
      ...openEventIds(base.completions)
    ]);
    base.unlocked = EVENTS.filter(event => open.has(event.id)).map(event => event.id);
    base.totalFinishes = Math.max(0, Math.floor(Number(input.totalFinishes) || 0));
    // A title that was already won stays won, also when tracks are added later.
    base.bestTier = bestOf(TIERS.includes(input.bestTier) ? input.bestTier : TIERS[0],
      legacy ? tierFor(base, LEGACY.championship) : TIERS[0]);
    return base;
  }

  function isUnlocked(profile, eventId) {
    const p = profile || createProfile();
    return Array.isArray(p.unlocked) && p.unlocked.includes(eventId);
  }

  function starsForPlacement(placement) {
    const place = Math.max(1, Math.floor(finite(placement, 4)));
    return place === 1 ? 3 : place === 2 ? 2 : 1;
  }

  function totalStars(profile) {
    const p = sanitizeProfile(profile);
    return EVENTS.reduce((sum, event) => sum + (p.stars[event.id] || 0), 0);
  }

  function completedCount(profile) {
    const p = sanitizeProfile(profile);
    return EVENTS.filter(event => (p.completions[event.id] || 0) > 0).length;
  }

  function bestOf(a, b) {
    return TIERS.indexOf(a) >= TIERS.indexOf(b) ? a : b;
  }

  // Tier over a set of events, as a share of its stars: 11/12, 9/12 and 6/12.
  function tierFor(profile, ids) {
    const finale = ids.find(id => EVENT_BY_ID[id].finale);
    if (!(profile.completions[finale] > 0)) return TIERS[0];
    const share = ids.reduce((sum, id) => sum + (profile.stars[id] || 0), 0) / (ids.length * 3);
    return share >= 11 / 12 ? TIERS[4] : share >= 9 / 12 ? TIERS[3] : share >= 6 / 12 ? TIERS[2] : TIERS[1];
  }

  function recordResult(profile, result) {
    const p = sanitizeProfile(profile);
    const r = result || {};
    const event = getEvent(r.eventId);
    if (!r.finished || !isUnlocked(p, event.id)) return { profile: p, unlockedEventId: null, newBest: false, starsEarned: 0 };

    const elapsedMs = Math.max(1, finite(r.elapsedMs, Infinity));
    const previousBest = p.bestTimes[event.id];
    // recordEligible is false when the player changed the wave size: stars count, the time does not.
    const newBest = r.recordEligible !== false && Number.isFinite(elapsedMs) && (!previousBest || elapsedMs < previousBest);
    if (newBest) {
      p.bestTimes[event.id] = elapsedMs;
      p.bestRoutes[event.id] = event.routeKey;
    }
    p.completions[event.id] = (p.completions[event.id] || 0) + 1;
    p.totalFinishes += 1;
    const starsEarned = starsForPlacement(r.placement);
    p.stars[event.id] = Math.max(p.stars[event.id] || 0, starsEarned);

    const unlockedEventId = openEventIds(p.completions).find(id => !p.unlocked.includes(id)) || null;
    p.bestTier = championshipTier(p);
    return { profile: sanitizeProfile(p), unlockedEventId, newBest, starsEarned };
  }

  // The next open stop after this one; from the end of the tour, the first unfinished stop.
  function nextEventId(profile, currentId) {
    const p = sanitizeProfile(profile);
    const index = EVENTS.findIndex(item => item.id === currentId);
    const next = EVENTS.slice(index + 1).find(event => p.unlocked.includes(event.id)) ||
      EVENTS.find(event => event.id !== currentId && p.unlocked.includes(event.id) && !p.completions[event.id]);
    return next ? next.id : null;
  }

  function campaignComplete(profile) {
    return completedCount(profile) === EVENTS.length;
  }

  function championshipTier(profile) {
    const p = sanitizeProfile(profile);
    return bestOf(p.bestTier, tierFor(p, EVENTS.map(event => event.id)));
  }

  const api = {
    VERSION,
    PROFILE_VERSION,
    EVENTS,
    EVENT_BY_ID,
    OPEN_AT_START,
    MAX_STARS,
    TIERS,
    LEGACY,
    getEvent,
    track,
    routeKey,
    transformRelativePoint,
    buildCourse,
    buildCoastCourse,
    createProfile,
    sanitizeProfile,
    isUnlocked,
    tracksToUnlock,
    starsForPlacement,
    totalStars,
    completedCount,
    recordResult,
    nextEventId,
    campaignComplete,
    championshipTier
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.JETSKI_PROGRESSION_CORE = api;
})(typeof window !== 'undefined' ? window : globalThis);

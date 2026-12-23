// V0.11.6 Multi-race catalog + championship progression pure core.
(function (root) {
  'use strict';

  const VERSION = 'V0.11.6';
  const PROFILE_VERSION = 2;

  function freezePoints(points) {
    return Object.freeze(points.map(point => Object.freeze(Object.assign({}, point))));
  }

  const EVENTS = Object.freeze([
    Object.freeze({
      id: 'open-sea-circuit',
      name: 'Open Sea Circuit',
      subtitle: 'Grand ocean loop · 2 laps',
      worldMode: 'open-sea',
      seaState: 'normal',
      laps: 2,
      checkpointRadiusM: 16,
      relative: false,
      points: freezePoints([
        { id: 'start', label: 'START / FINISH', x: 0, z: 115 },
        { id: 'cp1', label: 'GATE 1', x: 70, z: 94 },
        { id: 'cp2', label: 'GATE 2', x: 119, z: 34 },
        { id: 'cp3', label: 'GATE 3', x: 106, z: -52 },
        { id: 'cp4', label: 'GATE 4', x: 29, z: -119 },
        { id: 'cp5', label: 'GATE 5', x: -65, z: -106 },
        { id: 'cp6', label: 'GATE 6', x: -121, z: -31 },
        { id: 'cp7', label: 'GATE 7', x: -92, z: 68 }
      ])
    }),
    Object.freeze({
      id: 'waikiki-offshore',
      name: 'Waikīkī Offshore Sprint',
      subtitle: 'Oʻahu coast · blue-water loop',
      worldMode: 'hawaii-coast',
      seaState: 'normal',
      laps: 2,
      checkpointRadiusM: 16,
      relative: true,
      coastSpawnDistanceM: 220,
      points: freezePoints([
        { id: 'start', label: 'START / FINISH', right: 0, forward: 0 },
        { id: 'cp1', label: 'GATE 1', right: 42, forward: 78 },
        { id: 'cp2', label: 'GATE 2', right: 92, forward: 158 },
        { id: 'cp3', label: 'GATE 3', right: 54, forward: 246 },
        { id: 'cp4', label: 'GATE 4', right: -48, forward: 260 },
        { id: 'cp5', label: 'GATE 5', right: -96, forward: 168 },
        { id: 'cp6', label: 'GATE 6', right: -44, forward: 82 }
      ])
    }),
    Object.freeze({
      id: 'qixingtan-bluewater',
      name: 'Qixingtan Bluewater Run',
      subtitle: 'Hualien coast · long offshore arc',
      worldMode: 'taiwan-coast',
      seaState: 'normal',
      laps: 2,
      checkpointRadiusM: 16,
      relative: true,
      coastSpawnDistanceM: 180,
      points: freezePoints([
        { id: 'start', label: 'START / FINISH', right: 0, forward: 0 },
        { id: 'cp1', label: 'GATE 1', right: 36, forward: 86 },
        { id: 'cp2', label: 'GATE 2', right: 76, forward: 182 },
        { id: 'cp3', label: 'GATE 3', right: 28, forward: 286 },
        { id: 'cp4', label: 'GATE 4', right: -66, forward: 250 },
        { id: 'cp5', label: 'GATE 5', right: -92, forward: 148 },
        { id: 'cp6', label: 'GATE 6', right: -38, forward: 68 }
      ])
    }),
    Object.freeze({
      id: 'pacific-crown-final',
      name: 'Pacific Crown Final',
      subtitle: 'Rough ocean · championship · 3 laps',
      worldMode: 'open-sea',
      seaState: 'rough',
      laps: 3,
      checkpointRadiusM: 16,
      relative: false,
      finale: true,
      points: freezePoints([
        { id: 'start', label: 'START / FINISH', x: 0, z: 112 },
        { id: 'cp1', label: 'CROWN 1', x: 84, z: 86 },
        { id: 'cp2', label: 'CROWN 2', x: 124, z: 18 },
        { id: 'cp3', label: 'CROWN 3', x: 96, z: -76 },
        { id: 'cp4', label: 'CROWN 4', x: 18, z: -126 },
        { id: 'cp5', label: 'CROWN 5', x: -82, z: -98 },
        { id: 'cp6', label: 'CROWN 6', x: -126, z: -18 },
        { id: 'cp7', label: 'CROWN 7', x: -96, z: 74 }
      ])
    })
  ]);

  // V0.11.16 T17 themed tracks. Separate from the four-event Championship so its
  // unlock chain, 12-star tiers and Pacific Crown ending stay exactly as accepted.
  // All themed tracks are open from the start and run on the open-sea world mode;
  // their scenery is visual-only (src/rendering/themed-track-*.js).
  const THEMED_VERSION = 'V0.11.16-T17';
  const THEMED_EVENTS = Object.freeze([
    Object.freeze({
      id: 'harbor-city-sprint',
      name: 'Harbor City Sprint',
      subtitle: 'Breakwater chicanes · 2 laps',
      theme: 'harbor',
      worldMode: 'open-sea',
      seaState: 'calm',
      laps: 2,
      checkpointRadiusM: 16,
      relative: false,
      themed: true,
      points: freezePoints([
        { id: 'start', label: 'START / FINISH', x: 0, z: 130 },
        { id: 'cp1', label: 'GATE 1', x: 92, z: 118 },
        { id: 'cp2', label: 'GATE 2', x: 150, z: 52 },
        { id: 'cp3', label: 'GATE 3', x: 104, z: -12 },
        { id: 'cp4', label: 'GATE 4', x: 152, z: -86 },
        { id: 'cp5', label: 'GATE 5', x: 70, z: -142 },
        { id: 'cp6', label: 'GATE 6', x: -56, z: -126 },
        { id: 'cp7', label: 'GATE 7', x: -136, z: -40 },
        { id: 'cp8', label: 'GATE 8', x: -96, z: 70 }
      ])
    }),
    Object.freeze({
      id: 'jungle-canyon-run',
      name: 'Jungle Canyon Run',
      subtitle: 'Canyon switchbacks · 2 laps',
      theme: 'jungle',
      worldMode: 'open-sea',
      seaState: 'calm',
      laps: 2,
      checkpointRadiusM: 16,
      relative: false,
      themed: true,
      points: freezePoints([
        { id: 'start', label: 'START / FINISH', x: -20, z: 160 },
        { id: 'cp1', label: 'GATE 1', x: 70, z: 128 },
        { id: 'cp2', label: 'GATE 2', x: 34, z: 54 },
        { id: 'cp3', label: 'GATE 3', x: 112, z: -4 },
        { id: 'cp4', label: 'GATE 4', x: 62, z: -92 },
        { id: 'cp5', label: 'GATE 5', x: -38, z: -150 },
        { id: 'cp6', label: 'GATE 6', x: -128, z: -82 },
        { id: 'cp7', label: 'GATE 7', x: -72, z: 4 },
        { id: 'cp8', label: 'GATE 8', x: -134, z: 82 }
      ])
    }),
    Object.freeze({
      id: 'volcano-isle-loop',
      name: 'Volcano Isle Loop',
      subtitle: 'Lava ring · 2 laps',
      theme: 'volcano',
      worldMode: 'open-sea',
      seaState: 'normal',
      laps: 2,
      checkpointRadiusM: 16,
      relative: false,
      themed: true,
      points: freezePoints([
        { id: 'start', label: 'START / FINISH', x: 0, z: 150 },
        { id: 'cp1', label: 'GATE 1', x: 112, z: 112 },
        { id: 'cp2', label: 'GATE 2', x: 168, z: 8 },
        { id: 'cp3', label: 'GATE 3', x: 118, z: -98 },
        { id: 'cp4', label: 'GATE 4', x: 6, z: -164 },
        { id: 'cp5', label: 'GATE 5', x: -110, z: -112 },
        { id: 'cp6', label: 'GATE 6', x: -160, z: -6 },
        { id: 'cp7', label: 'GATE 7', x: -104, z: 104 }
      ])
    }),
    Object.freeze({
      id: 'sunset-coast-cruise',
      name: 'Sunset Coast Cruise',
      subtitle: 'Golden-hour sweepers · 2 laps',
      theme: 'sunset',
      worldMode: 'open-sea',
      seaState: 'calm',
      laps: 2,
      checkpointRadiusM: 16,
      relative: false,
      themed: true,
      points: freezePoints([
        { id: 'start', label: 'START / FINISH', x: 0, z: 104 },
        { id: 'cp1', label: 'GATE 1', x: 118, z: 98 },
        { id: 'cp2', label: 'GATE 2', x: 204, z: 38 },
        { id: 'cp3', label: 'GATE 3', x: 178, z: -58 },
        { id: 'cp4', label: 'GATE 4', x: 62, z: -100 },
        { id: 'cp5', label: 'GATE 5', x: -72, z: -94 },
        { id: 'cp6', label: 'GATE 6', x: -190, z: -44 },
        { id: 'cp7', label: 'GATE 7', x: -182, z: 58 },
        { id: 'cp8', label: 'GATE 8', x: -96, z: 108 }
      ])
    }),
    Object.freeze({
      id: 'glacier-drift',
      name: 'Glacier Drift',
      subtitle: 'Iceberg slalom · 2 laps',
      theme: 'glacier',
      worldMode: 'open-sea',
      seaState: 'calm',
      laps: 2,
      checkpointRadiusM: 16,
      relative: false,
      themed: true,
      points: freezePoints([
        { id: 'start', label: 'START / FINISH', x: 0, z: 140 },
        { id: 'cp1', label: 'GATE 1', x: 96, z: 104 },
        { id: 'cp2', label: 'GATE 2', x: 64, z: 28 },
        { id: 'cp3', label: 'GATE 3', x: 150, z: -30 },
        { id: 'cp4', label: 'GATE 4', x: 96, z: -118 },
        { id: 'cp5', label: 'GATE 5', x: -12, z: -96 },
        { id: 'cp6', label: 'GATE 6', x: -106, z: -146 },
        { id: 'cp7', label: 'GATE 7', x: -158, z: -48 },
        { id: 'cp8', label: 'GATE 8', x: -98, z: 54 }
      ])
    })
  ]);

  const ALL_EVENTS = Object.freeze(EVENTS.concat(THEMED_EVENTS));

  const EVENT_BY_ID = Object.freeze(ALL_EVENTS.reduce((map, event) => {
    map[event.id] = event;
    return map;
  }, {}));

  function finite(value, fallback) {
    return Number.isFinite(value) ? Number(value) : fallback;
  }

  function getEvent(id) {
    return EVENT_BY_ID[id] || EVENTS[0];
  }

  function isThemed(id) {
    const event = EVENT_BY_ID[id];
    return Boolean(event && event.themed);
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

  function buildCourse(eventOrId, anchor, heading) {
    const event = typeof eventOrId === 'string' ? getEvent(eventOrId) : (eventOrId || EVENTS[0]);
    const checkpoints = event.relative
      ? event.points.map(point => transformRelativePoint(point, anchor, heading))
      : event.points.map(point => ({ id: point.id, label: point.label, x: point.x, z: point.z }));
    return {
      id: event.id,
      name: event.name,
      subtitle: event.subtitle,
      worldMode: event.worldMode,
      seaState: event.seaState,
      laps: event.laps,
      checkpointRadiusM: event.checkpointRadiusM,
      finale: Boolean(event.finale),
      theme: event.theme || null,
      checkpoints
    };
  }

  function createProfile() {
    return {
      version: PROFILE_VERSION,
      unlocked: [EVENTS[0].id],
      bestTimes: {},
      completions: {},
      stars: {},
      totalFinishes: 0
    };
  }

  function sanitizeProfile(input) {
    const base = createProfile();
    if (!input || typeof input !== 'object') return base;
    const unlocked = Array.isArray(input.unlocked)
      ? input.unlocked.filter(id => Boolean(EVENT_BY_ID[id]) && !isThemed(id))
      : [];
    if (!unlocked.includes(EVENTS[0].id)) unlocked.unshift(EVENTS[0].id);
    base.unlocked = [...new Set(unlocked)];
    for (const event of ALL_EVENTS) {
      const best = Number(input.bestTimes && input.bestTimes[event.id]);
      if (Number.isFinite(best) && best > 0) base.bestTimes[event.id] = best;
      const completions = Math.max(0, Math.floor(Number(input.completions && input.completions[event.id]) || 0));
      if (completions) base.completions[event.id] = completions;
      const stars = Math.max(0, Math.min(3, Math.floor(Number(input.stars && input.stars[event.id]) || 0)));
      if (stars) base.stars[event.id] = stars;
    }
    base.totalFinishes = Math.max(0, Math.floor(Number(input.totalFinishes) || 0));
    return base;
  }

  function isUnlocked(profile, eventId) {
    if (isThemed(eventId)) return true;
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

  function recordResult(profile, result) {
    const p = sanitizeProfile(profile);
    const r = result || {};
    const event = getEvent(r.eventId);
    if (!r.finished || !isUnlocked(p, event.id)) return { profile: p, unlockedEventId: null, newBest: false, starsEarned: 0 };

    const elapsedMs = Math.max(1, finite(r.elapsedMs, Infinity));
    const previousBest = p.bestTimes[event.id];
    const newBest = Number.isFinite(elapsedMs) && (!previousBest || elapsedMs < previousBest);
    if (newBest) p.bestTimes[event.id] = elapsedMs;
    p.completions[event.id] = (p.completions[event.id] || 0) + 1;
    p.totalFinishes += 1;
    const starsEarned = starsForPlacement(r.placement);
    p.stars[event.id] = Math.max(p.stars[event.id] || 0, starsEarned);

    const index = EVENTS.findIndex(item => item.id === event.id);
    const next = index >= 0 ? EVENTS[index + 1] : null;
    let unlockedEventId = null;
    if (next && !p.unlocked.includes(next.id)) {
      p.unlocked.push(next.id);
      unlockedEventId = next.id;
    }
    return { profile: p, unlockedEventId, newBest, starsEarned };
  }

  function nextEventId(profile, currentId) {
    if (isThemed(currentId)) {
      const themedIndex = THEMED_EVENTS.findIndex(item => item.id === currentId);
      const nextThemed = THEMED_EVENTS[themedIndex + 1];
      return nextThemed ? nextThemed.id : null;
    }
    const p = sanitizeProfile(profile);
    const index = EVENTS.findIndex(item => item.id === currentId);
    for (let i = index + 1; i < EVENTS.length; i++) {
      if (p.unlocked.includes(EVENTS[i].id)) return EVENTS[i].id;
    }
    return null;
  }

  function campaignComplete(profile) {
    const p = sanitizeProfile(profile);
    return EVENTS.every(event => (p.completions[event.id] || 0) > 0);
  }

  function championshipTier(profile) {
    const p = sanitizeProfile(profile);
    const final = EVENTS[EVENTS.length - 1];
    if (!(p.completions[final.id] > 0)) return 'QUALIFYING';
    const stars = totalStars(p);
    if (stars >= 11) return 'PACIFIC CROWN';
    if (stars >= 9) return 'GOLD';
    if (stars >= 6) return 'SILVER';
    return 'BRONZE';
  }

  const api = {
    VERSION,
    PROFILE_VERSION,
    EVENTS,
    THEMED_VERSION,
    THEMED_EVENTS,
    ALL_EVENTS,
    EVENT_BY_ID,
    getEvent,
    isThemed,
    transformRelativePoint,
    buildCourse,
    createProfile,
    sanitizeProfile,
    isUnlocked,
    starsForPlacement,
    totalStars,
    recordResult,
    nextEventId,
    campaignComplete,
    championshipTier
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.JETSKI_PROGRESSION_CORE = api;
})(typeof window !== 'undefined' ? window : globalThis);

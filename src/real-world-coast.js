// Real-world coastline utilities for browser runtime and Node regression tests.
(function (root) {
  'use strict';

  const EARTH_RADIUS_M = 6378137;

  function latLonToLocal(lat, lon, originLat, originLon) {
    const lat0 = originLat * Math.PI / 180;
    return {
      x: (lon - originLon) * Math.PI / 180 * EARTH_RADIUS_M * Math.cos(lat0),
      z: -(lat - originLat) * Math.PI / 180 * EARTH_RADIUS_M
    };
  }

  function simplifyLine(line, minDistance) {
    if (!Array.isArray(line) || line.length < 3) return line || [];
    const threshold2 = (minDistance || 4) ** 2;
    const out = [line[0]];
    for (let i = 1; i < line.length - 1; i++) {
      const p = line[i];
      const q = out[out.length - 1];
      const dx = p.x - q.x;
      const dz = p.z - q.z;
      if (dx * dx + dz * dz >= threshold2) out.push(p);
    }
    out.push(line[line.length - 1]);
    return out;
  }

  function extractCoastlines(overpass, origin) {
    const elements = overpass && Array.isArray(overpass.elements) ? overpass.elements : [];
    const lines = [];
    for (const element of elements) {
      if (element.type !== 'way') continue;
      if (!element.tags || element.tags.natural !== 'coastline') continue;
      if (!Array.isArray(element.geometry) || element.geometry.length < 2) continue;
      const points = element.geometry.map(p => latLonToLocal(p.lat, p.lon, origin.lat, origin.lon));
      lines.push({ sourceId: element.id, points });
    }
    return lines;
  }

  function closestPointOnSegment(point, a, b) {
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const len2 = dx * dx + dz * dz;
    const t = len2 > 1e-12
      ? Math.max(0, Math.min(1, ((point.x - a.x) * dx + (point.z - a.z) * dz) / len2))
      : 0;
    const x = a.x + dx * t;
    const z = a.z + dz * t;
    const px = point.x - x;
    const pz = point.z - z;
    const cross = dx * (point.z - a.z) - dz * (point.x - a.x);
    const length = Math.sqrt(len2) || 1;
    return {
      x,
      z,
      t,
      distance: Math.hypot(px, pz),
      signedDistance: (cross >= 0 ? 1 : -1) * Math.hypot(px, pz),
      waterNormal: { x: -dz / length, z: dx / length },
      landNormal: { x: dz / length, z: -dx / length }
    };
  }

  const samePoint = (a, b) => Math.abs(a.x - b.x) < 1e-3 && Math.abs(a.z - b.z) < 1e-3;

  // The two shore segments that meet at a coastline vertex, in travel order. Consecutive
  // OSM ways share an end point, so the neighbour can belong to another way.
  function segmentsAtVertex(coastlines, pts, vertex) {
    const at = pts[vertex];
    let before = vertex > 0 ? [pts[vertex - 1], at] : null;
    let after = vertex < pts.length - 1 ? [at, pts[vertex + 1]] : null;
    for (const line of coastlines) {
      if (before && after) break;
      const other = line.points || line;
      const last = other.length - 1;
      if (!before && samePoint(other[last], at)) before = [other[last - 1], other[last]];
      if (!after && samePoint(other[0], at)) after = [other[0], other[1]];
    }
    return before && after ? [before, after] : null;
  }

  // When a shore corner is the closest point, one segment alone cannot tell land from water:
  // its infinite extension used to draw a false strip of land far out to sea, which stopped
  // the craft on open water. Both segments at the corner decide the side together.
  function cornerSide(point, corner, segments) {
    let nx = 0, nz = 0;
    for (const [a, b] of segments) {
      const dx = b.x - a.x, dz = b.z - a.z, length = Math.hypot(dx, dz);
      if (length < 1e-9) return 0;
      nx -= dz / length;
      nz += dx / length;
    }
    return (point.x - corner.x) * nx + (point.z - corner.z) * nz;
  }

  function nearestCoast(point, coastlines) {
    let best = null, bestPoints = null;
    for (const line of coastlines || []) {
      const pts = line.points || line;
      for (let i = 0; i < pts.length - 1; i++) {
        const sample = closestPointOnSegment(point, pts[i], pts[i + 1]);
        if (!best || sample.distance < best.distance) {
          best = Object.assign({ sourceId: line.sourceId || null, segmentIndex: i }, sample);
          bestPoints = pts;
        }
      }
    }
    if (best && (best.t === 0 || best.t === 1)) {
      const segments = segmentsAtVertex(coastlines, bestPoints, best.segmentIndex + best.t);
      const side = segments ? cornerSide(point, best, segments) : 0;
      if (side) best.signedDistance = Math.sign(side) * best.distance;
    }
    return best;
  }

  // OSM natural=coastline ways are directed with land on the left and water on the right.
  // Our local coordinates map north to -Z, which mirrors the geographic plane; therefore
  // water is the positive-cross / local-left side of each directed segment.
  // Outside maxGuardDistance the local coastline has no collision authority: this prevents
  // a finite OSM bbox endpoint from becoming a fake boundary after the player reaches open sea.
  function isWaterSide(point, coastlines, margin, maxGuardDistance) {
    const nearest = nearestCoast(point, coastlines);
    if (!nearest) return true;
    if (Number.isFinite(maxGuardDistance) && nearest.distance > maxGuardDistance) return true;
    const guard = Number.isFinite(margin) ? margin : 0;
    return nearest.signedDistance >= -guard;
  }

  function buildOverpassQuery(bounds) {
    const b = `${bounds.south},${bounds.west},${bounds.north},${bounds.east}`;
    return `[out:json][timeout:25];way["natural"="coastline"](${b});out tags geom;`;
  }

  // Keep real OSM geometry authoritative; never invent a coastline on failure.
  const CACHE_FRESH_MS = 24 * 60 * 60 * 1000;
  const ENDPOINT_TIMEOUT_MS = 6000;

  function validatedCoastlines(json, origin) {
    if (!json || json.remark || !Array.isArray(json.elements) || json.elements.some(item => !item || typeof item !== 'object')) return [];
    const ways = json.elements.filter(item => item && item.type === 'way' &&
      item.tags && item.tags.natural === 'coastline');
    if (!ways.length || ways.some(way => !Array.isArray(way.geometry) ||
      way.geometry.length < 2 || way.geometry.some(p => !p ||
        !Number.isFinite(p.lat) || !Number.isFinite(p.lon) ||
        Math.abs(p.lat) > 90 || Math.abs(p.lon) > 180) ||
      !way.geometry.some(p => p.lat !== way.geometry[0].lat || p.lon !== way.geometry[0].lon))) return [];
    return extractCoastlines(json, origin);
  }

  function readCachedCoast(raw, origin, now = Date.now()) {
    try {
      const cached = JSON.parse(raw);
      if (!cached || !Number.isFinite(cached.savedAt) || cached.savedAt <= 0 ||
          cached.savedAt > now) return null;
      const coastlines = validatedCoastlines(cached.json, origin);
      if (!coastlines.length) return null;
      return { coastlines, savedAt: cached.savedAt, fresh: now - cached.savedAt <= CACHE_FRESH_MS };
    } catch (_) { return null; }
  }

  async function loadCoastData({ site, endpoints, cacheKey, storage, fetcher, onEndpoint,
    now = Date.now, timeoutMs = ENDPOINT_TIMEOUT_MS }) {
    let cached = null;
    try { cached = readCachedCoast(storage && storage.getItem(cacheKey), site.origin, now()); } catch (_) {}
    if (cached && cached.fresh) return { ...cached, endpoint: 'localStorage-cache', fromCache: true };
    const query = buildOverpassQuery(site.bounds);
    let lastError = null;
    for (const endpoint of endpoints) {
      let timer;
      const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
      try {
        if (onEndpoint) onEndpoint(endpoint);
        const request = (async () => {
          const response = await fetcher(endpoint + encodeURIComponent(query), controller ? { signal: controller.signal } : undefined);
          if (!response.ok) throw new Error('HTTP ' + response.status);
          const json = await response.json();
          const coastlines = validatedCoastlines(json, site.origin);
          if (!coastlines.length) throw new Error('Invalid or empty OSM coastline');
          return { json, coastlines };
        })();
        const deadline = new Promise((_, reject) => {
          timer = setTimeout(() => {
            if (controller) controller.abort();
            reject(new Error('Coast endpoint deadline exceeded'));
          }, timeoutMs);
        });
        const result = await Promise.race([request, deadline]);
        const savedAt = now();
        try { if (storage) storage.setItem(cacheKey, JSON.stringify({ savedAt, json: result.json })); } catch (_) {}
        return { coastlines: result.coastlines, savedAt, endpoint, fromCache: false, fresh: true };
      } catch (error) { lastError = error; }
      finally { clearTimeout(timer); }
    }
    if (cached) return { ...cached, endpoint: 'localStorage-cache', fromCache: true };
    throw lastError || new Error('Coastline unavailable');
  }

  // A plain east-facing crescent bay around the origin, listed south to north like an OSM
  // coastline (land left, water right). Not map data: it stands in when no real coastline can
  // be loaded, so a race on that coast can always start.
  function simplifiedBay() {
    const points = [];
    for (let i = -40; i <= 40; i++) {
      points.push({ x: -320 + Math.pow(i / 40, 2) * 500 + Math.sin(i * 1.7) * 12, z: -i * 60 });
    }
    return [{ sourceId: 'simplified-bay', points }];
  }

  function disposeCoastVisuals(group) {
    const geometries = new Set(), materials = new Set();
    group.traverse(node => {
      if (node.geometry) geometries.add(node.geometry);
      for (const material of Array.isArray(node.material) ? node.material : [node.material]) {
        if (material) materials.add(material);
      }
    });
    group.clear();
    for (const geometry of geometries) geometry.dispose();
    for (const material of materials) material.dispose();
  }

  const api = {
    EARTH_RADIUS_M,
    latLonToLocal,
    simplifyLine,
    extractCoastlines,
    closestPointOnSegment,
    nearestCoast,
    isWaterSide,
    buildOverpassQuery,
    CACHE_FRESH_MS, ENDPOINT_TIMEOUT_MS, validatedCoastlines, readCachedCoast, loadCoastData, simplifiedBay, disposeCoastVisuals
  };

  root.REAL_WORLD_COAST = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);

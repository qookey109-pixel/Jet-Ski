// Pure helpers for the race guidance UI (course map, off-screen gate pointer). No DOM.
(function (root) {
  'use strict';

  const VERSION = 'UI-POLISH-1';

  function normalizeAngle(a) {
    let v = Number(a) || 0;
    while (v > Math.PI) v -= Math.PI * 2;
    while (v < -Math.PI) v += Math.PI * 2;
    return v;
  }

  // World -> map projection that keeps the whole course inside a square with padding.
  // +X is mirrored so a gate on the rider's right appears on the right when heading up.
  function fit(points, size, padding) {
    const list = (points || []).filter(p => p && Number.isFinite(p.x) && Number.isFinite(p.z));
    if (!list.length) return null;
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (const p of list) {
      minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x);
      minZ = Math.min(minZ, p.z); maxZ = Math.max(maxZ, p.z);
    }
    const span = Math.max(maxX - minX, maxZ - minZ, 1);
    const scale = (size - padding * 2) / span;
    const cx = (minX + maxX) / 2, cz = (minZ + maxZ) / 2;
    return {
      scale,
      project(x, z) { return { x: size / 2 - (x - cx) * scale, y: size / 2 - (z - cz) * scale }; }
    };
  }

  function isClosed(course) {
    return !(course && course.format === 'sprint');
  }

  // side: 'left' | 'right' | null when the gate is already in front of the rider.
  function gatePointer(position, yaw, gate, threshold) {
    if (!position || !gate) return { side: null, distance: 0, angle: 0 };
    const dx = gate.x - position.x, dz = gate.z - position.z;
    const angle = normalizeAngle(Math.atan2(dx, dz) - (Number(yaw) || 0));
    const limit = threshold == null ? 0.62 : threshold;
    return {
      side: Math.abs(angle) <= limit ? null : angle > 0 ? 'left' : 'right',
      distance: Math.hypot(dx, dz),
      angle
    };
  }

  const api = { VERSION, normalizeAngle, fit, isClosed, gatePointer, uiOnly: true, physicsUntouched: true };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.JETSKI_UI_POLISH_CORE = api;
})(typeof window !== 'undefined' ? window : globalThis);

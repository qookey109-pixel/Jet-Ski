// V0.11.16 T17 themed-track scenery core. Pure, deterministic placement only.
// Visual-only: no collision, physics, checkpoint, AI or race-rule authority.
// Every prop is built from Three.js primitives at runtime; no external assets.
(function (root) {
  'use strict';

  const Race = root.JETSKI_RACE_COURSE ||
    (typeof require === 'function' ? require('../game/race-course.js') : null);

  const VERSION = 'V0.11.16-T17';
  const DEFAULTS = Object.freeze({
    laneHalfWidth: 11.5,
    minClearance: 24,
    offsetAttempts: 6,
    offsetStep: 9
  });

  // A prop is a group of primitive parts placed together. Each part becomes one
  // InstancedMesh in the runtime, so draw calls stay at (parts per theme).
  // Prop fields: radius (m, footprint for clearance), sink (m) and placement:
  //   'side'    beside the lane; landSide keeps them on one side, seaSide on the open-water side
  //   'bank'    both sides of the lane in turn, close together; range = part of the route used
  //   'over'    straddles the lane, at = route fractions; clearHalf is the free half width
  //   'center'  course centroid
  //   'far'     ring or arc beyond a loop, or along both sides of a sprint
  //   'shore'   on the real coast behind a coast track, inland = metres behind the shoreline
  // Part fields: shape, color, emissive, emissiveIntensity, opacity, pos [x,y,z]
  // (metres, local to the prop), size [w,h,d] (metres), rot [x,y,z], animate.
  function part(spec) { return Object.freeze(Object.assign({ pos: [0, 0, 0], rot: [0, 0, 0] }, spec)); }
  function prop(spec) { return Object.freeze(Object.assign({}, spec, { parts: Object.freeze(spec.parts.map(part)) })); }

  const THEMES = Object.freeze({
    harbor: Object.freeze({
      id: 'harbor',
      label: 'Harbor City',
      props: Object.freeze([
        prop({ id: 'breakwater', placement: 'side', desktop: 6, mobile: 4, radius: 18, offset: [38, 58], scale: [0.85, 1.2],
          parts: [
            { shape: 'box', color: 0x9aa3a8, pos: [0, 0.6, 0], size: [36, 3.4, 6.5] },
            { shape: 'box', color: 0xf2c230, pos: [17, 3.4, 0], size: [1.2, 2.4, 1.2], emissive: 0x6a4a00, emissiveIntensity: 0.6 }
          ] }),
        prop({ id: 'container-pier', placement: 'side', desktop: 5, mobile: 3, radius: 12, offset: [44, 70], scale: [0.9, 1.15],
          parts: [
            { shape: 'box', color: 0x6f777c, pos: [0, 0.5, 0], size: [22, 2.2, 13] },
            { shape: 'box', color: 0xd9482b, pos: [-4, 3.1, -2.6], size: [12, 2.6, 4.6] },
            { shape: 'box', color: 0x2b6fd9, pos: [4, 3.1, 2.6], size: [12, 2.6, 4.6] },
            { shape: 'box', color: 0xf2b631, pos: [-1, 5.7, 0], size: [12, 2.6, 4.6] }
          ] }),
        prop({ id: 'crane', placement: 'side', desktop: 3, mobile: 2, radius: 12, offset: [52, 78], scale: [0.9, 1.1],
          parts: [
            { shape: 'box', color: 0x6f777c, pos: [0, 0.5, 0], size: [10, 2, 10] },
            { shape: 'box', color: 0xf2a922, pos: [0, 13, 0], size: [2.2, 24, 2.2] },
            { shape: 'box', color: 0xf2a922, pos: [7, 24.6, 0], size: [22, 1.6, 1.6] },
            { shape: 'box', color: 0x39424a, pos: [-4.5, 23.4, 0], size: [3.5, 3, 3] },
            { shape: 'sphere', color: 0xff4136, emissive: 0xff2a1a, emissiveIntensity: 2.2, pos: [17.6, 25.6, 0], size: [0.9, 0.9, 0.9], animate: 'blink' }
          ] }),
        prop({ id: 'lighthouse', placement: 'side', desktop: 2, mobile: 1, radius: 7, offset: [34, 48], scale: [1, 1.1],
          parts: [
            { shape: 'cylinder', color: 0x4a4a46, pos: [0, 0.4, 0], size: [7, 2.4, 7] },
            { shape: 'cylinder', color: 0xf5f1e8, pos: [0, 9.5, 0], size: [3.2, 17, 3.2] },
            { shape: 'cylinder', color: 0xd7372c, pos: [0, 10, 0], size: [3.35, 3, 3.35] },
            { shape: 'sphere', color: 0xfff1b0, emissive: 0xffd34a, emissiveIntensity: 2.6, pos: [0, 19.2, 0], size: [2.4, 2.4, 2.4], animate: 'pulse' },
            { shape: 'cone', color: 0xd7372c, pos: [0, 21.6, 0], size: [3.4, 2.6, 3.4] }
          ] }),
        prop({ id: 'skyline', placement: 'far', desktop: 16, mobile: 9, radius: 10, arc: [0.15, 1.7], farOffset: [40, 90], scale: [0.7, 1.6],
          parts: [
            { shape: 'box', color: 0x60738a, emissive: 0x1c2c40, emissiveIntensity: 0.55, pos: [0, 22, 0], size: [14, 44, 14] },
            { shape: 'box', color: 0x86a1b8, emissive: 0x3a5a78, emissiveIntensity: 0.45, pos: [9, 15, 6], size: [9, 30, 9] }
          ] })
      ])
    }),
    jungle: Object.freeze({
      id: 'jungle',
      label: 'Jungle Canyon',
      props: Object.freeze([
        prop({ id: 'canyon-wall', placement: 'bank', desktop: 44, mobile: 26, radius: 14, offset: [36, 44], range: [0, 0.84], scale: [0.85, 1.3],
          parts: [
            { shape: 'ico', color: 0x8a6a4a, pos: [0, 10, 0], size: [26, 34, 22] },
            { shape: 'ico', color: 0x2f7d3a, pos: [0, 26.5, 0], size: [24, 8, 20] }
          ] }),
        prop({ id: 'rock-bridge', placement: 'over', desktop: 2, mobile: 2, radius: 30, clearHalf: 18, at: [0.3, 0.72], scale: [1, 1],
          parts: [
            { shape: 'arch', color: 0x8a6a4a, pos: [0, -1, 0], size: [25, 21, 15] },
            { shape: 'ico', color: 0x2f7d3a, pos: [0, 25.5, 0], size: [30, 7, 16] }
          ] }),
        prop({ id: 'jungle-tree', placement: 'side', desktop: 16, mobile: 9, radius: 6, offset: [36, 64], scale: [0.8, 1.35],
          parts: [
            { shape: 'cylinder', color: 0x6a4a2a, pos: [0, 5.5, 0], size: [1.1, 11, 1.1] },
            { shape: 'sphere', color: 0x1f8a3c, pos: [0, 12.5, 0], size: [8, 6.5, 8] },
            { shape: 'sphere', color: 0x37a84c, pos: [1.6, 15.2, -1], size: [5.5, 4.5, 5.5] }
          ] }),
        prop({ id: 'waterfall', placement: 'side', desktop: 2, mobile: 1, radius: 12, offset: [44, 54], scale: [1, 1.1], facesCourse: true,
          parts: [
            { shape: 'box', color: 0x6e5a42, pos: [0, 14, 0], size: [22, 30, 12] },
            { shape: 'box', color: 0xdff6ff, emissive: 0x9fe6ff, emissiveIntensity: 0.9, opacity: 0.72, pos: [0, 13, 6.4], size: [6, 26, 0.6], animate: 'shimmer' },
            { shape: 'cylinder', color: 0xffffff, opacity: 0.55, pos: [0, 0.3, 8], size: [10, 0.6, 5], animate: 'shimmer' },
            { shape: 'ico', color: 0x2f7d3a, pos: [0, 30, 0], size: [22, 6, 13] }
          ] }),
        prop({ id: 'jungle-peak', placement: 'far', desktop: 9, mobile: 5, radius: 30, farOffset: [50, 110], scale: [0.8, 1.4],
          parts: [
            { shape: 'cone', color: 0x2e5a3a, pos: [0, 32, 0], size: [70, 64, 70] },
            { shape: 'cone', color: 0x427a4a, pos: [0, 52, 0], size: [30, 26, 30] }
          ] })
      ])
    }),
    volcano: Object.freeze({
      id: 'volcano',
      label: 'Volcano Isle',
      props: Object.freeze([
        prop({ id: 'volcano', placement: 'center', desktop: 1, mobile: 1, radius: 58, scale: [0.6, 1],
          parts: [
            { shape: 'cylinder', color: 0x2b2421, pos: [0, 1, 0], size: [116, 4, 116] },
            { shape: 'cone', color: 0x3b3330, pos: [0, 34, 0], size: [104, 68, 104] },
            { shape: 'cylinder', color: 0xff5a1a, emissive: 0xff3c0a, emissiveIntensity: 2.4, pos: [0, 61.5, 0], size: [18, 1.4, 18], animate: 'pulse' },
            { shape: 'box', color: 0xff6a20, emissive: 0xff4a10, emissiveIntensity: 2.0, pos: [12, 44, 12], size: [3, 30, 2], rot: [0.62, 0.78, 0], animate: 'pulse' },
            { shape: 'box', color: 0xff6a20, emissive: 0xff4a10, emissiveIntensity: 2.0, pos: [-14, 42, 6], size: [3, 32, 2], rot: [0.58, -1.2, 0], animate: 'pulse' },
            { shape: 'sphere', color: 0x6d6560, opacity: 0.55, pos: [0, 74, 0], size: [18, 14, 18], animate: 'smoke' },
            { shape: 'sphere', color: 0x857c76, opacity: 0.45, pos: [6, 88, -4], size: [26, 18, 26], animate: 'smoke' },
            { shape: 'sphere', color: 0x9a918b, opacity: 0.35, pos: [14, 104, -8], size: [34, 22, 34], animate: 'smoke' }
          ] }),
        prop({ id: 'lava-rock', placement: 'side', desktop: 12, mobile: 7, radius: 7, offset: [32, 58], scale: [0.7, 1.4],
          parts: [
            { shape: 'ico', color: 0x2a2624, pos: [0, 2.4, 0], size: [12, 9, 10] },
            { shape: 'ico', color: 0xff6a20, emissive: 0xff4010, emissiveIntensity: 1.6, pos: [0, 0.4, 0], size: [8, 2, 7], animate: 'pulse' }
          ] }),
        prop({ id: 'ash-isle', placement: 'far', desktop: 7, mobile: 4, radius: 26, farOffset: [60, 120], scale: [0.7, 1.3],
          parts: [
            { shape: 'cone', color: 0x2f2826, pos: [0, 20, 0], size: [62, 40, 62] },
            { shape: 'cylinder', color: 0xff5a1a, emissive: 0xff3c0a, emissiveIntensity: 1.5, pos: [0, 39.6, 0], size: [8, 0.8, 8] }
          ] })
      ])
    }),
    sunset: Object.freeze({
      id: 'sunset',
      label: 'Sunset Coast',
      props: Object.freeze([
        prop({ id: 'sandstone-cliff', placement: 'side', landSide: true, desktop: 9, mobile: 6, radius: 15, offset: [42, 66], scale: [0.85, 1.3],
          parts: [
            { shape: 'box', color: 0xc9844f, pos: [0, 8, 0], size: [30, 20, 18] },
            { shape: 'box', color: 0xe0a86d, pos: [2, 19, -1], size: [24, 3, 15] },
            { shape: 'ico', color: 0x2c4a2a, pos: [-6, 22, 0], size: [8, 5, 8] }
          ] }),
        prop({ id: 'sea-arch', placement: 'side', desktop: 2, mobile: 1, radius: 16, offset: [44, 56], scale: [1, 1.15], facesCourse: true,
          parts: [
            { shape: 'arch', color: 0xb56e3e, pos: [0, 0, 0], size: [15, 15, 7] }
          ] }),
        prop({ id: 'grand-arch', placement: 'over', desktop: 2, mobile: 2, radius: 34, clearHalf: 19, at: [0.42, 0.93], scale: [1, 1],
          parts: [
            { shape: 'arch', color: 0xb56e3e, pos: [0, -1, 0], size: [27, 25, 12] },
            { shape: 'box', color: 0xe0a86d, pos: [0, 30.5, 0], size: [26, 3, 9] }
          ] }),
        prop({ id: 'sunset-palm', placement: 'side', desktop: 12, mobile: 7, radius: 5, offset: [34, 60], scale: [0.85, 1.3],
          parts: [
            { shape: 'cylinder', color: 0x5a3a24, pos: [0.4, 4.5, 0], size: [0.8, 9, 0.8], rot: [0, 0, -0.12] },
            { shape: 'sphere', color: 0x274021, pos: [1.2, 9.4, 0], size: [6.5, 2.4, 6.5] },
            { shape: 'cylinder', color: 0xe8c27a, pos: [0, 0.2, 0], size: [7, 0.8, 7] }
          ] }),
        prop({ id: 'beach-house', placement: 'side', landSide: true, desktop: 4, mobile: 2, radius: 9, offset: [50, 74], scale: [0.9, 1.1],
          parts: [
            { shape: 'box', color: 0xb99a7a, pos: [0, 1, 0], size: [14, 2, 12] },
            { shape: 'box', color: 0xf6efe4, pos: [0, 4.6, 0], size: [9, 5, 8] },
            { shape: 'cone', color: 0xd0583c, pos: [0, 8.6, 0], size: [13, 3, 12], segments: 4 },
            { shape: 'box', color: 0xffd27a, emissive: 0xffa030, emissiveIntensity: 1.8, pos: [0, 4.4, 4.05], size: [2.4, 1.6, 0.1], animate: 'pulse' }
          ] }),
        prop({ id: 'headland', placement: 'far', desktop: 6, mobile: 4, radius: 30, arc: [2.6, 2.6], farOffset: [40, 90], scale: [0.8, 1.3],
          parts: [
            { shape: 'box', color: 0x7a4a3a, pos: [0, 14, 0], size: [70, 28, 40] },
            { shape: 'box', color: 0x5a3a34, pos: [18, 24, 6], size: [34, 16, 26] }
          ] })
      ])
    }),
    glacier: Object.freeze({
      id: 'glacier',
      label: 'Polar Glacier',
      props: Object.freeze([
        prop({ id: 'iceberg', placement: 'side', desktop: 12, mobile: 8, radius: 11, offset: [36, 60], scale: [0.7, 1.4],
          parts: [
            { shape: 'ico', color: 0xaed8ef, pos: [0, 0.5, 0], size: [24, 5, 20] },
            { shape: 'ico', color: 0xeaf7ff, pos: [0, 7, 0], size: [17, 17, 14] },
            { shape: 'ico', color: 0xf8fdff, pos: [3, 15, -2], size: [8, 9, 7] }
          ] }),
        prop({ id: 'ice-floe', placement: 'side', desktop: 16, mobile: 9, radius: 4, offset: [26, 40], scale: [0.6, 1.3], sink: 0.2,
          parts: [
            { shape: 'cylinder', color: 0xf2faff, pos: [0, 0.2, 0], size: [8, 0.9, 6], segments: 7 }
          ] }),
        prop({ id: 'ice-shelf', placement: 'far', desktop: 9, mobile: 5, radius: 24, arc: [3.6, 2.4], farOffset: [30, 70], scale: [0.8, 1.3],
          parts: [
            { shape: 'box', color: 0xdbeefa, pos: [0, 11, 0], size: [56, 24, 28] },
            { shape: 'box', color: 0x9fcde8, pos: [0, 4, 14.2], size: [56, 8, 0.6] }
          ] }),
        prop({ id: 'snow-peak', placement: 'far', desktop: 7, mobile: 4, radius: 34, farOffset: [90, 150], scale: [0.8, 1.4],
          parts: [
            { shape: 'cone', color: 0x7f93a6, pos: [0, 30, 0], size: [80, 60, 80] },
            { shape: 'cone', color: 0xf6fbff, pos: [0, 49, 0], size: [36, 24, 36] }
          ] })
      ])
    }),
    // Coast tracks: the land is the real OSM coastline; these only dress it.
    waikiki: Object.freeze({
      id: 'waikiki',
      label: 'Waikīkī Shore',
      props: Object.freeze([
        prop({ id: 'hotel-tower', placement: 'shore', desktop: 18, mobile: 10, radius: 11, inland: [70, 170], scale: [0.7, 1.35],
          parts: [
            { shape: 'box', color: 0xf3ead8, pos: [0, 24, 0], size: [16, 48, 13] },
            { shape: 'box', color: 0x7fb4c9, emissive: 0x2c5a70, emissiveIntensity: 0.5, pos: [0, 25, 0], size: [12, 44, 13.6] },
            { shape: 'box', color: 0xe2cfa8, pos: [11, 9, 2], size: [13, 18, 12] }
          ] }),
        prop({ id: 'beach-palm', placement: 'shore', desktop: 18, mobile: 11, radius: 4, inland: [20, 44], scale: [0.85, 1.3],
          parts: [
            { shape: 'cylinder', color: 0x8a6238, pos: [0.4, 4.6, 0], size: [0.8, 9.6, 0.8], rot: [0, 0, -0.12] },
            { shape: 'sphere', color: 0x2f8a46, pos: [1.2, 9.8, 0], size: [6.8, 2.4, 6.8] }
          ] }),
        prop({ id: 'beach-umbrella', placement: 'shore', desktop: 14, mobile: 9, radius: 2, inland: [12, 19], scale: [0.9, 1.2],
          parts: [
            { shape: 'cylinder', color: 0xfff6e6, pos: [0, 1.6, 0], size: [0.18, 3.4, 0.18] },
            { shape: 'cone', color: 0xff6a4a, pos: [0, 3.5, 0], size: [4.4, 1.2, 4.4], segments: 8 }
          ] }),
        prop({ id: 'diamond-head', placement: 'shore', end: true, desktop: 1, mobile: 1, radius: 150, inland: [265, 265], scale: [1, 1],
          parts: [
            { shape: 'ico', color: 0x9a7f55, pos: [0, 10, 0], size: [330, 190, 230] },
            { shape: 'ico', color: 0x6f8a4c, pos: [-70, 4, 40], size: [220, 110, 170] }
          ] }),
        prop({ id: 'surf-arch', placement: 'over', desktop: 2, mobile: 2, radius: 24, clearHalf: 18, at: [0.36, 0.7], scale: [1, 1],
          parts: [
            { shape: 'arch', color: 0xff6a4a, pos: [0, 0, 0], size: [21, 17, 5] },
            { shape: 'arch', color: 0xffd65a, pos: [0, 0, 0], size: [23.5, 19.5, 3] },
            { shape: 'box', color: 0xfffaf0, pos: [0, 21.5, 0], size: [17, 3.4, 2.4] },
            { shape: 'sphere', color: 0x2fc3c9, pos: [0, 25.6, 0], size: [3.4, 6.6, 1.2] }
          ] }),
        prop({ id: 'catamaran', placement: 'side', seaSide: true, desktop: 9, mobile: 5, radius: 7, offset: [40, 78], scale: [0.9, 1.25], sink: 0.1,
          parts: [
            { shape: 'box', color: 0xffffff, pos: [-2.4, 0.5, 0], size: [1.2, 1.2, 11] },
            { shape: 'box', color: 0xffffff, pos: [2.4, 0.5, 0], size: [1.2, 1.2, 11] },
            { shape: 'box', color: 0xd9b26a, pos: [0, 1.2, -0.6], size: [5.6, 0.3, 6] },
            { shape: 'cylinder', color: 0xe8e8e8, pos: [0, 7.4, 0.8], size: [0.28, 13, 0.28] },
            { shape: 'cone', color: 0xff5f4a, pos: [0, 7.4, -1.8], size: [0.5, 11, 5.4], segments: 4 }
          ] })
      ])
    }),
    qixingtan: Object.freeze({
      id: 'qixingtan',
      label: 'Qixingtan Bay',
      props: Object.freeze([
        prop({ id: 'coast-range', placement: 'shore', desktop: 11, mobile: 7, radius: 90, inland: [400, 560], scale: [0.8, 1.35],
          parts: [
            { shape: 'cone', color: 0x3f6248, pos: [0, 80, 0], size: [250, 210, 250], segments: 7 },
            { shape: 'cone', color: 0x5d7f62, pos: [60, 50, 40], size: [170, 140, 170], segments: 6 },
            { shape: 'sphere', color: 0xf4f8fa, opacity: 0.5, pos: [0, 118, 0], size: [170, 16, 150] }
          ] }),
        prop({ id: 'tetrapods', placement: 'shore', desktop: 20, mobile: 11, radius: 5, inland: [4, 12], scale: [0.8, 1.4],
          parts: [
            { shape: 'ico', color: 0x9aa2a4, pos: [0, 1.6, 0], size: [7, 5, 6] },
            { shape: 'ico', color: 0x7f888b, pos: [4.4, 0.9, 2], size: [5, 4, 5] }
          ] }),
        prop({ id: 'shore-pine', placement: 'shore', desktop: 22, mobile: 12, radius: 4, inland: [36, 74], scale: [0.8, 1.4],
          parts: [
            { shape: 'cylinder', color: 0x5a4632, pos: [0, 3, 0], size: [0.8, 7, 0.8] },
            { shape: 'cone', color: 0x2c5f3c, pos: [0, 9, 0], size: [6, 11, 6], segments: 7 }
          ] }),
        prop({ id: 'bay-lighthouse', placement: 'shore', end: true, desktop: 1, mobile: 1, radius: 7, inland: [26, 26], scale: [1.35, 1.35],
          parts: [
            { shape: 'cylinder', color: 0xf5f1e8, pos: [0, 11, 0], size: [4.4, 24, 4.4] },
            { shape: 'cylinder', color: 0x2f5f9a, pos: [0, 15, 0], size: [4.6, 3.6, 4.6] },
            { shape: 'sphere', color: 0xfff1b0, emissive: 0xffd34a, emissiveIntensity: 2.6, pos: [0, 24.4, 0], size: [3, 3, 3], animate: 'pulse' }
          ] }),
        prop({ id: 'harbour-gate', placement: 'over', desktop: 2, mobile: 2, radius: 24, clearHalf: 18, at: [0.3, 0.8], scale: [1, 1],
          parts: [
            { shape: 'arch', color: 0x2f5f9a, pos: [0, 0, 0], size: [21.5, 18, 5] },
            { shape: 'box', color: 0xf5f1e8, pos: [0, 22.6, 0], size: [20, 3.6, 2.6] },
            { shape: 'box', color: 0xd8483a, pos: [0, 25.4, 0], size: [25, 1.4, 4.4] },
            { shape: 'sphere', color: 0xff7a3a, emissive: 0xff5a1a, emissiveIntensity: 1.6, pos: [0, 19.2, 0], size: [2.6, 3.4, 2.6], animate: 'pulse' }
          ] }),
        prop({ id: 'fishing-boat', placement: 'side', seaSide: true, desktop: 9, mobile: 5, radius: 8, offset: [42, 84], scale: [0.9, 1.25], sink: 0.2,
          parts: [
            { shape: 'box', color: 0x2f6fae, pos: [0, 1, 0], size: [4.4, 2.4, 13] },
            { shape: 'box', color: 0xf5f5f0, pos: [0, 3.4, -2.4], size: [3.2, 2.8, 4] },
            { shape: 'cylinder', color: 0xd8d8d0, pos: [0, 6.6, 0.6], size: [0.24, 6, 0.24] },
            { shape: 'sphere', color: 0xfff6c8, emissive: 0xffe27a, emissiveIntensity: 1.8, pos: [0, 5.4, 3.4], size: [1, 1, 1], animate: 'blink' }
          ] })
      ])
    }),
    // The finale: stands, yachts and torches around a golden crown in rough water.
    crown: Object.freeze({
      id: 'crown',
      label: 'Pacific Crown',
      props: Object.freeze([
        prop({ id: 'crown-monument', placement: 'center', desktop: 1, mobile: 1, radius: 30, scale: [0.7, 1.7],
          parts: [
            { shape: 'cylinder', color: 0x39424e, pos: [0, 1.4, 0], size: [50, 5, 50], segments: 10 },
            { shape: 'cylinder', color: 0xffc83a, emissive: 0x8a5200, emissiveIntensity: 0.9, pos: [0, 9, 0], size: [34, 11, 34], segments: 10 },
            { shape: 'cone', color: 0xffd65a, emissive: 0x9a5c00, emissiveIntensity: 1, pos: [0, 24, 0], size: [15, 30, 15], segments: 5 },
            { shape: 'cone', color: 0xffd65a, emissive: 0x9a5c00, emissiveIntensity: 1, pos: [12, 21, 6], size: [9, 20, 9], segments: 5 },
            { shape: 'cone', color: 0xffd65a, emissive: 0x9a5c00, emissiveIntensity: 1, pos: [-12, 21, 6], size: [9, 20, 9], segments: 5 },
            { shape: 'cone', color: 0xffd65a, emissive: 0x9a5c00, emissiveIntensity: 1, pos: [0, 21, -13], size: [9, 20, 9], segments: 5 },
            { shape: 'sphere', color: 0xd7f3ff, emissive: 0x66c8ff, emissiveIntensity: 2.4, pos: [0, 41, 0], size: [5, 5, 5], animate: 'pulse' }
          ] }),
        prop({ id: 'grandstand', placement: 'side', desktop: 8, mobile: 5, radius: 14, offset: [42, 60], scale: [0.9, 1.1], facesCourse: true, sink: 0.3,
          parts: [
            { shape: 'box', color: 0x4a5563, pos: [0, 0.8, 0], size: [26, 2.6, 13] },
            { shape: 'box', color: 0x7b4bd0, pos: [0, 3, 2.4], size: [24, 2.2, 4] },
            { shape: 'box', color: 0xffc83a, pos: [0, 5, -0.8], size: [24, 2.4, 4] },
            { shape: 'box', color: 0xe8edf4, pos: [0, 7.2, -4], size: [24, 2.6, 4] },
            { shape: 'box', color: 0x2a3140, pos: [0, 12.4, -3], size: [26, 0.8, 10] }
          ] }),
        prop({ id: 'torch-buoy', placement: 'side', desktop: 12, mobile: 8, radius: 2.4, offset: [28, 36], scale: [0.9, 1.2],
          parts: [
            { shape: 'cylinder', color: 0x2d3440, pos: [0, 3, 0], size: [1.8, 7, 1.8] },
            { shape: 'sphere', color: 0xffa040, emissive: 0xff7a18, emissiveIntensity: 2.6, pos: [0, 7.4, 0], size: [2.6, 3.6, 2.6], animate: 'pulse' }
          ] }),
        prop({ id: 'yacht', placement: 'side', desktop: 5, mobile: 3, radius: 12, offset: [58, 92], scale: [0.9, 1.3], sink: 0.2,
          parts: [
            { shape: 'box', color: 0xf7f9fc, pos: [0, 1.6, 0], size: [6.4, 3.8, 22] },
            { shape: 'box', color: 0x24303f, pos: [0, 4.6, -1.6], size: [5.2, 2.4, 11] },
            { shape: 'box', color: 0xf7f9fc, pos: [0, 6.6, -2.6], size: [4.4, 1.8, 6.6] }
          ] }),
        prop({ id: 'storm-stack', placement: 'far', desktop: 9, mobile: 5, radius: 24, farOffset: [70, 130], scale: [0.8, 1.5],
          parts: [
            { shape: 'cone', color: 0x2c3a48, pos: [0, 24, 0], size: [46, 58, 40], segments: 6 },
            { shape: 'cone', color: 0x3c4c5c, pos: [18, 14, 8], size: [28, 34, 26], segments: 5 }
          ] })
      ])
    })
  });

  function finite(value, fallback) {
    const n = Number(value);
    return Number.isFinite(n) ? n : (fallback == null ? 0 : fallback);
  }

  // Deterministic 0..1 sequence; no Math.random so placements are reproducible.
  function hash01(a, b) {
    const x = Math.sin((a + 1) * 12.9898 + (b + 1) * 78.233) * 43758.5453;
    return x - Math.floor(x);
  }

  function distancePointToSegment(px, pz, ax, az, bx, bz) {
    const dx = bx - ax, dz = bz - az;
    const lengthSq = dx * dx + dz * dz;
    if (lengthSq < 1e-8) return Math.hypot(px - ax, pz - az);
    const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / lengthSq));
    return Math.hypot(px - (ax + dx * t), pz - (az + dz * t));
  }

  function minDistanceToCourse(x, z, course) {
    let best = Infinity;
    for (let i = 0; i < Race.segmentCount(course); i++) {
      const { a, b } = Race.segmentAt(course, i);
      best = Math.min(best, distancePointToSegment(finite(x), finite(z), finite(a.x), finite(a.z), finite(b.x), finite(b.z)));
    }
    return best;
  }

  function courseBounds(course) {
    const cps = course && Array.isArray(course.checkpoints) ? course.checkpoints : [];
    let cx = 0, cz = 0;
    for (const cp of cps) { cx += finite(cp && cp.x); cz += finite(cp && cp.z); }
    if (cps.length) { cx /= cps.length; cz /= cps.length; }
    let radius = 0;
    for (const cp of cps) radius = Math.max(radius, Math.hypot(finite(cp && cp.x) - cx, finite(cp && cp.z) - cz));
    return { x: cx, z: cz, radius };
  }

  function themeFor(event) {
    const id = event && typeof event.theme === 'string' ? event.theme : '';
    return Object.prototype.hasOwnProperty.call(THEMES, id) ? THEMES[id] : null;
  }

  function lerp(a, b, t) { return a + (b - a) * t; }

  function clearanceFor(cfg) {
    return Math.max(cfg.laneHalfWidth + 8, finite(cfg.minClearance, DEFAULTS.minClearance));
  }

  // Position and direction at a fraction of the whole route.
  function routeAt(course, fraction) {
    let left = Math.max(0, Math.min(1, fraction)) * Race.routeLengthM(course);
    const count = Race.segmentCount(course);
    for (let i = 0; i < count; i++) {
      const { a, b } = Race.segmentAt(course, i);
      const dx = finite(b.x) - finite(a.x), dz = finite(b.z) - finite(a.z);
      const length = Math.hypot(dx, dz);
      if (left <= length || i === count - 1) {
        const t = length ? Math.min(1, left / length) : 0;
        return { x: finite(a.x) + dx * t, z: finite(a.z) + dz * t, fx: dx / (length || 1), fz: dz / (length || 1), segment: i };
      }
      left -= length;
    }
    return null;
  }

  // The side of the lane that faces the open sea on a coast track (0 when unknown).
  function seaSideOf(course, nx, nz) {
    const shore = course.shore && course.shore[0];
    return shore ? (nx * shore.nx + nz * shore.nz >= 0 ? 1 : -1) : 0;
  }

  // Beside one point of the route, on the first side and offset that clear the whole course.
  function placeBeside(course, spec, cfg, salt, slot, at, sides, taken, spacing) {
    const nx = at.fz, nz = -at.fx;
    const scale = lerp(spec.scale[0], spec.scale[1], hash01(slot + 17, salt));
    const radius = spec.radius * scale;
    for (let attempt = 0; attempt < cfg.offsetAttempts; attempt++) {
      const offset = lerp(spec.offset[0], spec.offset[1], hash01(slot + 31, salt + attempt)) + attempt * cfg.offsetStep;
      for (const s of sides) {
        const x = at.x + nx * s * offset, z = at.z + nz * s * offset;
        const courseDistance = minDistanceToCourse(x, z, course);
        if (courseDistance < clearanceFor(cfg) + radius) continue;
        if (taken.some(p => Math.hypot(p.x - x, p.z - z) < (p.radius + radius) * spacing)) continue;
        // facesCourse props (waterfalls, arches) turn their front toward the lane.
        const yaw = spec.facesCourse ? Math.atan2(-nx * s, -nz * s) : hash01(slot + 53, salt) * Math.PI * 2;
        return { x, z, yaw, scale, radius, courseDistance, segment: at.segment, side: s };
      }
    }
    return null;
  }

  function placeSide(course, spec, count, cfg, salt) {
    const n = Race.segmentCount(course);
    const out = [];
    for (let slot = 0; slot < count; slot++) {
      const segment = Math.min(n - 1, Math.floor(((slot + 0.5) / count) * n));
      const { a, b } = Race.segmentAt(course, segment);
      const dx = finite(b.x) - finite(a.x), dz = finite(b.z) - finite(a.z);
      const length = Math.hypot(dx, dz);
      if (length < 2) continue;
      const t = 0.2 + 0.6 * hash01(slot, salt);
      const at = { x: finite(a.x) + dx * t, z: finite(a.z) + dz * t, fx: dx / length, fz: dz / length, segment };
      const side = (slot + salt) % 2 === 0 ? 1 : -1;
      const fixed = spec.seaSide ? seaSideOf(course, at.fz, -at.fx) : spec.landSide ? 1 : 0;
      const placed = placeBeside(course, spec, cfg, salt, slot, at, fixed ? [fixed] : [side, -side], out, 0.9);
      if (placed) out.push(placed);
    }
    return out;
  }

  function placeBank(course, spec, count, cfg, salt) {
    const out = [];
    const pairs = Math.ceil(count / 2);
    for (let slot = 0; slot < count; slot++) {
      const at = routeAt(course, lerp(spec.range[0], spec.range[1], (Math.floor(slot / 2) + 0.5) / pairs));
      const placed = placeBeside(course, spec, cfg, salt, slot, at, [slot % 2 ? 1 : -1], out, 0.55);
      if (placed) out.push(placed);
    }
    return out;
  }

  // Centred on the middle of the segment nearest each wanted fraction, across the travel
  // direction, so the lane runs straight through the opening.
  function placeOver(course, spec, count) {
    const used = new Set();
    const out = [];
    for (const fraction of spec.at.slice(0, count)) {
      const segment = routeAt(course, fraction).segment;
      if (used.has(segment)) continue;
      used.add(segment);
      const { a, b } = Race.segmentAt(course, segment);
      const dx = finite(b.x) - finite(a.x), dz = finite(b.z) - finite(a.z);
      out.push({ x: finite(a.x) + dx / 2, z: finite(a.z) + dz / 2, yaw: Math.atan2(dx, dz), scale: 1, radius: spec.radius, courseDistance: 0, segment, side: 0, over: true });
    }
    return out;
  }

  // Height of the coast runtime's land strip behind the shoreline (render only).
  function landHeight(inland) {
    return inland <= 22 ? -4.5 + inland / 22 * 6.1 : 1.6 + (inland - 22) * 0.061;
  }

  function placeShore(course, spec, count, cfg, salt) {
    const shore = Array.isArray(course.shore) ? course.shore : [];
    if (shore.length < 2) return [];
    // The shore line is listed from the start of the route to its end.
    const out = [];
    for (let i = 0; i < count; i++) {
      const f = spec.end ? 1 : (i + 0.25 + 0.5 * hash01(i, salt)) / count;
      const p = f * (shore.length - 1), k = Math.min(shore.length - 2, Math.floor(p)), t = p - k;
      const s = shore[k], next = shore[k + 1];
      const inland = lerp(spec.inland[0], spec.inland[1], hash01(i + 31, salt));
      const x = lerp(s.x, next.x, t) - s.nx * inland, z = lerp(s.z, next.z, t) - s.nz * inland;
      const scale = lerp(spec.scale[0], spec.scale[1], hash01(i + 17, salt));
      const radius = spec.radius * scale;
      const courseDistance = minDistanceToCourse(x, z, course);
      if (courseDistance < clearanceFor(cfg) + Math.min(radius, inland + 10)) continue;
      out.push({ x, z, yaw: Math.atan2(s.nx, s.nz) + (hash01(i + 53, salt) - 0.5) * 0.5, scale, radius, courseDistance, segment: -1, side: 0, baseY: landHeight(inland) - 0.6 });
    }
    return out;
  }

  function placeCenter(course, spec, cfg) {
    const c = courseBounds(course);
    const courseDistance = minDistanceToCourse(c.x, c.z, course);
    const room = courseDistance - clearanceFor(cfg);
    const scale = Math.min(spec.scale[1], room / spec.radius);
    if (!(scale >= spec.scale[0])) return [];
    return [{ x: c.x, z: c.z, yaw: 0.4, scale, radius: spec.radius * scale, courseDistance, segment: -1, side: 0 }];
  }

  // A sprint covers far more ground than the fog shows, so its horizon runs along the route:
  // on both sides, or on the land side only for props that describe one coast (arc).
  function placeFarAlong(course, spec, count, cfg, salt) {
    const out = [];
    for (let i = 0; i < count; i++) {
      const at = routeAt(course, (i + 0.5) / count);
      const scale = lerp(spec.scale[0], spec.scale[1], hash01(i + 11, salt));
      const radius = spec.radius * scale;
      const side = spec.arc ? 1 : i % 2 ? 1 : -1;
      for (let attempt = 0; attempt < cfg.offsetAttempts; attempt++) {
        const offset = 70 + lerp(spec.farOffset[0], spec.farOffset[1], hash01(i + 23, salt)) + radius + attempt * 30;
        const x = at.x + at.fz * side * offset, z = at.z - at.fx * side * offset;
        const courseDistance = minDistanceToCourse(x, z, course);
        if (courseDistance < radius + cfg.minClearance + 30) continue;
        out.push({ x, z, yaw: hash01(i + 41, salt) * Math.PI * 2, scale, radius, courseDistance, segment: -1, side });
        break;
      }
    }
    return out;
  }

  function placeFar(course, spec, count, cfg, salt) {
    if (Race.isSprint(course)) return placeFarAlong(course, spec, count, cfg, salt);
    const c = courseBounds(course);
    const arc = spec.arc || [0, Math.PI * 2];
    const out = [];
    for (let i = 0; i < count; i++) {
      const fraction = arc[1] >= Math.PI * 2 - 1e-6 ? i / count : (count === 1 ? 0.5 : i / (count - 1));
      const angle = arc[0] + arc[1] * fraction + (hash01(i, salt) - 0.5) * 0.18;
      const scale = lerp(spec.scale[0], spec.scale[1], hash01(i + 11, salt));
      const distance = c.radius + lerp(spec.farOffset[0], spec.farOffset[1], hash01(i + 23, salt)) + spec.radius * scale;
      const x = c.x + Math.sin(angle) * distance, z = c.z + Math.cos(angle) * distance;
      const courseDistance = minDistanceToCourse(x, z, course);
      if (courseDistance < spec.radius * scale + cfg.minClearance) continue;
      out.push({ x, z, yaw: hash01(i + 41, salt) * Math.PI * 2, scale, radius: spec.radius * scale, courseDistance, segment: -1, side: 0 });
    }
    return out;
  }

  // Returns [{ prop, placements }] for the course. Pure; never mutates the course.
  function derivePlacements(event, course, options) {
    const theme = themeFor(event);
    const cps = course && Array.isArray(course.checkpoints) ? course.checkpoints : [];
    if (!theme || cps.length < 2) return [];
    const cfg = Object.assign({}, DEFAULTS, { laneHalfWidth: Math.max(DEFAULTS.laneHalfWidth, finite(course.laneHalfWidth)) }, options || {});
    const mobile = Boolean(cfg.mobile);
    const budgetScale = Math.max(0, Math.min(1, finite(cfg.budgetScale, 1)));
    const place = { side: placeSide, bank: placeBank, far: placeFar, over: placeOver, shore: placeShore };
    return theme.props.map((spec, index) => {
      const fixed = spec.placement === 'center' || spec.placement === 'over' || spec.end;
      const base = (mobile ? spec.mobile : spec.desktop) * (spec.placement === 'side' ? routeScale(course) : 1);
      const count = fixed ? spec.desktop : Math.max(1, Math.round(base * budgetScale));
      return { prop: spec, placements: spec.placement === 'center' ? placeCenter(course, spec, cfg) : place[spec.placement](course, spec, count, cfg, index + 3) };
    });
  }

  // Longer routes get more props beside the lane, up to 1.7 times the budget.
  function routeScale(course) {
    return Race.isSprint(course) ? Math.max(1, Math.min(1.7, Race.routeLengthM(course) / 1000)) : 1;
  }

  function budget(themeId, mobile) {
    const theme = THEMES[themeId];
    if (!theme) return { props: 0, parts: 0, instances: 0 };
    let parts = 0, instances = 0;
    for (const spec of theme.props) {
      const count = mobile ? spec.mobile : spec.desktop;
      parts += spec.parts.length;
      instances += count * spec.parts.length;
    }
    return { props: theme.props.length, parts, instances };
  }

  function shouldShowForEvent(event, realWorld3DActive) {
    if (realWorld3DActive) return false;
    return Boolean(themeFor(event));
  }

  const api = {
    VERSION,
    DEFAULTS,
    THEMES,
    hash01,
    distancePointToSegment,
    minDistanceToCourse,
    courseBounds,
    themeFor,
    derivePlacements,
    routeAt,
    routeScale,
    budget,
    shouldShowForEvent,
    visualOnly: true,
    collisionAdded: false,
    physicsUntouched: true,
    gameplayUntouched: true,
    raceRulesUntouched: true,
    externalAssets: false,
    courseMutation: false
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.JETSKI_THEMED_TRACK_CORE = api;
})(typeof window !== 'undefined' ? window : globalThis);

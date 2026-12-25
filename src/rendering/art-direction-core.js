// V0.11.8 pure visual art-direction profiles.
(function (root) {
  'use strict';
  const VERSION='V0.11.8';
  const PROFILES=Object.freeze({
    'open-sea':Object.freeze({waterCalm:0x22b8c4,waterNormal:0x0e9dba,waterRough:0x0b7299,zenith:0x0d62c8,upper:0x3f9fe8,horizon:0xc4ecf8,low:0xa4dff0,fog:0xa9ddea,sun:0xffe8c6,sunIntensity:2.05,hemiSky:0xeafaff,hemiGround:0x16495d,hemiIntensity:2.15,exposure:1.02,fogNear:220,fogFar:820,dressing:1}),
    'hawaii-coast':Object.freeze({waterCalm:0x2accc0,waterNormal:0x12b0b2,waterRough:0x0c8399,zenith:0x1478d0,upper:0x58bcec,horizon:0xffe8c4,low:0xf8d8b0,fog:0xd8e4d8,sun:0xffd09a,sunIntensity:2.35,hemiSky:0xfff0cf,hemiGround:0x285e65,hemiIntensity:2.3,exposure:1.04,fogNear:250,fogFar:980,dressing:1}),
    'taiwan-coast':Object.freeze({waterCalm:0x2ba3cc,waterNormal:0x1484bd,waterRough:0x0d5e94,zenith:0x1b5fb4,upper:0x5ba6dc,horizon:0xe2f0f2,low:0xb4d6e2,fog:0xb4d4e0,sun:0xffe5c5,sunIntensity:1.9,hemiSky:0xe4f2f7,hemiGround:0x284f57,hemiIntensity:2.05,exposure:1.00,fogNear:210,fogFar:780,dressing:.8}),
    'sun-moon-lake':Object.freeze({waterCalm:0x89ada0,waterNormal:0x608d83,waterRough:0x47695f,zenith:0x4f7593,upper:0x98b9bd,horizon:0xdce5d5,low:0xb8c9ae,fog:0xc1d1c4,sun:0xffe0ad,sunIntensity:1.75,hemiSky:0xeaf3dc,hemiGround:0x355442,hemiIntensity:1.95,exposure:.94,fogNear:150,fogFar:620,dressing:.55}),
    'pacific-crown-final':Object.freeze({waterCalm:0x1f7299,waterNormal:0x165a84,waterRough:0x10446c,zenith:0x16305c,upper:0x44699c,horizon:0xffd8a4,low:0xb4b4c4,fog:0x9caabc,sun:0xffc986,sunIntensity:1.55,hemiSky:0xb9d1dc,hemiGround:0x162d35,hemiIntensity:1.55,exposure:0.98,fogNear:120,fogFar:560,dressing:.35})
  });
  // V0.11.16 T17 themed tracks, keyed by event id (kept apart from the five world profiles).
  const EVENT_PROFILES=Object.freeze({
    'harbor-city-sprint':Object.freeze({waterCalm:0x2297ae,waterNormal:0x16809c,waterRough:0x0f637e,zenith:0x2068c0,upper:0x4aa2ea,horizon:0xffeed2,low:0xc4e2ee,fog:0xc2dde8,sun:0xffe2b8,sunIntensity:2.0,hemiSky:0xe8f0f5,hemiGround:0x2a4650,hemiIntensity:2.1,exposure:1.02,fogNear:240,fogFar:900,dressing:1}),
    'jungle-canyon-run':Object.freeze({waterCalm:0x1fb58c,waterNormal:0x169a78,waterRough:0x10745c,zenith:0x2388b4,upper:0x62c4d0,horizon:0xeef8d8,low:0xb8e8cc,fog:0xb2dcc0,sun:0xfff0c4,sunIntensity:1.85,hemiSky:0xe6f6d8,hemiGround:0x2a4a2c,hemiIntensity:2.15,exposure:1.00,fogNear:170,fogFar:700,dressing:.3}),
    'volcano-isle-loop':Object.freeze({waterCalm:0x2c6c84,waterNormal:0x1f566c,waterRough:0x173f52,zenith:0x2a1a44,upper:0x8c3e52,horizon:0xffa05c,low:0xe06a40,fog:0xa8685a,sun:0xff9a5a,sunIntensity:1.7,hemiSky:0xf2c2a2,hemiGround:0x2a1e1c,hemiIntensity:1.65,exposure:0.98,fogNear:160,fogFar:720,dressing:.25}),
    'sunset-coast-cruise':Object.freeze({waterCalm:0x3c86ac,waterNormal:0x2e6f98,waterRough:0x22547a,zenith:0x3a3c9c,upper:0xd87488,horizon:0xffbc68,low:0xff8c50,fog:0xf4ae88,sun:0xffa260,sunIntensity:2.25,hemiSky:0xffd6b0,hemiGround:0x3a2c3a,hemiIntensity:2.0,exposure:1.02,fogNear:260,fogFar:1000,dressing:.8}),
    'glacier-drift':Object.freeze({waterCalm:0x3cb4d8,waterNormal:0x249ac8,waterRough:0x18769e,zenith:0x1b62c0,upper:0x74c0f0,horizon:0xeefaff,low:0xc8e8f8,fog:0xd0ebf8,sun:0xf5fbff,sunIntensity:2.3,hemiSky:0xf4fbff,hemiGround:0x4a6a80,hemiIntensity:2.4,exposure:1.04,fogNear:230,fogFar:880,dressing:.2})
  });
  function hasEventProfile(eventId){return typeof eventId==='string'&&Object.prototype.hasOwnProperty.call(EVENT_PROFILES,eventId);}
  function profileFor(worldMode,eventId){if(hasEventProfile(eventId))return EVENT_PROFILES[eventId];return eventId==='pacific-crown-final'?PROFILES['pacific-crown-final']:(PROFILES[worldMode]||PROFILES['open-sea']);}
  function clamp01(v){return Math.max(0,Math.min(1,Number(v)||0));}
  function dressingCount(base,qualityScale,profile){return Math.max(0,Math.round(Math.max(0,base|0)*clamp01(qualityScale)*(profile?clamp01(profile.dressing):1)));}
  const api={VERSION,PROFILES,EVENT_PROFILES,profileFor,hasEventProfile,clamp01,dressingCount};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  root.JETSKI_ART_DIRECTION_CORE=api;
})(typeof window!=='undefined'?window:globalThis);

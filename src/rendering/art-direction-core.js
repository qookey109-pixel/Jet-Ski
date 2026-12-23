// V0.11.8 pure visual art-direction profiles.
(function (root) {
  'use strict';
  const VERSION='V0.11.8';
  const PROFILES=Object.freeze({
    'open-sea':Object.freeze({waterCalm:0x72a5ac,waterNormal:0x4e929d,waterRough:0x456f80,zenith:0x315f8f,upper:0x6fa6c4,horizon:0xd2e5e5,low:0xaacdd4,fog:0xb8d7dc,sun:0xffe8c6,sunIntensity:2.05,hemiSky:0xeafaff,hemiGround:0x16495d,hemiIntensity:2.15,exposure:.96,fogNear:220,fogFar:820,dressing:1}),
    'hawaii-coast':Object.freeze({waterCalm:0x73beb5,waterNormal:0x409f9e,waterRough:0x347f8a,zenith:0x327db0,upper:0x86bfd1,horizon:0xffd9ad,low:0xe8c29d,fog:0xd7d8ca,sun:0xffd09a,sunIntensity:2.35,hemiSky:0xfff0cf,hemiGround:0x285e65,hemiIntensity:2.3,exposure:1.02,fogNear:250,fogFar:980,dressing:1}),
    'taiwan-coast':Object.freeze({waterCalm:0x87aab5,waterNormal:0x628b9d,waterRough:0x455f76,zenith:0x416c91,upper:0x86aebf,horizon:0xd8ded8,low:0xabbfc0,fog:0xbacdd0,sun:0xffe5c5,sunIntensity:1.9,hemiSky:0xe4f2f7,hemiGround:0x284f57,hemiIntensity:2.05,exposure:.92,fogNear:210,fogFar:780,dressing:.8}),
    'sun-moon-lake':Object.freeze({waterCalm:0x89ada0,waterNormal:0x608d83,waterRough:0x47695f,zenith:0x4f7593,upper:0x98b9bd,horizon:0xdce5d5,low:0xb8c9ae,fog:0xc1d1c4,sun:0xffe0ad,sunIntensity:1.75,hemiSky:0xeaf3dc,hemiGround:0x355442,hemiIntensity:1.95,exposure:.94,fogNear:150,fogFar:620,dressing:.55}),
    'pacific-crown-final':Object.freeze({waterCalm:0x557d90,waterNormal:0x385a74,waterRough:0x263e58,zenith:0x142b46,upper:0x35566b,horizon:0xa9b2b0,low:0x657980,fog:0x84979c,sun:0xffc986,sunIntensity:1.55,hemiSky:0xb9d1dc,hemiGround:0x162d35,hemiIntensity:1.55,exposure:.86,fogNear:120,fogFar:560,dressing:.35})
  });
  // V0.11.16 T17 themed tracks, keyed by event id (kept apart from the five world profiles).
  const EVENT_PROFILES=Object.freeze({
    'harbor-city-sprint':Object.freeze({waterCalm:0x5f8e9a,waterNormal:0x4a7a8a,waterRough:0x37606f,zenith:0x2f5a86,upper:0x7fa6c2,horizon:0xe6d8c4,low:0xb9c3c2,fog:0xc3cdcc,sun:0xffe2b8,sunIntensity:2.0,hemiSky:0xe8f0f5,hemiGround:0x2a4650,hemiIntensity:2.1,exposure:.95,fogNear:240,fogFar:900,dressing:1}),
    'jungle-canyon-run':Object.freeze({waterCalm:0x4f9a7e,waterNormal:0x3a8068,waterRough:0x2c6352,zenith:0x3d7a8a,upper:0x8fbfae,horizon:0xd7e6c4,low:0xa9c6a2,fog:0xb3cba7,sun:0xfff0c4,sunIntensity:1.85,hemiSky:0xe6f6d8,hemiGround:0x2a4a2c,hemiIntensity:2.15,exposure:.94,fogNear:170,fogFar:700,dressing:.3}),
    'volcano-isle-loop':Object.freeze({waterCalm:0x4a6670,waterNormal:0x35505a,waterRough:0x283c45,zenith:0x2e2434,upper:0x6a4a52,horizon:0xf0a070,low:0xb4705a,fog:0x8f7468,sun:0xff9a5a,sunIntensity:1.7,hemiSky:0xf2c2a2,hemiGround:0x2a1e1c,hemiIntensity:1.65,exposure:.9,fogNear:160,fogFar:720,dressing:.25}),
    'sunset-coast-cruise':Object.freeze({waterCalm:0x6f8fa6,waterNormal:0x56778f,waterRough:0x405a70,zenith:0x34407a,upper:0xc98370,horizon:0xffb36b,low:0xff8f5a,fog:0xf0b48a,sun:0xffa260,sunIntensity:2.25,hemiSky:0xffd6b0,hemiGround:0x3a2c3a,hemiIntensity:2.0,exposure:1.04,fogNear:260,fogFar:1000,dressing:.8}),
    'glacier-drift':Object.freeze({waterCalm:0x6fa0b6,waterNormal:0x56879e,waterRough:0x3f6a80,zenith:0x2f68a6,upper:0x8ec0e2,horizon:0xeaf5ff,low:0xc8dcea,fog:0xd6e8f2,sun:0xf5fbff,sunIntensity:2.3,hemiSky:0xf4fbff,hemiGround:0x4a6a80,hemiIntensity:2.4,exposure:1.0,fogNear:230,fogFar:880,dressing:.2})
  });
  function hasEventProfile(eventId){return typeof eventId==='string'&&Object.prototype.hasOwnProperty.call(EVENT_PROFILES,eventId);}
  function profileFor(worldMode,eventId){if(hasEventProfile(eventId))return EVENT_PROFILES[eventId];return eventId==='pacific-crown-final'?PROFILES['pacific-crown-final']:(PROFILES[worldMode]||PROFILES['open-sea']);}
  function clamp01(v){return Math.max(0,Math.min(1,Number(v)||0));}
  function dressingCount(base,qualityScale,profile){return Math.max(0,Math.round(Math.max(0,base|0)*clamp01(qualityScale)*(profile?clamp01(profile.dressing):1)));}
  const api={VERSION,PROFILES,EVENT_PROFILES,profileFor,hasEventProfile,clamp01,dressingCount};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  root.JETSKI_ART_DIRECTION_CORE=api;
})(typeof window!=='undefined'?window:globalThis);

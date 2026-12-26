// Player-chosen conditions: wave size and weather. Pure rules and numbers, no DOM or Three.js.
// Waves change the ride, so only a track's own waves count for best times and ghosts.
// Weather is picture and sound only.
(function (root) {
  'use strict';

  const VERSION = 'CONDITIONS-1';
  const STORAGE_KEY = 'swimRing.conditions.v1';
  const freeze = Object.freeze;

  // 'track' keeps the wave size each track was designed with. The other ids are keys of
  // GAME_CONFIG.water.seaStates.
  const WAVES = freeze([
    freeze({ id: 'track', name: '賽道預設' }),
    freeze({ id: 'gentle', name: '平靜' }),
    freeze({ id: 'normal', name: '一般' }),
    freeze({ id: 'rough', name: '洶湧' }),
    freeze({ id: 'storm', name: '狂浪' })
  ]);
  // Free Ride keeps its own size, so trying a storm there never touches race records.
  const FREE_WAVES = freeze(WAVES.filter(item => item.id !== 'track').map(item => item.id));
  const PLACES = freeze([
    freeze({ id: 'open-sea', name: '外海', icon: '🌊' }),
    freeze({ id: 'taiwan-coast', name: '七星潭', icon: '⛰️' }),
    freeze({ id: 'hawaii-coast', name: '威基基', icon: '🌺' }),
    freeze({ id: 'sun-moon-lake', name: '日月潭', icon: '🏞️' })
  ]);
  const SEA_NAMES = freeze({ gentle: '平靜', calm: '小浪', normal: '一般', rough: '洶湧', storm: '狂浪' });

  // sky: how far (0-1) and towards which colours the track's own look is pulled, so a storm on
  // the volcano still looks like the volcano. drops: rain or snow. sound: 0-1 levels.
  const WEATHERS = freeze([
    freeze({ id: 'clear', name: '晴天', icon: '☀️' }),
    freeze({
      id: 'rain', name: '小雨', icon: '🌦️', overcast: 0.62,
      sky: freeze({ pull: 0.66, zenith: 0x587286, upper: 0x7d95a4, horizon: 0xbccbd1, low: 0xaebfc7, fog: 0xa9bac2, water: 0x4c7f8e,
        waterPull: 0.38, sun: 0.5, hemi: 0.92, exposure: 0.98, fogNear: 0.6, fogFar: 0.78 }),
      drops: freeze({ kind: 'rain', amount: 0.6, fall: 17, wind: freeze([2.4, 0.9]), sway: 0, size: 0.010, exposure: 0.026, opacity: 0.62, color: 0xd9e8f0 }),
      splash: 0.5, sound: freeze({ rain: 0.42, wind: 0.2 })
    }),
    freeze({
      id: 'downpour', name: '暴雨', icon: '🌧️', overcast: 0.95,
      sky: freeze({ pull: 0.86, zenith: 0x33434f, upper: 0x4f626f, horizon: 0x84969f, low: 0x788a94, fog: 0x788a94, water: 0x3b626f,
        waterPull: 0.6, sun: 0.2, hemi: 0.76, exposure: 0.96, fogNear: 0.3, fogFar: 0.52 }),
      drops: freeze({ kind: 'rain', amount: 1.5, fall: 23, wind: freeze([7.5, 2.6]), sway: 0, size: 0.014, exposure: 0.034, opacity: 0.85, color: 0xd4e4ec }),
      splash: 1, sound: freeze({ rain: 1, wind: 0.6 })
    }),
    freeze({
      id: 'thunder', name: '雷雨', icon: '⛈️', overcast: 1, lightning: true,
      sky: freeze({ pull: 0.9, zenith: 0x1f2838, upper: 0x384459, horizon: 0x6d7b90, low: 0x5f6d82, fog: 0x5f6d82, water: 0x2f4f62,
        waterPull: 0.66, sun: 0.14, hemi: 0.66, exposure: 0.95, fogNear: 0.32, fogFar: 0.56 }),
      drops: freeze({ kind: 'rain', amount: 1.3, fall: 23, wind: freeze([8.5, 3]), sway: 0, size: 0.014, exposure: 0.034, opacity: 0.78, color: 0xc9d8e8 }),
      splash: 1, sound: freeze({ rain: 0.9, wind: 0.7 })
    }),
    freeze({
      id: 'snow', name: '下雪', icon: '🌨️', overcast: 0.85,
      sky: freeze({ pull: 0.82, zenith: 0x8c9fb0, upper: 0xaebccb, horizon: 0xe2e9ee, low: 0xd2dce4, fog: 0xcfd9e1, water: 0x5f8797,
        waterPull: 0.45, sun: 0.42, hemi: 1.0, exposure: 1.0, fogNear: 0.42, fogFar: 0.62 }),
      drops: freeze({ kind: 'snow', amount: 1.9, fall: 2.1, wind: freeze([1.3, 0.5]), sway: 0.55, size: 0.055, exposure: 0.004, opacity: 1, color: 0xffffff }),
      splash: 0, sound: freeze({ rain: 0, wind: 0.32 })
    }),
    freeze({
      id: 'blizzard', name: '暴風雪', icon: '❄️', overcast: 1,
      sky: freeze({ pull: 0.92, zenith: 0x9aa9b6, upper: 0xaebac5, horizon: 0xd3dce3, low: 0xc6d1d9, fog: 0xc6d1d9, water: 0x567683,
        waterPull: 0.6, sun: 0.16, hemi: 0.95, exposure: 0.98, fogNear: 0.14, fogFar: 0.4 }),
      drops: freeze({ kind: 'snow', amount: 2.4, fall: 4.6, wind: freeze([14, 5]), sway: 0.7, size: 0.048, exposure: 0.009, opacity: 0.95, color: 0xffffff }),
      splash: 0, sound: freeze({ rain: 0, wind: 1 })
    })
  ]);
  const byId = list => freeze(Object.fromEntries(list.map(item => [item.id, item])));
  const WAVE_BY_ID = byId(WAVES);
  const WEATHER_BY_ID = byId(WEATHERS);
  // Gates stay readable: however thick the weather, fog never closes in further than this.
  const MIN_FOG_FAR_M = 300;

  const has = (map, id) => typeof id === 'string' && Object.prototype.hasOwnProperty.call(map, id);
  const clamp01 = v => Math.max(0, Math.min(1, Number(v) || 0));

  // flashDefault: what a player who never chose gets (off when the device asks for less motion).
  function sanitize(input, flashDefault) {
    const src = input && typeof input === 'object' ? input : {};
    return {
      waves: has(WAVE_BY_ID, src.waves) ? src.waves : 'track',
      freeWaves: FREE_WAVES.includes(src.freeWaves) ? src.freeWaves : 'normal',
      weather: has(WEATHER_BY_ID, src.weather) ? src.weather : 'clear',
      flash: typeof src.flash === 'boolean' ? src.flash : flashDefault !== false
    };
  }

  function seaStateFor(event, waves) {
    const own = event && event.seaState || 'normal';
    return waves === 'track' || !has(WAVE_BY_ID, waves) ? own : waves;
  }

  // A run counts for the best time and the ghost only in the waves the track was made with.
  function countsForRecord(event, seaState) {
    return seaState === (event && event.seaState || 'normal');
  }

  function mixHex(a, b, t) {
    const k = clamp01(t);
    const ch = shift => Math.round(((a >> shift) & 255) + (((b >> shift) & 255) - ((a >> shift) & 255)) * k);
    return (ch(16) << 16) | (ch(8) << 8) | ch(0);
  }

  // The track's art-direction profile seen through the weather.
  const profileCache = new Map();
  function weatherProfile(base, weatherId) {
    const weather = WEATHER_BY_ID[weatherId];
    const sky = weather && weather.sky;
    if (!sky || !base) return base;
    let perWeather = profileCache.get(base);
    if (!perWeather) profileCache.set(base, perWeather = {});
    if (perWeather[weatherId]) return perWeather[weatherId];
    const out = Object.assign({}, base);
    for (const key of ['zenith', 'upper', 'horizon', 'low', 'fog']) out[key] = mixHex(base[key], sky[key], sky.pull);
    for (const key of ['waterCalm', 'waterNormal', 'waterRough']) out[key] = mixHex(base[key], sky.water, sky.waterPull);
    out.sun = mixHex(base.sun, 0xdfe7ec, sky.pull * 0.8);
    out.hemiSky = mixHex(base.hemiSky, sky.horizon, sky.pull * 0.6);
    out.sunIntensity = base.sunIntensity * sky.sun;
    out.hemiIntensity = base.hemiIntensity * sky.hemi;
    out.exposure = base.exposure * sky.exposure;
    out.fogFar = Math.max(MIN_FOG_FAR_M, base.fogFar * sky.fogFar);
    out.fogNear = Math.min(base.fogNear * sky.fogNear, out.fogFar * 0.6);
    return perWeather[weatherId] = freeze(out);
  }

  const MAX_DROPS = 2400;
  const DROPS = freeze({ low: 380, medium: 700, high: 950, ultra: 1200 });
  function dropCount(weatherId, level, mobile) {
    const drops = WEATHER_BY_ID[weatherId] && WEATHER_BY_ID[weatherId].drops;
    if (!drops) return 0;
    return Math.min(MAX_DROPS, Math.round((DROPS[level] || DROPS.medium) * drops.amount * (mobile ? 0.8 : 1)));
  }

  // One soft swell of light per strike: 0.14 s up, about 0.8 s down, no flicker. Strikes are at
  // least STRIKE_GAP_S[0] apart, far below the three flashes a second that can trigger seizures.
  const STRIKE_GAP_S = freeze([7, 15]);
  const FLASH_PEAK = 0.3;
  function flashLevel(ageS) {
    if (!(ageS >= 0) || ageS > 1.1) return 0;
    const up = clamp01(ageS / 0.14);
    const down = clamp01((1.1 - ageS) / 0.96);
    return up * up * (3 - 2 * up) * down * down;
  }

  const api = {
    VERSION, STORAGE_KEY, WAVES, FREE_WAVES, PLACES, WEATHERS, WAVE_BY_ID, WEATHER_BY_ID, SEA_NAMES, MIN_FOG_FAR_M, MAX_DROPS,
    STRIKE_GAP_S, FLASH_PEAK, sanitize, seaStateFor, countsForRecord, mixHex, weatherProfile, dropCount, flashLevel
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.JETSKI_CONDITIONS_CORE = api;
})(typeof window !== 'undefined' ? window : globalThis);

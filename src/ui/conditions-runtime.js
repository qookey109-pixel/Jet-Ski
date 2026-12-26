// Wave size and weather: the player's choice, its panel, and where it is stored.
// Opened from the menu, the pause screen and Free Ride, where the same panel also holds the place,
// the one-off giant waves and the way back to the menu. Rules live in src/game/conditions-core.js.
(function (root) {
  'use strict';

  const Core = root.JETSKI_CONDITIONS_CORE;
  const Manager = root.JETSKI_RACE_MANAGER;
  if (!Core || !Manager || typeof document === 'undefined') return;

  const calmDevice = Boolean(root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches);
  let prefs = Core.sanitize(null, !calmDevice);
  try { prefs = Core.sanitize(JSON.parse(localStorage.getItem(Core.STORAGE_KEY) || 'null'), !calmDevice); } catch (_) {}

  const phase = () => Manager.state && Manager.state.phase || 'menu';
  const inRace = () => ['preparing', 'countdown', 'racing', 'paused'].includes(phase());
  const freeRide = () => phase() === 'free-ride';
  const seaStateFor = event => Core.seaStateFor(event, prefs.waves);

  function applyWeather() {
    const weather = root.JETSKI_WEATHER;
    if (!weather) return;
    weather.setWeather(prefs.weather);
    weather.setFlash(prefs.flash);
  }

  // Outside a race the sea follows the choice at once; a running race keeps the waves it started with.
  function applyWaves() {
    if (!inRace() && typeof selectSeaState === 'function') selectSeaState(freeRide() ? prefs.freeWaves : seaStateFor(Manager.selectedEvent));
  }

  function set(next) {
    const before = prefs;
    prefs = Core.sanitize(Object.assign({}, prefs, next));
    try { localStorage.setItem(Core.STORAGE_KEY, JSON.stringify(prefs)); } catch (_) {}
    applyWeather();
    if (prefs.waves !== before.waves || prefs.freeWaves !== before.freeWaves) applyWaves();
    render();
    return prefs;
  }

  // ---------------------------------------------------------------- panel ----
  const style = document.createElement('style');
  style.textContent = `
    .cnd-panel{position:fixed;inset:0;z-index:76;display:none;align-items:center;justify-content:flex-end;padding:max(10px,env(safe-area-inset-top)) max(14px,env(safe-area-inset-right)) max(10px,env(safe-area-inset-bottom)) max(14px,env(safe-area-inset-left));font-family:Inter,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;color:#fff}
    .cnd-panel.show{display:flex}
    body.cnd-open .jr-screen{visibility:hidden}
    .cnd-card{box-sizing:border-box;width:min(430px,60vw);max-height:calc(100dvh - 20px);overflow:auto;padding:20px 22px;border:1px solid rgba(255,255,255,.2);border-radius:22px;background:rgba(4,24,40,.9);box-shadow:0 24px 80px rgba(0,0,0,.4)}
    .cnd-title{font-size:24px;font-weight:950;line-height:1.1;margin:0}
    .cnd-label{display:flex;justify-content:space-between;gap:8px;font-size:12px;font-weight:900;color:#aeeeff;margin:14px 0 7px}
    .cnd-label span{font-weight:700;color:#fff;opacity:.72}
    .cnd-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:7px}
    .cnd-grid.waves{grid-template-columns:1.35fr repeat(4,minmax(0,1fr))}
    .cnd-option{appearance:none;min-height:46px;padding:4px;border:1px solid rgba(255,255,255,.18);border-radius:13px;background:rgba(255,255,255,.07);color:#fff;font:850 14px/1.15 inherit;font-family:inherit;cursor:pointer;white-space:nowrap}
    .cnd-option[aria-checked="true"]{border-color:#8ff3ff;background:rgba(40,170,225,.42);box-shadow:inset 0 0 0 1px #8ff3ff}
    .cnd-option:focus-visible,.cnd-foot button:focus-visible{outline:3px solid #8ff3ff;outline-offset:2px}
    .cnd-note{min-height:2.7em;margin:11px 0 0;font-size:12px;line-height:1.35;opacity:.86}
    .cnd-foot{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-top:10px}
    .cnd-flash{appearance:none;min-height:44px;padding:0 13px;border:1px solid rgba(255,255,255,.2);border-radius:999px;background:rgba(255,255,255,.07);color:#fff;font:800 13px/1 inherit;font-family:inherit;cursor:pointer}
    .cnd-free{display:none}
    .cnd-panel[data-mode="free"] .cnd-free{display:grid}
    .cnd-panel[data-mode="free"] .cnd-label.cnd-free{display:flex}
    .cnd-panel[data-mode="free"] :is([data-cnd-wave="track"],[data-cnd-track],[data-cnd-foot],[data-cnd-note]){display:none}
    .cnd-panel[data-mode="free"] .cnd-card{display:flex;flex-direction:column;width:min(600px,68vw)}
    .cnd-panel[data-mode="free"] .cnd-grid.waves,.cnd-grid.places{grid-template-columns:repeat(4,minmax(0,1fr))}
    .cnd-panel[data-mode="free"] [data-cnd-weather]{grid-template-columns:repeat(6,minmax(0,1fr))}
    .cnd-grid.giants{grid-template-columns:repeat(2,minmax(0,1fr))}
    .cnd-head{display:flex;align-items:center;justify-content:space-between;gap:10px}
    .cnd-head .cnd-actions{gap:8px}
    @media(max-width:760px){.cnd-panel[data-mode="free"] [data-cnd-weather]{grid-template-columns:repeat(3,minmax(0,1fr))}}
    @media(max-height:480px){.cnd-card{padding:12px 16px}.cnd-title{font-size:19px}.cnd-label{margin:9px 0 5px}.cnd-option{min-height:44px}.cnd-note{margin-top:8px}.cnd-foot{margin-top:6px}}
    @media(max-width:620px){.cnd-panel{align-items:flex-end;justify-content:center}.cnd-card{width:100%}}
  `;
  document.head.appendChild(style);

  const panel = document.createElement('div');
  panel.className = 'cnd-panel';
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-label', '海浪與天氣');
  panel.innerHTML = `
    <div class="cnd-card">
      <div class="cnd-head">
        <h2 class="cnd-title" data-cnd-title>海浪與天氣</h2>
        <div class="cnd-actions cnd-free" style="grid-auto-flow:column">
          <button type="button" class="jr-btn" data-cnd-menu>回主選單</button>
          <button type="button" class="jr-btn primary" data-cnd-ride>繼續騎乘</button>
        </div>
      </div>
      <div class="cnd-label cnd-free">地點</div>
      <div class="cnd-grid places cnd-free" role="radiogroup" aria-label="地點" data-cnd-places></div>
      <div class="cnd-label">海浪大小 <span data-cnd-track></span></div>
      <div class="cnd-grid waves" role="radiogroup" aria-label="海浪大小" data-cnd-waves></div>
      <div class="cnd-label">天氣</div>
      <div class="cnd-grid" role="radiogroup" aria-label="天氣" data-cnd-weather></div>
      <div class="cnd-label cnd-free">來一道大浪</div>
      <div class="cnd-grid giants cnd-free">
        <button type="button" class="cnd-option" data-cnd-giant="triggerRogue">🌊 瘋狗浪</button>
        <button type="button" class="cnd-option" data-cnd-giant="triggerTsunami">🌊 海嘯</button>
      </div>
      <p class="cnd-note" data-cnd-note role="status"></p>
      <div class="cnd-foot" data-cnd-foot>
        <button type="button" class="cnd-flash" data-cnd-flash></button>
        <button type="button" class="jr-btn primary" data-cnd-close>完成</button>
      </div>
    </div>`;
  document.body.appendChild(panel);
  const part = name => panel.querySelector(`[data-cnd-${name}]`);

  const DATA_KEY = { waves: 'cndWave', weather: 'cndWeatherId', place: 'cndPlace' };
  const world = () => root.V097_WORLD_MODES;
  function choose(kind, id) {
    if (kind === 'place') { if (world()) world().setMode(id); render(); return; }
    set({ [kind === 'waves' && freeRide() ? 'freeWaves' : kind]: id });
  }
  function option(kind, item) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'cnd-option';
    button.setAttribute('role', 'radio');
    button.dataset[DATA_KEY[kind]] = item.id;
    button.textContent = item.icon ? `${item.icon} ${item.name}` : item.name;
    button.addEventListener('click', () => choose(kind, item.id));
    return button;
  }
  const waveButtons = Core.WAVES.map(item => option('waves', item));
  const weatherButtons = Core.WEATHERS.map(item => option('weather', item));
  const placeButtons = Core.PLACES.map(item => option('place', item));
  part('places').append(...placeButtons);
  part('waves').append(...waveButtons);
  part('weather').append(...weatherButtons);

  const openButtons = [];
  function noteText(event) {
    if (inRace() && Manager.course && Manager.course.seaState !== seaStateFor(event)) return '海浪大小會在重新開始比賽後改變，天氣現在就換。';
    if (!Core.countsForRecord(event, seaStateFor(event))) return '自選海浪大小時照樣拿星星、解鎖賽道，但不列入最佳紀錄和幽靈。';
    return '天氣只改變畫面和聲音，不影響船速和最佳紀錄。';
  }

  function render() {
    const event = Manager.selectedEvent;
    const free = freeRide();
    const waves = free ? prefs.freeWaves : prefs.waves;
    const place = world() && world().mode;
    panel.dataset.mode = free ? 'free' : 'race';
    panel.setAttribute('aria-label', part('title').textContent = free ? '自由騎乘' : '海浪與天氣');
    placeButtons.forEach((button, i) => button.setAttribute('aria-checked', String(Core.PLACES[i].id === place)));
    waveButtons.forEach((button, i) => button.setAttribute('aria-checked', String(Core.WAVES[i].id === waves)));
    weatherButtons.forEach((button, i) => button.setAttribute('aria-checked', String(Core.WEATHERS[i].id === prefs.weather)));
    part('track').textContent = `這條賽道原本是${Core.SEA_NAMES[event && event.seaState || 'normal']}`;
    part('note').textContent = noteText(event);
    part('flash').textContent = `閃電閃光：${prefs.flash ? '柔和' : '關閉'}`;
    part('flash').setAttribute('aria-pressed', String(prefs.flash));
    const chosen = [];
    if (prefs.waves !== 'track') chosen.push(Core.WAVE_BY_ID[prefs.waves].name);
    if (prefs.weather !== 'clear') chosen.push(Core.WEATHER_BY_ID[prefs.weather].name);
    for (const button of openButtons) button.textContent = `🌊 海浪與天氣${chosen.length ? `：${chosen.join('・')}` : ''}`;
  }

  // Free Ride starts with the keys shown for a few seconds instead of a permanent line of text.
  const hint = document.createElement('div');
  hint.className = 'jr-free-hint';
  hint.textContent = '方向鍵或 WASD 騎乘　空白鍵 衝刺　Esc 選項';
  document.body.appendChild(hint);
  let hintTimer = 0;
  function showHint() {
    root.clearTimeout(hintTimer);
    hint.classList.add('show');
    hintTimer = root.setTimeout(() => hint.classList.remove('show'), 6000);
  }

  let lastFocus = null;
  function open() {
    if (freeRide() && typeof clearDrivingControls === 'function') clearDrivingControls();
    lastFocus = document.activeElement;
    render();
    panel.classList.add('show');
    document.body.classList.add('cnd-open');
    panel.querySelector('.cnd-option[aria-checked="true"]').focus({ preventScroll: true });
  }
  function close() {
    panel.classList.remove('show');
    document.body.classList.remove('cnd-open');
    if (lastFocus && document.contains(lastFocus)) lastFocus.focus({ preventScroll: true });
  }
  part('close').addEventListener('click', close);
  part('ride').addEventListener('click', close);
  part('menu').addEventListener('click', () => { close(); Manager.showMainMenu(); });
  for (const button of panel.querySelectorAll('[data-cnd-giant]')) button.addEventListener('click', () => {
    const giants = root.V01052_NATURAL_DISASTERS;
    if (giants && giants.available) giants[button.dataset.cndGiant]();
    close();
  });
  part('flash').addEventListener('click', () => set({ flash: !prefs.flash }));
  panel.addEventListener('click', event => { if (event.target === panel) close(); });
  // Keys pressed here must not reach the race (Escape would resume a paused one).
  panel.addEventListener('keydown', event => {
    event.stopPropagation();
    if (event.key === 'Escape') { event.preventDefault(); close(); return; }
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
    const group = step && [placeButtons, waveButtons, weatherButtons].find(list => list.includes(document.activeElement));
    if (!group) return;
    event.preventDefault();
    const shown = group.filter(button => button.offsetParent);
    shown[(shown.indexOf(document.activeElement) + step + shown.length) % shown.length].focus();
  });

  // Beside the main buttons, not inside "More", so it is seen without searching.
  for (const screen of ['menu', 'pause']) {
    const actions = document.querySelector(`[data-jr-screen="${screen}"] .jr-actions`);
    if (!actions) continue;
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'jr-btn';
    button.dataset.conditionsOpen = screen;
    button.addEventListener('click', open);
    actions.querySelector('[data-jr-action="free"],[data-jr-action="restart"]').after(button);
    openButtons.push(button);
  }

  root.addEventListener('jetski:race-selected', () => { applyWaves(); render(); });
  root.addEventListener('jetski:free-ride', () => { applyWaves(); showHint(); });

  root.JETSKI_CONDITIONS = {
    version: Core.VERSION,
    storageKey: Core.STORAGE_KEY,
    get preferences() { return Object.assign({}, prefs); },
    seaStateFor,
    set,
    open,
    close
  };
  applyWeather();
  applyWaves();
  render();
})(typeof window !== 'undefined' ? window : globalThis);

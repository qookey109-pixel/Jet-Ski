// V0.11.4 Graphics Settings + Dynamic Quality runtime.
(function (root) {
  'use strict';

  const Core = root.JETSKI_QUALITY_CORE;
  if (!Core || typeof renderer === 'undefined') return;

  const VERSION = 'V0.11.4';
  const STORAGE = 'swimRing.graphics.v0114';
  const safariBudget = root.V09932_SAFARI_GPU_BUDGET;
  const safariDesktop = Boolean(safariBudget && safariBudget.budget && safariBudget.budget.safariDesktop);
  const state = {
    mode: 'auto',
    autoLevel: 'medium',
    resolutionScale: 1,
    shadowOverride: null,
    motionEffects: true,
    appliedLevel: null,
    effectivePixelRatio: 1,
    reflectionSize: null,
    reflectionFps: null,
    shadows: true,
    autoChanges: 0,
    lastReason: 'initial',
    badSeconds: 0,
    goodSeconds: 0
  };

  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE) || 'null');
    if (saved && typeof saved === 'object') {
      state.mode = Core.normalizeMode(saved.mode);
      state.resolutionScale = Core.clamp(saved.resolutionScale == null ? 1 : saved.resolutionScale, 0.6, 1);
      state.shadowOverride = typeof saved.shadowOverride === 'boolean' ? saved.shadowOverride : null;
      state.motionEffects = saved.motionEffects !== false;
    }
  } catch (_) {}

  const motionStyle = document.createElement('style');
  motionStyle.textContent = `
    body.v0114-ui-motion-off .jr-countdown{animation:none!important}
    body.v0114-ui-motion-off .jr-btn,
    body.v0114-ui-motion-off .jr-toast{transition:none!important}
  `;
  document.head.appendChild(motionStyle);

  function applyMotionPreference() {
    document.body.classList.toggle('v0114-ui-motion-off', !state.motionEffects);
  }

  function persist() {
    try {
      localStorage.setItem(STORAGE, JSON.stringify({
        mode: state.mode,
        resolutionScale: state.resolutionScale,
        shadowOverride: state.shadowOverride,
        motionEffects: state.motionEffects
      }));
    } catch (_) {}
  }

  function currentBudget() {
    return Core.buildBudget(
      state.mode,
      state.autoLevel,
      root.devicePixelRatio || 1,
      state.resolutionScale,
      safariDesktop,
      state.shadowOverride
    );
  }

  function applyBudget(reason) {
    const budget = currentBudget();
    renderer.setPixelRatio(budget.effectivePixelRatio);
    renderer.setSize(root.innerWidth, root.innerHeight);
    if (renderer.shadowMap) {
      renderer.shadowMap.enabled = Boolean(budget.shadows);
      if (budget.shadows) renderer.shadowMap.needsUpdate = true;
    }
    const waterApi = root.V091_VIRTOCEAN_WATER;
    if (waterApi && waterApi.renderTarget && typeof waterApi.renderTarget.setSize === 'function') {
      waterApi.renderTarget.setSize(budget.reflectionSize, budget.reflectionSize);
    }
    const perf = root.V09931_SAFARI_PERFORMANCE;
    if (perf && typeof perf.setReflectionBudget === 'function') perf.setReflectionBudget(budget.reflectionFps);
    state.reflectionFps = budget.reflectionFps;
    state.appliedLevel = budget.level;
    state.effectivePixelRatio = budget.effectivePixelRatio;
    state.reflectionSize = budget.reflectionSize;
    state.shadows = budget.shadows;
    state.lastReason = reason || 'manual';
    refreshUi();
    return budget;
  }

  function setMode(mode) {
    state.mode = Core.normalizeMode(mode);
    if (state.mode === 'auto' && !Core.PRESETS[state.autoLevel]) state.autoLevel = 'medium';
    state.badSeconds = 0;
    state.goodSeconds = 0;
    persist();
    return applyBudget('mode');
  }

  function setResolutionScale(value) {
    state.resolutionScale = Core.clamp(value, 0.6, 1);
    persist();
    return applyBudget('resolution');
  }

  function setShadowOverride(value) {
    state.shadowOverride = value == null ? null : Boolean(value);
    persist();
    return applyBudget('shadow');
  }

  function setMotionEffects(value) {
    state.motionEffects = Boolean(value);
    applyMotionPreference();
    persist();
    refreshUi();
  }

  const panel = document.createElement('div');
  panel.setAttribute('aria-label', 'graphics settings');
  panel.style.cssText = [
    'position:fixed','inset:0','z-index:70','display:none','align-items:center','justify-content:center',
    'background:rgba(1,8,16,.72)','backdrop-filter:blur(10px)','-webkit-backdrop-filter:blur(10px)',
    'font-family:Inter,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif','color:#fff'
  ].join(';');
  panel.innerHTML = `
    <div class="jr-settings-card">
      <h2 class="jr-settings-title">Settings</h2>
      <div class="jr-settings-columns">
        <section>
          <h3>GRAPHICS</h3>
          <div class="jr-settings-row" data-quality-modes></div>
          <label class="jr-settings-slider"><span><span>清晰度</span><span data-quality-scale-value></span></span>
            <input data-quality-scale type="range" min="0.6" max="1" step="0.05"></label>
          <div class="jr-settings-row">
            <button type="button" data-quality-shadow></button>
            <button type="button" data-quality-motion></button>
          </div>
        </section>
        <section data-settings-sound><h3>AUDIO</h3></section>
      </div>
      <div class="jr-settings-foot">
        <span data-settings-extra></span>
        <span class="jr-settings-version">V0.11.16</span>
        <button type="button" class="jr-btn primary" data-quality-close>Done</button>
      </div>
    </div>`;
  const settingsStyle = document.createElement('style');
  settingsStyle.textContent = `
    .jr-settings-card{box-sizing:border-box;width:min(760px,92vw);padding:24px 26px;border:1px solid rgba(255,255,255,.18);border-radius:24px;background:linear-gradient(145deg,rgba(5,28,45,.97),rgba(3,17,31,.96));box-shadow:0 30px 90px rgba(0,0,0,.42)}
    .jr-settings-title{margin:0 0 14px;font-size:28px;font-weight:950;line-height:1.1}
    .jr-settings-card h3{margin:0 0 10px;font-size:14px;font-weight:900;color:#8fe9ff}
    .jr-settings-columns{display:grid;grid-template-columns:1fr 1fr;gap:28px}
    .jr-settings-row{display:flex;gap:8px;flex-wrap:wrap}
    .jr-settings-row button{appearance:none;min-height:44px;min-width:44px;padding:0 14px;border-radius:999px;border:1px solid rgba(255,255,255,.2);background:rgba(255,255,255,.07);color:#fff;font:850 14px/1 inherit;font-family:inherit;cursor:pointer}
    .jr-settings-row button[aria-pressed="true"]{border-color:#8ff3ff;background:rgba(40,170,225,.42)}
    .jr-settings-slider{display:block;margin:12px 0;font-size:14px;font-weight:800}
    .jr-settings-slider>span{display:flex;justify-content:space-between;margin-bottom:4px}
    .jr-settings-slider input{width:100%;height:28px;margin:0;accent-color:#35c6ff}
    @media(min-width:621px){
      [data-audio-controls]{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px 16px}
      [data-audio-controls] .jr-settings-slider{margin:0;min-width:0}
      [data-audio-controls] input{display:block;min-width:0;height:36px}
    }
    .jr-settings-foot{display:flex;align-items:center;gap:12px;margin-top:16px}
    .jr-settings-version{margin-left:auto;font-size:12px;opacity:.6}
    .jr-settings-card :is(button,input):focus-visible{outline:3px solid #8ff3ff;outline-offset:2px}
    @media(max-width:620px){.jr-settings-columns{grid-template-columns:1fr;gap:16px}}
    @media(max-height:480px){.jr-settings-card{padding:12px 18px}.jr-settings-title{font-size:20px;margin-bottom:6px}.jr-settings-card h3{margin-bottom:6px}.jr-settings-slider{margin:6px 0}.jr-settings-foot{margin-top:6px}}
  `;
  document.head.appendChild(settingsStyle);
  document.body.appendChild(panel);

  const modesEl = panel.querySelector('[data-quality-modes]');
  const scaleEl = panel.querySelector('[data-quality-scale]');
  const scaleValueEl = panel.querySelector('[data-quality-scale-value]');
  const shadowButton = panel.querySelector('[data-quality-shadow]');
  const motionButton = panel.querySelector('[data-quality-motion]');

  for (const mode of ['auto', 'low', 'medium', 'high', 'ultra']) {
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.qualityMode = mode;
    button.textContent = mode.toUpperCase();
    button.addEventListener('click', () => setMode(mode));
    modesEl.appendChild(button);
  }

  scaleEl.addEventListener('input', () => setResolutionScale(Number(scaleEl.value)));
  shadowButton.addEventListener('click', () => {
    const next = state.shadowOverride == null ? !state.shadows : !state.shadowOverride;
    setShadowOverride(next);
  });
  motionButton.addEventListener('click', () => setMotionEffects(!state.motionEffects));
  panel.querySelector('[data-quality-close]').addEventListener('click', () => { panel.style.display = 'none'; });
  panel.addEventListener('click', event => { if (event.target === panel) panel.style.display = 'none'; });

  function openPanel() {
    panel.style.display = 'flex';
    refreshUi();
  }

  function installSettingsButtons() {
    const targets = [
      document.querySelector('[data-jr-screen="menu"] .jr-actions'),
      document.querySelector('[data-jr-screen="pause"] .jr-actions')
    ];
    for (const target of targets) {
      if (!target || target.querySelector('[data-quality-open]')) continue;
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'jr-btn';
      button.dataset.qualityOpen = '1';
      button.textContent = 'Settings';
      button.addEventListener('click', openPanel);
      target.appendChild(button);
    }
  }

  function refreshUi() {
    if (!modesEl) return;
    for (const button of modesEl.querySelectorAll('[data-quality-mode]')) {
      button.setAttribute('aria-pressed', String(button.dataset.qualityMode === state.mode));
    }
    scaleEl.value = String(state.resolutionScale);
    scaleValueEl.textContent = `${Math.round(state.resolutionScale * 100)}%`;
    shadowButton.textContent = `Shadows: ${state.shadows ? 'ON' : 'OFF'}`;
    shadowButton.setAttribute('aria-pressed', String(state.shadows));
    motionButton.setAttribute('aria-pressed', String(state.motionEffects));
    motionButton.textContent = `UI Motion: ${state.motionEffects ? 'ON' : 'OFF'}`;
  }

  installSettingsButtons();
  applyMotionPreference();
  root.addEventListener('resize', () => applyBudget('resize'));

  let lastAutoCheck = performance.now();
  function autoTick(now) {
    if (state.mode === 'auto' && now - lastAutoCheck >= 1000) {
      const perf = root.V09931_SAFARI_PERFORMANCE && root.V09931_SAFARI_PERFORMANCE.state;
      if (perf && perf.sampleCount > 30) {
        const result = Core.nextAutoLevel(state.autoLevel, perf, state, (now - lastAutoCheck) / 1000);
        if (result.level !== state.autoLevel) {
          state.autoLevel = result.level;
          state.autoChanges += 1;
          applyBudget('auto');
        }
      }
      lastAutoCheck = now;
    }
    requestAnimationFrame(autoTick);
  }

  applyBudget('initial');
  requestAnimationFrame(autoTick);

  const versionNode = document.querySelector('#version');
  if (versionNode) versionNode.textContent = VERSION;
  document.title = `Swim Ring Racing ${VERSION}`;

  root.JETSKI_QUALITY = {
    version: VERSION,
    state,
    openPanel,
    setMode,
    setResolutionScale,
    setShadowOverride,
    setMotionEffects,
    applyBudget,
    safariBaselinePreserved: true,
    physicsCadenceUntouched: true
  };
})(typeof window !== 'undefined' ? window : globalThis);
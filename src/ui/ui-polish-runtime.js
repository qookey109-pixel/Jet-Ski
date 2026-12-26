// Interface polish: reachable buttons on short screens, readable race HUD, course map,
// off-screen gate pointer and a visible craft preview. UI/observer only.
(function (root) {
  'use strict';

  const Core = root.JETSKI_UI_POLISH_CORE;
  const Manager = root.JETSKI_RACE_MANAGER;
  if (!Core || !Manager || typeof document === 'undefined') return;

  const style = document.createElement('style');
  style.id = 'jr-ui-polish-style';
  style.textContent = `
    /* ---- every dialog scrolls inside itself and keeps its buttons on screen ---- */
    .uip-dialog{max-height:calc(100dvh - 24px)!important;overflow:auto;overscroll-behavior:contain;box-sizing:border-box}
    .uip-dialog>.uip-actions{position:sticky;bottom:-26px;z-index:3;margin-inline:-26px;padding:12px 26px 22px;background:linear-gradient(180deg,rgba(3,18,32,0),rgba(3,18,32,.96) 34%)}
    .jr-onboarding-actions{display:flex;gap:10px;flex-wrap:wrap}

    /* ---- race HUD ---- */
    body:is(.v01114-race-focus,:not(.dev-tools)) .hud>div:nth-child(2){display:flex;align-items:baseline;gap:5px;font-size:11px;font-weight:800;color:#dff7ff}
    body:is(.v01114-race-focus,:not(.dev-tools)) .hud{padding:5px 13px 6px;border-radius:14px}
    body:is(.v01114-race-focus,:not(.dev-tools)) #speed{display:inline-block;min-width:1.7em;text-align:right;font-size:30px;font-weight:1000;line-height:1;color:#fff;font-variant-numeric:tabular-nums;text-shadow:0 2px 10px rgba(0,0,0,.45)}
    body.v01114-ux .jr-hud .jr-hud-item{flex-direction:column;align-items:center;gap:1px;min-width:42px}
    body.v01114-ux .jr-hud .jr-hud-label,body.v01114-compact-landscape .jr-hud .jr-hud-label{display:block;font-size:10px;letter-spacing:.06em;line-height:1.2;opacity:.86}
    body.v01114-ux .jr-hud .jr-hud-value{line-height:1.15}
    body.v01114-compact-landscape .jr-hud .jr-hud-value{font-size:14px}
    body.v01114-ux .jr-hud [data-jr-position]{font-size:20px;color:#ffe27a}
    body.v01114-ux .jr-hud [data-jr-time]{min-width:5.4em;text-align:center}
    .uip-guide{position:fixed;z-index:24;pointer-events:none;display:none;color:#fff;font-family:Inter,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif}
    body.uip-racing .uip-guide{display:block}
    .uip-map{top:calc(10px + var(--jr-safe-top,0px));right:calc(12px + var(--jr-safe-right,0px));width:124px;height:124px;border-radius:18px;border:1px solid rgba(255,255,255,.28);background:rgba(3,24,40,.50)}
    .uip-map canvas{width:100%;height:100%;display:block}
    body.v01114-compact-landscape .uip-map{width:96px;height:96px;border-radius:14px}
    .jr-ui .jr-btn.jr-touch-pause{right:calc(144px + var(--jr-safe-right,0px));top:calc(10px + var(--jr-safe-top,0px))}
    body.v01114-compact-landscape .jr-ui .jr-btn.jr-touch-pause{right:calc(116px + var(--jr-safe-right,0px))}
    .uip-pointer{top:42%;padding:8px 13px;border-radius:999px;background:rgba(255,211,52,.95);color:#1b2530;font-weight:1000;font-size:15px;white-space:nowrap;opacity:0;transition:opacity .15s}
    .uip-pointer.left{left:calc(14px + var(--jr-safe-left,0px))}.uip-pointer.right{right:calc(14px + var(--jr-safe-right,0px))}
    .uip-pointer.show{opacity:1}
    /* The map credit sat on top of the throttle on phones. It now sits under the course map. */
    body.v01114-compact-landscape .jet-osm-credit{bottom:auto!important;top:calc(110px + var(--jr-safe-top,0px))!important;right:calc(12px + var(--jr-safe-right,0px))!important;font-size:9px!important}
    .jr-ui button:focus-visible,.mobile-controls button:focus-visible,[data-roster-screen] button:focus-visible{outline:3px solid #8ff3ff;outline-offset:2px}
    body.v01114-compact-landscape .uip-pointer{top:36%;font-size:13px}
    /* The start lights sit in the arch, not on top of the rider. */
    .jr-countdown{top:31%!important}
    body.v01114-compact-landscape .jr-countdown{top:42%!important}
    .jr-event-intro-meta{font-size:11px!important;letter-spacing:.05em!important;opacity:.9!important}
    /* One message per gate: the banner sits under the HUD, and the toast that repeated it stays out of the way. */
    .v01116-feedback-banner[data-kind="checkpoint"]{top:84px;font-size:20px}
    .jr-toast[data-uip-gate]{display:none}

    /* ---- small text that was 8-9 px ---- */
    .jr-event-sub{font-size:11px;opacity:.82}.jr-event-meta{font-size:11px}
    .rcs-tag{font-size:10.5px;opacity:.82}.rcs-label{font-size:11px;letter-spacing:.08em;opacity:.8}
    .jr-stat small{font-size:10px;letter-spacing:.06em;opacity:.8}
    .jr-livery-meta{font-size:10.5px!important}

    /* ---- results ---- */
    .jr-standing-row{grid-template-columns:minmax(52px,auto) minmax(0,1fr) auto!important}
    .jr-standing-place{white-space:nowrap}
    [data-jr-screen="results"] .jr-actions{position:sticky;bottom:-28px;z-index:3;margin-inline:-34px;padding:12px 34px 24px;background:linear-gradient(180deg,rgba(3,18,32,0),rgba(3,18,32,.96) 34%)}

    /* Placement and times on the left, standings on the right. */
    @media(min-width:700px){
      [data-jr-screen="results"] .jr-card{display:grid;grid-template-columns:minmax(0,.82fr) minmax(0,1.18fr);column-gap:24px;align-content:start;width:min(820px,94vw)}
      [data-jr-screen="results"] .jr-card>*{grid-column:1}
      [data-jr-screen="results"] .jr-title{display:none}
      [data-jr-screen="results"] .jr-result-placement{margin:8px 0}
      [data-jr-screen="results"] .jr-result-event{margin:4px 0 10px;font-size:14px;letter-spacing:0;opacity:.85}
      [data-jr-screen="results"] .jr-result-grid{grid-template-columns:repeat(2,minmax(0,1fr));margin:0}
      [data-jr-screen="results"] .jr-standings{grid-column:2;grid-row:1/span 4;margin:0;align-self:start}
      [data-jr-screen="results"] :is(.jr-progression-result,.jr-actions){grid-column:1/-1}
      [data-jr-screen="results"] .jr-progression-result{margin:14px 0 0}
    }
    .jr-progression-result{font-size:14px!important}
    .jr-earned{font-size:22px;letter-spacing:.1em;color:#ffe27a!important}
    .jr-standing-name{font-size:14px!important;letter-spacing:0!important}.jr-standing-status{font-size:13px!important;opacity:.8!important}
    .jr-ui .jr-kicker{letter-spacing:.04em;font-size:14px}
    /* The highlighted card already names the track. */
    [data-jr-screen="menu"] .jr-kicker{display:none}
    .jr-ui .jr-event-name{font-size:14px!important}.jr-ui .jr-event-meta{font-size:12px!important}.jr-ui .jr-event-sub{font-size:12px}
    .jr-ui [data-jr-screen="menu"] .jr-sub{font-size:14px!important}
    .jr-ui .jr-tour-status{font-size:12px!important;letter-spacing:0;opacity:.9}
    [data-jr-screen="pause"] .jr-card{width:fit-content!important;max-width:92vw}
    .jr-challenge-state{display:none}
    .jr-challenge-item{min-height:0!important}
    .jr-challenge-name{font-size:14px!important}.jr-challenge-desc,.jr-challenge-status,.jr-garage-status{font-size:13px!important;opacity:.85!important}
    .jr-livery-name{font-size:13px!important}
    .jr-livery-card:disabled{opacity:.62!important}
    [data-jr-screen="pause"] .jr-title{font-size:clamp(26px,6vh,40px)!important;margin-bottom:18px}
    [data-jr-screen="menu"] .jr-title{font-size:clamp(28px,6vh,46px)!important;line-height:1.1!important}

    /* ---- driving: Boost energy inside the button on touch screens, a bar on computers ---- */
    .jr-boost-button{overflow:hidden;font-size:17px!important;min-width:84px!important;min-height:58px!important}
    .jr-boost-button::after{content:'';position:absolute;left:12px;right:12px;bottom:8px;height:5px;border-radius:9px;background:linear-gradient(90deg,#fff calc(var(--energy,1)*100%),rgba(0,0,0,.35) 0)}
    body.v01114-touch .jr-boost-meter{display:none!important}
    body.v01114-mouse-only :is(.mobile-controls,.jr-boost-button){display:none!important}

    /* Challenge news sits beside the buttons, not over the standings. */
    body[data-v01114-phase="finished"] .jr-challenge-toast{top:auto!important;left:auto!important;right:calc(18px + var(--jr-safe-right,0px))!important;bottom:calc(16px + var(--jr-safe-bottom,0px))!important;transform:none!important;max-width:min(340px,40vw);white-space:normal;border-radius:14px;z-index:90}

    /* ---- rider and craft select: the craft you are choosing stays in view ---- */
    .rcs-panel{background:linear-gradient(90deg,rgba(1,8,16,0) 30%,rgba(1,8,16,.55))}
    .rcs-card{width:min(560px,62vw)}

    @media(orientation:landscape) and (max-height:520px){
      .uip-dialog{padding:16px 20px!important}
      .uip-dialog>.uip-actions{bottom:-16px;margin:8px -20px 0!important;padding:10px 20px 14px}
      .jr-player-status{margin:6px 0 8px!important}
      .jr-player-status-item{padding:3px 12px!important}
      .jr-save-title{font-size:24px!important}
      .jr-onboarding{padding:10px!important}
      .jr-onboarding-title{font-size:22px;margin-bottom:4px}
      .jr-onboarding-copy{font-size:13px}
      .jr-onboarding-grid{gap:7px!important;margin:9px 0!important}
      .jr-onboarding-step{padding:7px 11px!important}
      .jr-onboarding-step strong{margin-bottom:1px!important}
      .jr-onboarding-step span{font-size:13px!important;line-height:1.35!important}
      .jr-garage-card>div:first-child,.jr-challenge-card>div:first-child{font-size:24px!important}
      .jr-garage-grid,.jr-challenge-grid{margin:12px 0!important}
      .jr-livery-card{min-height:96px!important}
      .jr-challenge-grid{gap:6px!important;margin:8px 0!important}
      .jr-challenge-item{padding:7px 12px!important}
      .jr-challenge-card{position:relative}
      .jr-challenge-card>.uip-actions{position:absolute;top:14px;right:20px;bottom:auto;margin:0!important;padding:0!important;background:none}
      .rcs-card{padding:12px 14px}
      .rcs-name{font-size:11px;white-space:nowrap}

      [data-jr-screen="results"] .jr-result-placement{font-size:54px;margin:4px 0}
      [data-jr-screen="results"] .jr-stat{padding:7px 10px}
      [data-jr-screen="results"] .jr-stat strong{font-size:14px}
      [data-jr-screen="results"] .jr-standings{gap:5px}
      [data-jr-screen="results"] .jr-standing-row{padding:6px 12px}
      [data-jr-screen="results"] .jr-progression-result{margin-top:10px;padding:7px 12px}
      [data-jr-screen="results"] .jr-actions{bottom:-16px;margin:4px -18px 0;padding:10px 18px 12px}
      [data-jr-screen="pause"]{align-items:center!important;padding-top:0!important}
    }
  `;
  document.head.appendChild(style);

  // ------------------------------------------------------------- dialogs ----
  const DIALOGS = [
    ['.jr-onboarding-card', '.jr-onboarding-actions'],
    ['.jr-garage-card', '[data-garage-close]'],
    ['.jr-challenge-card', '[data-challenge-close]'],
    ['.jr-save-card', '.jr-save-actions'],
    ['.jr-settings-card', '.jr-settings-foot']
  ];
  function tagDialogs() {
    for (const [cardSelector, actionSelector] of DIALOGS) {
      const hit = document.querySelector(cardSelector);
      if (!hit) continue;
      let card = hit;
      if (hit.tagName === 'BUTTON') card = hit.parentElement && hit.parentElement.parentElement;
      if (!card || card.classList.contains('uip-dialog')) continue;
      card.classList.add('uip-dialog');
      let actions = card.querySelector(actionSelector);
      while (actions && actions.parentElement !== card) actions = actions.parentElement;
      // Save & Recovery explains itself below its buttons, so its row stays in the text flow.
      if (actions && cardSelector !== '.jr-save-card') actions.classList.add('uip-actions');
    }
  }

  const toast = document.querySelector('[data-jr-toast]');
  if (toast) {
    new MutationObserver(() => toast.toggleAttribute('data-uip-gate', /^\s*(GATE|拱門)/.test(toast.textContent)))
      .observe(toast, { childList: true, characterData: true, subtree: true });
  }

  // The race clock is wall time, so a call or an app switch would otherwise cost the race.
  document.addEventListener('visibilitychange', () => {
    const race = root.JETSKI_RACE_MANAGER;
    if (document.hidden && race && race.state.phase === 'racing') race.pauseRace();
  });

  // ------------------------------------------------- course map + pointer ----
  const map = document.createElement('div');
  map.className = 'uip-guide uip-map';
  map.setAttribute('aria-hidden', 'true');
  const canvas = document.createElement('canvas');
  const SIZE = 192;
  canvas.width = canvas.height = SIZE;
  map.appendChild(canvas);
  const ctx = canvas.getContext('2d');
  const pointer = document.createElement('div');
  pointer.className = 'uip-guide uip-pointer';
  pointer.setAttribute('aria-hidden', 'true');
  document.body.append(map, pointer);

  function hex(value, fallback) {
    return Number.isFinite(value) ? `#${value.toString(16).padStart(6, '0')}` : fallback;
  }
  function dot(p, r, fill, ring) {
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
    ctx.fillStyle = fill;
    ctx.fill();
    if (ring) { ctx.lineWidth = 3; ctx.strokeStyle = ring; ctx.stroke(); }
  }
  function drawMap() {
    if (!ctx) return;
    const course = Manager.course;
    const gates = course && course.checkpoints;
    if (!gates || gates.length < 2) return;
    const view = Core.fit(gates, SIZE, 26);
    if (!view) return;
    const next = Manager.state.nextCheckpointIndex;
    ctx.clearRect(0, 0, SIZE, SIZE);
    ctx.lineJoin = ctx.lineCap = 'round';
    ctx.beginPath();
    gates.forEach((g, i) => { const p = view.project(g.x, g.z); if (i) ctx.lineTo(p.x, p.y); else ctx.moveTo(p.x, p.y); });
    if (Core.isClosed(course)) ctx.closePath();
    ctx.lineWidth = 11; ctx.strokeStyle = 'rgba(2,16,28,.55)'; ctx.stroke();
    ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(214,244,255,.85)'; ctx.stroke();
    gates.forEach((g, i) => { if (i !== next) dot(view.project(g.x, g.z), 4.5, 'rgba(255,255,255,.95)'); });
    if (gates[next]) dot(view.project(gates[next].x, gates[next].z), 10, Manager.state.gateMissed ? '#ff4b3e' : '#ffd334', '#10202c');
    const ai = root.JETSKI_RACE_AI;
    if (ai && Array.isArray(ai.racers)) for (const entry of ai.racers) {
      dot(view.project(entry.agent.x, entry.agent.z), 7, hex(entry.config && entry.config.color, '#ff8d7a'), 'rgba(6,22,34,.9)');
    }
    const me = view.project(ski.position.x, ski.position.z);
    ctx.save();
    ctx.translate(me.x, me.y);
    ctx.rotate(-yaw);
    ctx.beginPath();
    ctx.moveTo(0, -15); ctx.lineTo(10, 11); ctx.lineTo(0, 5); ctx.lineTo(-10, 11); ctx.closePath();
    ctx.fillStyle = '#fff'; ctx.strokeStyle = '#0b1d2a'; ctx.lineWidth = 4; ctx.stroke(); ctx.fill();
    ctx.restore();
  }
  function updatePointer() {
    const gates = Manager.course && Manager.course.checkpoints;
    const gate = gates && gates[Manager.state.nextCheckpointIndex];
    const hint = Manager.state.phase === 'racing' ? Core.gatePointer(ski.position, yaw, gate) : { side: null };
    pointer.classList.toggle('show', Boolean(hint.side));
    if (!hint.side) return;
    pointer.classList.toggle('left', hint.side === 'left');
    pointer.classList.toggle('right', hint.side === 'right');
    const metres = `${Math.round(hint.distance / 5) * 5} m`;
    pointer.textContent = hint.side === 'left' ? `◀ ${metres}` : `${metres} ▶`;
  }

  // -------------------------------------------------- craft preview camera ----
  // While rider/craft select is open, circle the player's craft and shift the view so it
  // stands in the free space left of the card. Camera only; the craft itself is not moved.
  const preview = { active: false, angle: 0.75 };
  if (typeof updateCamera === 'function' && typeof camera !== 'undefined' && typeof ski !== 'undefined') {
    const previousUpdateCamera = updateCamera;
    updateCamera = function uiPolishCamera(dt) {
      const roster = root.JETSKI_ROSTER;
      const open = Boolean(roster && roster.isOpen);
      if (!open) {
        if (preview.active) { preview.active = false; camera.clearViewOffset(); }
        previousUpdateCamera(dt);
        return;
      }
      previousUpdateCamera(dt);
      const quality = root.JETSKI_QUALITY && root.JETSKI_QUALITY.state;
      if (!quality || quality.motionEffects !== false) preview.angle += dt * 0.32;
      const card = document.querySelector('.rcs-card');
      const left = card ? card.getBoundingClientRect().left : root.innerWidth;
      const free = Math.max(120, left);
      const distance = Math.max(4.6, Math.min(9, 4.6 * 330 / free * (root.innerHeight / 390)));
      const a = ski.rotation.y + preview.angle;
      const y = ski.position.y + 0.15;
      camera.position.set(ski.position.x + Math.sin(a) * distance, y + distance * 0.24, ski.position.z + Math.cos(a) * distance);
      camera.lookAt(ski.position.x, y, ski.position.z);
      const shift = Math.round(root.innerWidth / 2 - free / 2);
      camera.setViewOffset(root.innerWidth, root.innerHeight, shift, 0, root.innerWidth, root.innerHeight);
      const sky = root.V092_XORXOR_PASS && root.V092_XORXOR_PASS.sky;
      if (sky) sky.position.copy(camera.position);
      preview.active = true;
    };
  }

  // ---------------------------------------------------------------- loop ----
  let lastMap = 0;
  function tick(now) {
    const phase = Manager.state.phase;
    const racing = phase === 'countdown' || phase === 'racing';
    document.body.classList.toggle('uip-racing', racing);
    if (racing && now - lastMap >= 66) { lastMap = now; drawMap(); updatePointer(); }
    root.requestAnimationFrame(tick);
  }
  tagDialogs();
  root.setTimeout(tagDialogs, 1200);
  root.requestAnimationFrame(tick);

  root.JETSKI_UI_POLISH = { version: Core.VERSION, map, pointer, preview, drawMap, tagDialogs, uiOnly: true, physicsUntouched: true, gameplayRulesUntouched: true };
})(typeof window !== 'undefined' ? window : globalThis);

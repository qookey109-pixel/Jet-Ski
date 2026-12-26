// Tells the rider when an arch was missed and offers the way back. UI only: the race rules in
// race-course.js decide what counts, and race-manager.js moves the craft.
(function (root) {
  'use strict';

  const Manager = root.JETSKI_RACE_MANAGER;
  if (!Manager || typeof document === 'undefined') return;

  const style = document.createElement('style');
  style.id = 'jr-gate-guide-style';
  style.textContent = `
    .jr-gate-guide{position:fixed;left:50%;top:calc(84px + env(safe-area-inset-top,0px));z-index:35;transform:translateX(-50%);display:none;align-items:center;gap:12px;padding:7px 8px 7px 18px;border-radius:999px;border:2px solid rgba(255,196,186,.9);background:rgba(150,24,18,.9);box-shadow:0 12px 34px rgba(0,0,0,.34);color:#fff;font:900 16px/1.2 Inter,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;white-space:nowrap;pointer-events:none}
    .jr-gate-guide.show{display:flex}
    .jr-gate-guide button{pointer-events:auto;min-height:44px;padding:0 18px;border:0;border-radius:999px;background:#ffd334;color:#1b2530;font:inherit;cursor:pointer;touch-action:manipulation}
    .jr-gate-guide button[hidden]{display:none}
    @media(orientation:landscape) and (max-height:520px){.jr-gate-guide{top:calc(66px + env(safe-area-inset-top,0px));font-size:15px}}
  `;
  document.head.appendChild(style);

  const box = document.createElement('div');
  box.className = 'jr-gate-guide';
  box.setAttribute('role', 'status');
  const text = document.createElement('span');
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = 'Back to the arch';
  box.append(text, button);
  document.body.appendChild(box);

  const NOTICE_MS = 1300;
  const state = { visible: false, missed: 0, returned: 0 };
  let noticeUntil = 0;

  // A second finger does not produce a click while the throttle is held, so act on the press.
  button.addEventListener('pointerdown', event => {
    event.preventDefault();
    Manager.returnToGate();
  });
  button.addEventListener('click', () => Manager.returnToGate());

  function say(message, withButton) {
    text.textContent = message;
    button.hidden = !withButton;
  }

  root.addEventListener('jetski:gate-missed', () => {
    state.missed += 1;
    noticeUntil = 0;
    say('Missed the arch', true);
    const audio = root.JETSKI_AUDIO;
    if (audio && typeof audio.playCue === 'function') audio.playCue('missed');
  });
  root.addEventListener('jetski:gate-return', () => {
    state.returned += 1;
    noticeUntil = performance.now() + NOTICE_MS;
    say('Go through the arch', false);
  });

  function tick(now) {
    const race = Manager.state;
    const visible = race.phase === 'racing' && (race.gateMissed || now < noticeUntil);
    if (visible !== state.visible) {
      state.visible = visible;
      box.classList.toggle('show', visible);
    }
    root.requestAnimationFrame(tick);
  }
  root.requestAnimationFrame(tick);

  root.JETSKI_GATE_GUIDE = { state, box, button, uiOnly: true, physicsUntouched: true, raceRulesUntouched: true };
})(typeof window !== 'undefined' ? window : globalThis);

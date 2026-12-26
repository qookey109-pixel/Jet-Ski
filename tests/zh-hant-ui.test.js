'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const I18N = require('../src/ui/zh-hant-runtime.js');

assert.strictEqual(I18N.VERSION, 'zh-Hant-TW-v4');
assert.strictEqual(I18N.uiOnly, true);
assert.strictEqual(I18N.physicsUntouched, true);
assert.strictEqual(I18N.gameplayRulesUntouched, true);
assert.strictEqual(I18N.highFrequencyNumericFastPath, true);

const samples = new Map([
  ['PACIFIC', '太平洋'],
  ['CROWN', '皇冠'],
  ['Start Race', '開始比賽'],
  ['Waikīkī Offshore Sprint', '威基基外海衝刺賽'],
  ['JET SKI RACING', '水上摩托競速'],
  ['SAVE & RECOVERY', '遊戲紀錄'],
  ['HOW TO PLAY', '怎麼玩'],
  ['Turn the phone sideways', '把手機轉成橫向'],
  ['STILL RACING', '還在比'],
  ['GATE 1 ✓', '拱門 1 ✓'],
  ['Championship 3 / 9 · ★7/27 · QUALIFYING', '跑完 3 / 9 條賽道 · ★7/27 · 資格賽'],
  ['BRAKE / REV', '煞車 / 倒車'],
  ['GAS', '油門'],
  [' Gas · ', ' 加速 · '],
  [' Brake / Reverse · ', ' 煞車 / 倒車 · '],
  [' Steer · ', ' 轉向 · '],
  [' Pause', ' 暫停'],
  ['CHAMPIONSHIP COMPLETE · PACIFIC CROWN', '冠軍賽完成 · 太平洋皇冠'],
  ['LAP 2 · GATE 4', '第 2 圈 · 拱門 4'],
  ['Island bay loop. 2 laps against three rivals. Finish to progress; place higher to earn more stars.', '群島海灣環線。2 圈，對手 3 名，名次越前面，星星越多。'],
  ['Winding river down to the sea. One run from start to finish against three rivals. Finish to progress; place higher to earn more stars.', '沿蜿蜒河道騎到出海口。從起點一路騎到終點，對手 3 名，名次越前面，星星越多。'],
  ['⇢ ONE WAY', '⇢ 單程'],
  ['↻ 2 LAPS', '↻ 2 圈'],
  ['POINT TO POINT · 4 RACERS · P1 = 3★', '起點到終點 · 4 位選手 · 第 1 名 = 3★'],
  ['Finish 2 more tracks to unlock', '再完成 2 條新賽道即可解鎖'],
  ['Finish 1 more track to unlock', '再完成 1 條新賽道即可解鎖'],
  ['3★ required', '需 3★'],
  ['Next: Lagoon Cyan in 2★', '下一個：潟湖青，還差 2★'],
]);
for (const [source, expected] of samples) {
  assert.strictEqual(I18N.translateText(source), expected, source);
}

// Every tour stop has a Traditional Chinese name and subtitle.
for (const event of require('../src/game/progression-core.js').EVENTS) {
  for (const source of [event.name, event.subtitle]) assert(!/[A-Za-z]{2}/.test(I18N.translateText(source)), `${event.id}: untranslated "${source}"`);
}

// Every tutorial line is translated; only key names stay in Latin letters.
const Onboarding = require('../src/ui/onboarding-core.js');
for (const mode of ['keyboard', 'touch', 'gamepad']) for (const [part, source] of Object.entries(Onboarding.hintsForMode(mode))) {
  const words = I18N.translateText(source).match(/[A-Za-z]{2,}/g) || [];
  assert(words.every(word => ['Esc', 'Start'].includes(word)), `${mode} ${part}: untranslated "${source}"`);
}

const beforeFastSkip = I18N.stats.fastSkipped;
assert.strictEqual(I18N.translateText('1:23.456'), '1:23.456');
assert.strictEqual(I18N.translateText('12 / 12'), '12 / 12');
assert(I18N.stats.fastSkipped >= beforeFastSkip + 2, 'numeric HUD values should use localization fast path');

const root = path.resolve(__dirname, '..');
const index = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
assert(index.includes('<html lang="zh-Hant-TW">'), 'index must declare zh-Hant-TW');
assert(index.includes('<title>水上摩托競速 V0.11.16</title>'), 'Traditional Chinese title missing');
assert(index.includes('./src/ui/zh-hant-runtime.js'), 'localization runtime not loaded');
assert(index.includes('衝刺'), 'static control help should be Traditional Chinese');
assert(index.includes('煞車 / 倒車'), 'mobile brake label should be Traditional Chinese');
assert(index.includes('油門'), 'mobile gas label should be Traditional Chinese');

const qualityRuntime = fs.readFileSync(path.join(root, 'src/rendering/quality-runtime.js'), 'utf8');
assert(qualityRuntime.includes('<span>清晰度</span><span data-quality-scale-value>'), 'quality resolution scale label should be Traditional Chinese');

console.log('zh-Hant UI regression PASS');

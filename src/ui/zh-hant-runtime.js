// Traditional Chinese UI localization layer for Jet Ski Racing.
// UI-only: no gameplay, physics, save schema, progression, or race authority changes.
(function (root) {
  'use strict';

  const VERSION = 'zh-Hant-TW-v4';

  const EXACT = Object.freeze({
    'Your progress, records and settings are kept in this browser only. Export a backup before you change device or clear the browser.': '進度、紀錄和設定只存在這個瀏覽器。換裝置或清除瀏覽器資料前，記得先匯出備份。',
    'Reset Progress keeps the picture and sound settings.': '重設進度不會動到畫面和聲音設定。',
    'The steering and throttle buttons need the wide screen.': '橫向才放得下方向鍵和油門。',
    'Turn the phone sideways': '把手機轉成橫向',
    'Press Back to the arch, or ride back': '按「回到拱門前」，或自己騎回去',
    'Press R, or ride back': '按 R 回到拱門前，或自己騎回去',
    'Pick both in the menu or while paused': '在主選單或暫停時都能換',
    'WAVES AND WEATHER': '海浪和天氣',
    'MISSED ARCH': '沒穿過拱門',
    'STILL RACING': '還在比',
    'JET SKI RACING': '水上摩托競速',
    'Start Race': '開始比賽',
    'Free Ride': '自由騎乘',
    'PAUSED': '已暫停',
    'Resume': '繼續',
    'Restart Race': '重新開始',
    'Main Menu': '主選單',
    'Journey Complete': '賽程完成',
    'FINISH': '完賽',
    'TOTAL': '總時間',
    'BEST LAP': '最佳圈速',
    'GATES': '拱門',
    'Race Again': '再比一次',
    'LAP': '圈數',
    'GATE': '拱門',
    'TIME': '時間',
    'BEST': '最佳',
    'POS': '名次',
    'READY': '準備',
    'Coast data is taking too long. Retry, or start the Open Sea Circuit without coast data.': '海岸地圖等候逾時。可重試，或改跑不需海岸資料的外海環形賽。',
    'Start Open Sea Circuit': '改跑外海環形賽',
    'LOADING': '載入中',
    'GO': '出發',
    'GO!': '出發！',
    'CHECKPOINT': '通過拱門',
    'Missed the arch': '沒穿過拱門',
    'Back to the arch': '回到拱門前',
    'Go through the arch': '從拱門中間穿過去',
    'FINAL LAP': '最後一圈',
    'FINISH!': '完賽！',
    'Next Race': '下一場比賽',
    'Continue Racing': '繼續競速',
    'GARAGE': '塗裝車庫',
    'Done': '完成',
    'CHALLENGES': '挑戰',
    'HOW TO PLAY': '怎麼玩',
    'How to Play': '怎麼玩',
    'Start Selected Race': '開始比賽',
    'Practice Free Ride': '先自由騎乘',
    'Got It': '知道了',
    'DRIVE': '駕駛',
    'BRAKE / REVERSE': '煞車 / 倒車',
    'BOOST': '衝刺',
    'CAMERA / RACE FLOW': '鏡頭和暫停',
    'CHAMPIONSHIP': '冠軍賽',
    'PB GHOST': '最佳紀錄幽靈',
    'LIVERY': '塗裝',
    'SAVE & RECOVERY': '遊戲紀錄',
    'Export Backup': '匯出備份',
    'Import Backup': '匯入備份',
    'Reset Progress': '重設進度',
    'Confirm Reset': '確認重設',
    'Save Data': '遊戲紀錄',
    'AUDIO': '聲音',
    'Master': '總音量',
    'Music': '音樂',
    'GRAPHICS': '畫面',
    'Settings': '設定',
    'AUTO': '自動',
    'LOW': '低',
    'MEDIUM': '中',
    'HIGH': '高',
    'ULTRA': '極高',
    'ON': '開',
    'OFF': '關',
    'NITRO': '衝刺',
    'SET NEW PB': '跑出新紀錄就有幽靈',
    'NO GHOST': '尚無幽靈紀錄',
    'NEW GHOST': '新的幽靈紀錄',
    'PERSONAL BEST GHOST SAVED': '已存下這次的最佳紀錄幽靈',
    'PB Δ': '和最佳紀錄差',
    'FINISHED': '到終點了',
    'COMPLETE': '已完成',
    'INCOMPLETE': '未完成',
    'LOCKED': '未解鎖',
    'DEFAULT': '預設',
    'YOU': '你',
    'RIVAL': '對手',
    'CORAL': '珊瑚',
    'TIDE': '潮汐',
    'MANGO': '芒果',
    // Rider & Craft Select
    'CHOOSE YOUR RIDE': '選車手和船',
    'RIDER': '車手',
    'CRAFT': '船',
    'SPEED': '極速',
    'ACCEL': '加速',
    'TURN': '轉向',
    'TRACK': '賽道',
    'Back': '返回',
    'Race': '出發',
    'Rider and craft select': '選車手和船',
    'KAI': '阿凱',
    'NALU': '娜露',
    'RIKO': '莉可',
    'ATLAS': '亞特',
    'SOL': '索兒',
    'Rookie wave chaser': '追浪新秀',
    'Reef-born racer': '珊瑚礁長大的車手',
    'Harbor street star': '海港街頭明星',
    'Storm-season veteran': '風暴季老將',
    'Sunset coast drifter': '夕陽海岸甩尾手',
    'Wave Dart': '浪鏢號',
    'Reef Cruiser': '礁岩巡航艇',
    'Storm Fin': '風暴鰭',
    'Lagoon Hopper': '潟湖跳跳艇',
    'Classic balanced hull': '經典均衡船身',
    'Fast launch, steady grip': '起步最快，過彎穩',
    'Highest top speed, wide turns': '極速最高，轉彎較寬',
    'Sharpest turns, lower top speed': '轉向最靈活，極速較低',
    'QUALIFYING': '資格賽',
    'PACIFIC CROWN': '太平洋皇冠',
    'PACIFIC': '太平洋',
    'CROWN': '皇冠',
    'GOLD': '金牌',
    'SILVER': '銀牌',
    'BRONZE': '銅牌',
    'VICTORY': '勝利',
    'PODIUM': '站上頒獎台',
    'Open Sea Circuit': '外海環形賽',
    'Waikīkī Offshore Sprint': '威基基外海衝刺賽',
    'Qixingtan Bluewater Run': '七星潭藍海賽',
    'Pacific Crown Final': '太平洋皇冠決賽',
    'Harbor City Circuit': '海港城市環形賽',
    'Jungle Canyon Run': '叢林峽谷賽',
    'Volcano Isle Loop': '火山島環島賽',
    'Sunset Coast Cruise': '夕陽海岸巡航賽',
    'Glacier Drift': '極地冰川漂移賽',
    'Island bay loop': '群島海灣環線',
    'Breakwater chicanes': '防波堤連續彎',
    'Sea arches into the setting sun': '穿越海蝕拱門，迎向夕陽',
    'Along the Oʻahu shore to Diamond Head': '沿歐胡島海岸騎向鑽石頭山',
    'Iceberg slalom': '冰山繞樁',
    'Winding river down to the sea': '沿蜿蜒河道騎到出海口',
    'Hualien bay, deep water to the lighthouse': '花蓮海灣，彎過深海衝向燈塔',
    'Lava ring': '熔岩環島',
    'Rough ocean championship final': '洶湧外海冠軍決賽',
    'Sunset Orange': '夕陽橘',
    'Lagoon Cyan': '潟湖青',
    'Qixingtan Pearl': '七星潭珍珠',
    'Midnight Pacific': '午夜太平洋',
    'Pacific Crown': '太平洋皇冠',
    'FIRST SPLASH': '初次破浪',
    'PODIUM HUNTER': '頒獎台獵手',
    'VICTORY LAP': '勝利之圈',
    'PURE WATER': '純粹海面',
    'PB BREAKER': '破紀錄高手',
    'FOUR HORIZONS': '四方海平線',
    'STAR MASTER': '星級大師',
    'CROWN VICTORY': '皇冠勝利',
    'Finish any Championship race.': '跑完任何一場比賽。',
    'Finish P1 or P2 in any race.': '任何一場比賽拿第 1 或第 2 名。',
    'Win any Championship race.': '任何一場比賽拿第 1 名。',
    'Finish a race without activating Boost.': '整場比賽都不用衝刺。',
    'Beat a Personal Best that already existed before the run.': '打破自己原本的最佳紀錄。',
    'Finish every Championship track.': '跑完每一條賽道。',
    'Reach the maximum Championship stars.': '拿到全部的星星。',
    'Win the Pacific Crown Final.': '太平洋皇冠決賽拿第 1 名。',
    'First Across The Water': '最先衝過終點',
    'Second Place Finish': '第二名完賽',
    'Third Place Finish': '第三名完賽',
    'Race Complete': '比賽完成',
    'Rogue': '瘋狗浪',
    'Tsunami': '海嘯',
    'Lightning': '閃電',
    'Rain': '降雨',
    'Clear': '清除',
    'Capture ready': '截圖已就緒',
    'Capture 8s': '截圖 8 秒',
    'Reset': '重設',
    'Copy': '複製',
    'Guided test ready': '引導測試已就緒',
    'Guided Test': '引導測試',
    'Guided Reset': '重設引導測試'
  });

  const PHRASES = Object.freeze([
    [/Open Sea Circuit/g, '外海環形賽'],
    [/Waikīkī Offshore Sprint/g, '威基基外海衝刺賽'],
    [/Qixingtan Bluewater Run/g, '七星潭藍海賽'],
    [/Pacific Crown Final/g, '太平洋皇冠決賽'],
    [/Harbor City Circuit/g, '海港城市環形賽'],
    [/Jungle Canyon Run/g, '叢林峽谷賽'],
    [/Volcano Isle Loop/g, '火山島環島賽'],
    [/Sunset Coast Cruise/g, '夕陽海岸巡航賽'],
    [/Glacier Drift/g, '極地冰川漂移賽'],
    [/Island bay loop\. /g, '群島海灣環線。'],
    [/Island bay loop/g, '群島海灣環線'],
    [/Breakwater chicanes\. /g, '防波堤連續彎。'],
    [/Breakwater chicanes/g, '防波堤連續彎'],
    [/Sea arches into the setting sun\. /g, '穿越海蝕拱門，迎向夕陽。'],
    [/Sea arches into the setting sun/g, '穿越海蝕拱門，迎向夕陽'],
    [/Along the Oʻahu shore to Diamond Head\. /g, '沿歐胡島海岸騎向鑽石頭山。'],
    [/Along the Oʻahu shore to Diamond Head/g, '沿歐胡島海岸騎向鑽石頭山'],
    [/Iceberg slalom\. /g, '冰山繞樁。'],
    [/Iceberg slalom/g, '冰山繞樁'],
    [/Winding river down to the sea\. /g, '沿蜿蜒河道騎到出海口。'],
    [/Winding river down to the sea/g, '沿蜿蜒河道騎到出海口'],
    [/Hualien bay, deep water to the lighthouse\. /g, '花蓮海灣，彎過深海衝向燈塔。'],
    [/Hualien bay, deep water to the lighthouse/g, '花蓮海灣，彎過深海衝向燈塔'],
    [/Lava ring\. /g, '熔岩環島。'],
    [/Lava ring/g, '熔岩環島'],
    [/Rough ocean championship final\. /g, '洶湧外海冠軍決賽。'],
    [/Rough ocean championship final/g, '洶湧外海冠軍決賽'],
    [/One run from start to finish against three rivals\. Finish to progress; place higher to earn more stars\./g, '從起點一路騎到終點，對手 3 名，名次越前面，星星越多。'],
    [/Finish ([0-9]+) more tracks? to unlock/g, '再完成 $1 條新賽道即可解鎖'],
    [/POINT TO POINT/g, '起點到終點'],
    [/ONE WAY/g, '單程'],
    [/([0-9]+) laps? against three rivals\. Finish to progress; place higher to earn more stars\./gi, '$1 圈，對手 3 名，名次越前面，星星越多。'],
    [/Sunset Orange/g, '夕陽橘'],
    [/Lagoon Cyan/g, '潟湖青'],
    [/Qixingtan Pearl/g, '七星潭珍珠'],
    [/Midnight Pacific/g, '午夜太平洋'],
    [/Pacific Crown/g, '太平洋皇冠'],
    [/FIRST SPLASH/g, '初次破浪'],
    [/PODIUM HUNTER/g, '頒獎台獵手'],
    [/VICTORY LAP/g, '勝利之圈'],
    [/PURE WATER/g, '純粹海面'],
    [/PB BREAKER/g, '破紀錄高手'],
    [/FOUR HORIZONS/g, '四方海平線'],
    [/STAR MASTER/g, '星級大師'],
    [/CROWN VICTORY/g, '皇冠勝利'],
    [/QUALIFYING/g, '資格賽'],
    [/PACIFIC CROWN/g, '太平洋皇冠'],
    [/\bGOLD\b/g, '金牌'],
    [/\bSILVER\b/g, '銀牌'],
    [/\bBRONZE\b/g, '銅牌'],
    [/\bAUTO\b/g, '自動'],
    [/\bLOW\b/g, '低'],
    [/\bMEDIUM\b/g, '中'],
    [/\bHIGH\b/g, '高'],
    [/\bULTRA\b/g, '極高'],
    [/Brake \/ Reverse/g, '煞車 / 倒車'],
    [/\bGas\b/g, '加速'],
    [/\bSteer\b/g, '轉向'],
    [/\bPause\b/g, '暫停'],
    [/Follow the glowing gates, keep momentum through the waves, use Boost deliberately, and chase stars, PB ghosts and Challenge Medals\./g, '依序穿過發光的拱門，比對手先到終點就能拿星星、解鎖新賽道。'],
    [/Left stick · steer \/ throttle/g, '左搖桿 轉向和加速'],
    [/Left stick down · brake \/ reverse/g, '左搖桿往下 煞車，停下後倒車'],
    [/A · Boost/g, 'A 鍵 短時間加速，用完會慢慢補滿'],
    [/Right stick · camera · Start pauses/g, '右搖桿 轉鏡頭，Start 鍵 暫停'],
    [/◀ ▶ · steer · GAS · accelerate/g, '◀ ▶ 轉向，油門 加速'],
    [/Drag the view · pause button top right/g, '拖曳畫面 轉鏡頭，右上角 暫停'],
    [/BRAKE \/ REV · slow \/ reverse/g, '按住減速，停下後倒車'],
    [/BOOST · short surge assist/g, '按住短時間加速，用完會慢慢補滿'],
    [/W \/ ↑ accelerate · A D \/ ← → steer/g, 'W ↑ 加速，A D ← → 轉向'],
    [/S \/ ↓ · brake \/ reverse/g, 'S ↓ 煞車，停下後倒車'],
    [/SPACE · Boost/g, '空白鍵 短時間加速，用完會慢慢補滿'],
    [/Mouse drag · camera · ESC pauses/g, '滑鼠拖曳 轉鏡頭，滾輪 縮放，Esc 暫停'],
    [/COAST DATA UNAVAILABLE · TRY AGAIN/g, '海岸資料載不到，請再試一次'],
    [/NEW LIVERY UNLOCKED · GARAGE/g, '新塗裝已解鎖 · 塗裝車庫'],
    [/CHALLENGE COMPLETE ·/g, '挑戰完成 ·'],
    [/All replay challenges complete\./g, '挑戰全部完成了。'],
    [/All liveries unlocked/g, '所有塗裝皆已解鎖'],
    [/liveries unlocked/g, '個塗裝已解鎖'],
    [/([0-9]+)★ required/g, '需 $1★'],
    [/ in ([0-9]+)★/g, '，還差 $1★'],
    [/Selected:\s*/g, '目前選擇：'],
    [/Next:\s*/g, '下一個：'],
    [/stars to next/g, '顆星可解鎖下一個'],
    [/stars/g, '顆星'],
    [/medals/g, '面獎牌'],
    [/required/g, '解鎖'],
    [/CHAMPIONSHIP TIER/g, '冠軍等級'],
    [/CHAMPIONSHIP COMPLETE/g, '冠軍賽完成'],
    [/Total Stars/g, '總星數'],
    [/Total Finishes/g, '總完賽數'],
    [/Tracks Finished/g, '完成賽道'],
    [/NEW PB/g, '刷新最佳紀錄'],
    [/\bPB\b/g, '最佳'],
    [/Unlocked:\s*/g, '已解鎖：'],
    [/Next ·/g, '下一場 ·'],
    [/Championship ([0-9]+) \/ ([0-9]+) ·/g, '跑完 $1 / $2 條賽道 ·'],
    [/Championship/g, '冠軍賽'],
    [/CHAMPIONSHIP/g, '冠軍賽'],
    [/Journey Complete/g, '賽程完成'],
    [/PACIFIC CROWN FINAL/g, '太平洋皇冠決賽'],
    [/CHAMPIONSHIP FINAL/g, '冠軍決賽'],
    [/([0-9]+) LAPS?/g, '$1 圈'],
    [/([0-9]+) RACERS/g, '$1 位選手'],
    [/P1 = 3★/g, '第 1 名 = 3★'],
    [/\bP([1-4])\b/g, '第 $1 名'],
    [/LAP ([0-9]+)/g, '第 $1 圈'],
    [/GATE ([0-9]+)/g, '拱門 $1'],
    [/CROWN ([0-9]+)/g, '皇冠門 $1'],
    [/START \/ FINISH/g, '起點 / 終點'],
    [/Race Again/g, '再比一次'],
    [/First Across The Water/g, '率先衝過海面'],
    [/Second Place Finish/g, '第二名完賽'],
    [/Third Place Finish/g, '第三名完賽'],
    [/Race Complete/g, '比賽完成'],
    [/Shadows:/g, '陰影：'],
    [/UI Motion:/g, '動態效果：'],
    [/Backup exported · ([0-9]+) local entries/g, '備份已匯出，共 $1 筆資料'],
    [/Backup export failed in this browser\./g, '此瀏覽器無法匯出備份。'],
    [/Invalid or unsupported backup file\./g, '備份檔案無效或不受支援。'],
    [/Imported ([0-9]+) entries\. Reloading to apply…/g, '已匯入 $1 筆資料，正在重新載入以套用…'],
    [/Import failed: browser storage is unavailable or full\./g, '匯入失敗：瀏覽器儲存空間無法使用或已滿。'],
    [/Backup file is too large\./g, '備份檔案過大。'],
    [/Backup file is not valid JSON\./g, '備份檔案不是有效的 JSON。'],
    [/Could not read backup file\./g, '無法讀取備份檔案。'],
    [/Press Confirm Reset within 5 seconds\. Graphics\/audio preferences will stay\./g, '5 秒內按「確認重設」才會清除進度。'],
    [/Progress reset\. Reloading…/g, '進度已重設，正在重新載入…'],
    [/Could not reset browser progress\./g, '無法重設瀏覽器進度。'],
    [/nitro energy/g, '衝刺能量'],
    [/Boost \/ Nitro/g, '衝刺'],
    [/graphics settings/g, '畫面設定'],
    [/race selection/g, '賽事選擇'],
    [/marine physics controls/g, '海洋物理控制'],
    [/world mode controls/g, '世界模式控制'],
    [/sea condition controls/g, '海況控制'],
    [/mobile controls/g, '行動裝置控制'],
    [/Open Sea/g, '外海'],
    [/\bNormal\b/g, '一般'],
    [/\bCalm\b/g, '平靜'],
    [/\bRough\b/g, '洶湧'],
    [/\bPreset\b/g, '預設'],
    [/\bWATER\b/g, '水面'],
    [/\bCOAST\b/g, '海岸'],
    [/\bBase\b/g, '基礎'],
    [/Voxel EXP/g, '體素實驗'],
    [/BRAKE \/ REV/g, '煞車 / 倒車'],
    [/\bGAS\b/g, '油門'],
    [/\bBOOST\b/g, '衝刺'],
    [/\bNITRO\b/g, '衝刺'],
    [/\bAUDIO\b/g, '音效'],
    [/\bGRAPHICS\b/g, '畫面'],
    [/\bGARAGE\b/g, '塗裝車庫'],
    [/\bCHALLENGES\b/g, '挑戰'],
    [/\bSETTINGS\b/g, '設定'],
    [/\bON\b/g, '開'],
    [/\bOFF\b/g, '關']
  ]);

  const stats = {
    translateCalls: 0,
    fastSkipped: 0,
    replacements: 0
  };
  let observer = null;

  function translateText(value) {
    const source = value == null ? '' : String(value);
    stats.translateCalls += 1;
    if (!source) return source;
    if (Object.prototype.hasOwnProperty.call(EXACT, source)) {
      stats.replacements += 1;
      return EXACT[source];
    }
    // High-frequency HUD values are mostly numeric. Avoid running the full regex table
    // for values such as speed, timer, lap fractions and PB deltas when no Latin text exists.
    if (!/[A-Za-z]/.test(source)) {
      stats.fastSkipped += 1;
      return source;
    }
    let output = source;
    for (const pair of PHRASES) output = output.replace(pair[0], pair[1]);
    if (output !== source) stats.replacements += 1;
    return output;
  }

  function shouldSkip(node) {
    const parent = node && node.parentElement;
    if (!parent) return false;
    return /^(SCRIPT|STYLE|CODE|PRE|TEXTAREA)$/i.test(parent.tagName);
  }

  function translateTextNode(node) {
    if (!node || node.nodeType !== 3 || shouldSkip(node)) return;
    const before = node.nodeValue;
    const after = translateText(before);
    if (after !== before) node.nodeValue = after;
  }

  function translateAttributes(element) {
    if (!element || element.nodeType !== 1) return;
    for (const name of ['aria-label', 'title', 'placeholder']) {
      if (!element.hasAttribute(name)) continue;
      const before = element.getAttribute(name);
      const after = translateText(before);
      if (after !== before) element.setAttribute(name, after);
    }
  }

  function translateTree(rootNode) {
    if (!rootNode) return;
    if (rootNode.nodeType === 3) {
      translateTextNode(rootNode);
      return;
    }
    if (rootNode.nodeType !== 1 && rootNode.nodeType !== 9 && rootNode.nodeType !== 11) return;
    if (rootNode.nodeType === 1) translateAttributes(rootNode);
    const walker = document.createTreeWalker(rootNode, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
    let node = walker.nextNode();
    while (node) {
      if (node.nodeType === 3) translateTextNode(node);
      else translateAttributes(node);
      node = walker.nextNode();
    }
  }

  function install() {
    if (typeof document === 'undefined') return null;
    if (observer) return observer;
    document.documentElement.lang = 'zh-Hant-TW';
    const version = String((root.JETSKI_RELEASE && root.JETSKI_RELEASE.version) || (document.querySelector('#version') && document.querySelector('#version').textContent) || '').trim();
    document.title = `水上摩托競速 ${version}`.trim();
    translateTree(document.body);

    observer = new MutationObserver(records => {
      for (const record of records) {
        if (record.type === 'characterData') translateTextNode(record.target);
        if (record.type === 'attributes') translateAttributes(record.target);
        for (const node of record.addedNodes || []) translateTree(node);
      }
    });
    observer.observe(document.body || document.documentElement, {
      subtree: true,
      childList: true,
      characterData: true,
      attributes: true,
      attributeFilter: ['aria-label', 'title', 'placeholder']
    });
    return observer;
  }

  const api = {
    VERSION,
    EXACT,
    PHRASES,
    stats,
    translateText,
    translateTree,
    install,
    uiOnly: true,
    physicsUntouched: true,
    gameplayRulesUntouched: true,
    highFrequencyNumericFastPath: true
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.JETSKI_ZH_HANT = api;
  if (typeof document !== 'undefined') install();
})(typeof window !== 'undefined' ? window : globalThis);
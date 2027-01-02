# Award Edition — submission and final acceptance preflight

Date: 2026-12-01 (Asia/Taipei). Draft only. Release gate [#108](https://github.com/qookey109-pixel/Jet-Ski/issues/108). Current V0.11.16, physics V0.10.4; provisional V0.12.0.

## Candidate and package evidence
- Integrated merge ef84ee1d2db5b673f2b26c933a69481cd66c5b16: post-merge regression #190 and browser #156 PASS.
- Pages #113 (46615539579): successful deployment workflow; artifact 15468234914 CRC and seven key source blobs checked. 275 files / 2,501,103 bytes (Jekyll output includes development/docs). Live HTTP identity remains unverified.
- PR #110 exact head 1114cbf46d73cb416bb692b5398c902ac8571cca: [Race #191](https://github.com/qookey109-pixel/Jet-Ski/actions/runs/46619928510) PASS. Formal CI package: 126 files, 1,615,966 raw bytes, 441,211 summed gzip-code bytes, all limits PASS. This is 969 raw bytes more than the prior integrated candidate. Browser #157 core Chromium/WebKit desktop/mobile step passed; complete suite not yet accepted at drafting.
- Recheck latest main, full CI and live deployment at release; don't treat this snapshot as a permanent acceptance.

## Water-normal provenance record (not unconditional rights clearance)
- Remote source: https://raw.githubusercontent.com/mrdoob/three.js/r152/examples/textures/waternormals.jpg
- Blob 9dfe03ce483a02fff31c35421094c53a333097bc; 248,813 bytes, same in upstream https://github.com/jbouny/ocean/blob/master/assets/img/waternormals.jpg and Three.js import https://github.com/mrdoob/three.js/commit/b1653ec7628008e4b4be87526b3e670cd7e3b2ea.
- Upstream repository license https://github.com/jbouny/ocean/blob/master/LICENSE (MIT, reproduced below). Original texture-specific authorship/license not independently confirmed. Do not imply repository license alone clears every third-party asset. Retain remote behavior until a scoped decision; if uncertainty remains, validate existing original procedural fallback as default before removing the remote reference. Record final decision in shipped THIRD_PARTY_NOTICES.md; this draft does not replace required shipped notices.
- Kenney CC0 and local Three.js MIT evidence: THIRD_PARTY_ASSETS.md / THIRD_PARTY_NOTICES.md. OSM live credit/link and real coast require verification; #110 addresses source-side gap.

### Upstream MIT text
```
The MIT License (MIT)

Copyright (c) 2013 Jérémy Bouny

Permission is hereby granted, free of charge, to any person obtaining a copy of
this software and associated documentation files (the "Software"), to deal in
the Software without restriction, including without limitation the rights to
use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of
the Software, and to permit persons to whom the Software is furnished to do so,
subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS
FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR
COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER
IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN
CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
```

## Draft bilingual submission copy
**Jet Ski Racing — Award Edition**

Four ocean circuits. Three distinct rivals. One Pacific Crown. Read the waves, find the racing line, manage boost and unlock craft liveries in a compact 3D browser racing game. Designed around a procedural ocean, adaptive graphics and reusable assets, with desktop and landscape touch controls.

四大海上賽道、三位不同風格的對手、一座太平洋皇冠。掌握浪況與競速路線、運用加速時機，解鎖專屬塗裝。透過程序化海洋、自動畫質與可重用資源，打造支援桌面及手機橫向操作的輕量 3D 網頁競速遊戲。

Public playable URL: https://qookey109-pixel.github.io/Jet-Ski/
Do not claim measured low-end FPS, an award, complete offline map access, or formal release until evidence exists.

## Capture plan (proposed, no video recorded)
| Time | Content | Capture gate |
|---|---|---|
| 0–8s | Title, main menu, ocean reveal | Real public build, no acceptance/debug overlays |
| 8–20s | Countdown and Open Sea start | Check foreground clipping and GO overlap |
| 20–38s | Steering, overtaking, boost and wakes | Genuine player control, readable route |
| 38–52s | Waikiki and Qixingtan | Only validated real geography; keep required OSM credit |
| 52–65s | Pacific Crown rough-sea final | Genuine race and wave interaction |
| 65–75s | Podium, Garage, final title/URL | No fake victory or unsupported claims |

Record at native stable frame rate; no fabricated gameplay or AI-generated replacement footage. Use original game audio. Record 1280x720 desktop and native phone landscape screenshots (menu, race, three rivals, coast, Garage, finish). Keep raw evidence outside production dist. Optional Google 3D excluded. Verify festival trailer format, accessibility and actual eligibility before upload.

## Actual-device receipt template
Device/model; OS/browser/version; viewport/DPR; deployed signature/version; graphics preset; event/sea state; test duration; timestamps and gaps of each 30s window; FPS and p95 per window; long frames; GPU counts if available; 15-minute stability/heat/context loss/input/audio; four event results; steering/boost/pause/save/Garage; touch/safe areas; real coast load/cache/failover and visible attribution; subjective art/audio/AI observations; result PASS/REVIEW with actual evidence. No secrets. Do not label separated samples continuous 3-minute measurements. Record human approval separately from helper CANDIDATE_PASS.

## Contest shortlist (recheck current rules before choosing)
Prior issue #108 preflight identified BIG Festival 2027 (free, playable link and video; announced Jan 15 2027), A MAZE. Berlin 2027 (standard paid entry, free-pass request possible), Taipei Game Show IGA 2027 and IGF 2027 (closed at earlier check). These are candidates, not submission authorization. Verify entrant/developer eligibility, release window, AI disclosure, asset rights, deadlines and fee on the official portal. No payment, submission or acceptance of festival terms without user approval.

## Release order
1. Complete #110 full exact-head QA, merge if green, verify current main.
2. Resolve texture provenance/visual decision and actual OSM credit.
3. Verify actual published candidate; collect real Mac Safari and physical phone receipts, manual art/audio review and fix only observed blockers.
4. Promote version only after mandatory gates; rerun exact-head build/QA, check public content, record rollback reference.
5. Capture approved gameplay media and obtain user approval before submission.

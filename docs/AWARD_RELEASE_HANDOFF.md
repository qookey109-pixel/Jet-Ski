# Jet Ski Racing — Award Edition release evidence and handoff

Date: 2026-12-01 (Asia/Taipei). Status: ENGINEERING_COMPLETE / HANDS_ON_REQUIRED. Target release V0.12.0 is provisional; current product V0.11.16, accepted physics V0.10.4.

Repository: https://github.com/qookey109-pixel/Jet-Ski
Public URL: https://qookey109-pixel.github.io/Jet-Ski/
Release gate: https://github.com/qookey109-pixel/Jet-Ski/issues/108

## Immutable evidence

- Combined tested SHA: `4b9a9bc6473a41f80053747f55cfaa6d36251f0c`.
- Merged code SHA: `ef84ee1d2db5b673f2b26c933a69481cd66c5b16`.
- Rollback reference before final PR #107: `35724eb3bc4075dae3758c068eb84acf2f4a0d20`. This is a reference, not an authorized rollback.
- Race regression/build/smoke: [#189 PASS](https://github.com/qookey109-pixel/Jet-Ski/actions/runs/46608990937).
- Browser release (Chromium/WebKit desktop/mobile), Traditional Chinese UI, query-gated acceptance helper and Tropical Arcade: [#155 PASS](https://github.com/qookey109-pixel/Jet-Ski/actions/runs/46608990974).
- Production build: 126 files; 1,614,997 raw bytes (53.83% of 3 MB target); 441,028 summed per-file gzip-code bytes. This is not actual network traffic or runtime memory.
- Browser artifact index: [run #155](https://github.com/qookey109-pixel/Jet-Ski/actions/runs/46608990974#artifacts). Artifacts available at retrieval on Dec 1; expiration Dec 15, 2026. Download and retain before expiry; do not bundle QA assets into game dist.

| Evidence | Artifact ID |
| --- | --- |
| Browser release | 15467218632 |
| Traditional Chinese UI | 15467408277 |
| Hands-on helper QA | 15467527967 |
| Tropical Arcade visual QA | 15468175304 |

Artifact availability does not mean screenshots were manually reviewed. The public URL was not accessible to the web reader in this session; deployed build identity and live playability remain unverified, not declared failed.

## Frozen scope

PRs #96–#107 merged: Garage compatibility, local pinned Three.js MIT, original normal fallback, build limits, GPU budgets, on-demand coast cache/failover, water palette, rival resource pool, adaptive wake, full-course markers, distinct AI pace and speed/UI feedback. Preserve ocean, floating origin, getWaveHeight, nine-point+, accepted surge/yaw, steering, reverse, boost equations, checkpoint/rank rules, save keys, CC0/MIT provenance. No new features or paid services. Do not promote Sway/Disaster experiments or optional Google 3D without separate acceptance.

## Physical verification procedure

1. Confirm actual deployed build matches merged candidate (compare deployed JS signatures such as JETSKI_BOOST_CORE.visualBudget and JETSKI_RACE_AI_CORE.paceFactor with the source, and verify deployed Pages workflow commit where accessible).
2. Open https://qookey109-pixel.github.io/Jet-Ski/?accept=1 on real Safari and a physical phone in landscape. Use the existing helper checklist, shrink the panel during driving, click the 30-second recording control, then Copy Receipt. Keep actual race conditions; no background tabs. A helper CANDIDATE_PASS is not formal acceptance.
3. Repeat recordings during at least a 3-minute race (record all windows and gaps, do not call a single 30-second sample a continuous 3-minute test). Record device model, OS/browser, viewport, preset, race, sea state, FPS, p95, long frames, GPU counts if available; observe at least 15 minutes for stability/heat/input/audio/context loss. Targets: low hardware sustained 30 FPS / p95 <=40 ms; typical 60 FPS / p95 <=22 ms when supported. Use issue #108 for actual results.
4. Play all four events on Safari; verify real coast loads/cache/failover, touch safe areas, AI difficulty, readable course, livery persistence, pause/resume and audio. Manual visual review of actual screenshots/gameplay is still required.
5. Only after mandatory gates: update release labels consistently, rerun exact-head tests and package gate, verify published URL and version. Keep physical receipts separate from synthetic QA.

## Draft release copy (not yet published)

**Jet Ski Racing — Award Edition**

Take on four ocean circuits in a compact 3D browser racing game. Read the waves, find the racing line, race three distinctive rivals and unlock craft liveries on the way to the Pacific Crown. A procedural ocean, adaptive graphics and reusable assets keep the download small.

繁體中文：穿越四大海上賽道，掌握浪況與競速路線，挑戰三位不同風格的對手，解鎖專屬塗裝並奪下太平洋皇冠。以程序化海洋、自動畫質與輕量化資源打造網頁 3D 水上競速體驗。

Submission preparation: retain evidence, review actual desktop/mobile screenshots, record gameplay video, check THIRD_PARTY_ASSETS.md / THIRD_PARTY_NOTICES.md, verify award eligibility, fee and dates before selecting a competition. No submission or payment authorized here. Avoid claiming verified low-end FPS, awards, or fully offline real-world maps.

## Next chat continuation

Continue Jet Ski Racing, repository qookey109-pixel/Jet-Ski. Read latest main and PROJECT_STATUS.md, README.md, docs/AWARD_LIGHTWEIGHT_BUDGET.md, this handoff, and issue #108. A1–A6 merged and exact combined regression #189/browser #155 PASS. Preserve accepted V0.10.4 physics (since T18 this is the default Wave Dart craft; the other crafts are multipliers around it, see `docs/V01116_RIVAL_RACECRAFT.md`), old save keys and lightweight limits. Do not redo completed features. Next verify deployed content and collect physical-device and manual visual/audio receipts; keep proposed V0.12.0 unpromoted until gates are met. Only fix observed blockers, then publish and prepare submission.

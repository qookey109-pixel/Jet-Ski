# Jet Ski Racing / 水上摩托競速 — Project Status

Status date: `2026-12-01` (`Asia/Taipei`)

## Authority

- Repository: `qookey109-pixel/Jet-Ski`
- Public game: `https://qookey109-pixel.github.io/Jet-Ski/`
- Current product / engineering release: **V0.11.16**
- Current player UI locale: **Traditional Chinese (`zh-Hant-TW`)**
- Accepted physics / performance baseline: **V0.10.4**
- Current award-quality gameplay baseline (T16): `665b3fc49a171a147da2691bc3a174120b009b7b`
- Repository `main` is authoritative over older chat summaries or stale documentation.

The product release and accepted physics baseline are intentionally separate. V0.11.x adds game systems and delivery/UI work without silently promoting unverified physics migrations.

## Completed product systems

V0.11 currently includes:

1. Race game loop: start, countdown, ordered gates, laps, finish, restart, Free Ride.
2. Reduced-order AI rivals and live ranking.
3. Boost / Nitro game-feel layer without changing the accepted max-speed/physics baseline.
4. Mouse/touch/gamepad controls and follow/orbit camera polish.
5. Graphics presets, Auto Quality and existing Safari GPU safety budget.
6. Nine-track tour progression (loops and start-to-finish routes) and Pacific Crown ending; see `docs/TOUR_TRACKS.md`.
7. Original music per track and recorded effects, with the procedural layer as fallback (`docs/AUDIO_ASSETS.md`).
8. Art-direction / atmosphere polish.
9. Browser-local PB Ghost replay.
10. Championship-star Garage / livery rewards.
11. Persistent Challenge board.
12. First-run onboarding / status hub.
13. Race intro, podium/results presentation.
14. Mobile-landscape safe-area / compact-HUD UX.
15. Save / Recovery export/import/reset with explicit secret exclusion.
16. Browser Release QA for Chromium/WebKit desktop/mobile.
17. Floating-origin race-local coordinate sync for checkpoints, gate visuals and reduced-order AI.
18. Traditional Chinese player-facing UI (`zh-Hant-TW`).
19. Dedicated Traditional Chinese Browser QA for menu / controls / onboarding / quality / Garage / Challenges / Audio / Save / mobile rotation guidance.
20. 844 × 390 mobile-landscape first-fold menu polish with explicit WebKit visibility QA.
21. Tropical Arcade T1: higher follow camera, red/yellow arcade gates, bounded course buoys and arcade HUD/control skin.
22. Tropical Arcade T2: deterministic visual-only tropical islands, sandbars and palms outside the guarded course corridor.
23. Free cloud visual-asset pipeline: GitHub Actions + Blender headless generates a GLB kit and 1280×720 preview without requiring a local Mac.
24. Tropical Arcade T3: visual-only shoreline rocks, shallow-water turquoise bands, foam edges and distant tropical silhouettes with mobile/desktop budgets.
25. Tropical Arcade T4: observer-only checkpoint, lap/final-lap, finish and Boost visual feedback with bounded desktop/mobile burst pools.
26. T5: widened 23 m visual race corridor, 7.2 m checkpoint gates and full AI rider figures for CORAL / TIDE / MANGO.
27. T6: redesigned Open Sea Circuit as a 734.56 m-per-lap asymmetric Grand Loop with 240 × 234 m footprint and 16 m checkpoint acceptance radius.
28. T7: award-quality player/AI rider character polish with helmets, visors, life vests, articulated arms/hands/hips/legs and matching visual-version QA.
29. T8: award-presentation menu pass that hides engineering/debug chrome outside active play and strengthens desktop/mobile menu hierarchy.
30. T9: compact race-event intro and arcade countdown badge that preserve course visibility on desktop and 844 × 390 mobile.
31. T10: visual-only race venue staging with a striped start/finish water line, two side pylons and six countdown lights linked to the existing countdown.
32. T11: player/AI PWC silhouettes replace the legacy inflatable-ring vehicle presentation without changing movement authority.
33. T12: bounded visual-only V-wake and stern spray dynamics for the player and three AI racers.
34. T13: centralized race-audio identity for engine, water rush, countdown, checkpoint, lap, finish and Boost feedback.
35. T14: four Open Sea course landmarks plus active-checkpoint beacon for route readability.
36. T15: reviewed Kenney CC0 finish gate / flag buoy / course buoy geometry baked into the Open Sea presentation layer with no runtime GLTF dependency.
37. T16: reviewed Kenney CC0 `boat-speed-f.glb` baked into lightweight PWC visual shells for the player and all three AI rivals; AI roster-reset lifecycle bug fixed before merge.
38. T17: five themed tracks (Harbor City, Jungle Canyon, Volcano Isle, Sunset Coast, Polar Glacier) in a separate Themed Tracks menu tab, with procedural visual-only scenery, per-track sky/water/gate/ambience identity, Node regression and Chromium/WebKit end-to-end themed-track QA. Championship rules unchanged. Evidence: see `docs/V01116_THEMED_TRACKS.md`.
39. T18: rivals that race the player for position (pace, line, passing, defending, drafting) and four crafts with different handling; Wave Dart keeps accepted V0.10.4 handling exactly. Details and measured times: `docs/V01116_RIVAL_RACECRAFT.md`.
40. One tour: Championship and themed tracks joined, six new routes, start-to-finish format, route-bound records. This replaces the separate lists of item 38 and the T6 route of item 27. Real-device Safari play not verified.
41. Launch surge: every craft pulls hard off the line, the same at every frame rate, and the rivals launch harder to match. Cruising, steering and braking stay as accepted; the V0.10.4 baseline changes only below 90 km/h with the throttle held. Details: `docs/V01116_LAUNCH_SURGE.md`. Real-device feel not verified.

## V0.11.16 release evidence

PR #63 Traditional Chinese inspection / repair / optimization is merged.

PR #64 mobile-landscape first-fold polish is merged into the deployed gameplay tree `e2893ea0ac3f5c88e03f68e04d87ec6a72191340`.

Validated PR #64 evidence on exact head `c6bd31d2d4dbd1810692eb4bbaca7b6b564d3a6f`:

- V0.11 Race Regression #74 — PASS
- V0.11.16 Browser Release QA #40 — PASS
- Chromium Desktop — PASS
- Chromium Mobile Landscape — PASS
- WebKit Desktop — PASS
- WebKit Mobile Landscape — PASS
- Traditional Chinese player UI QA — PASS
- WebKit 844 × 390 first-fold QA — PASS
- first-fold screenshot manual audit — PASS
- Championship automated completion path: 12 / 12 stars, 4 finishes
- Save backup API-key exclusion
- Browser-QA-only isolation for external Overpass and `waternormals.jpg` availability; production coastline and Ocean asset authority remain unchanged.

Post-merge evidence for gameplay/release tree `e2893ea0ac3f5c88e03f68e04d87ec6a72191340`:

- V0.11 Race Regression #79 — PASS
- GitHub Pages #69 build / deploy / report — PASS
- V0.11.16 Browser Release QA #45 — PASS
- Browser Release QA Chromium/WebKit desktop/mobile step — PASS
- Traditional Chinese player UI + 844 × 390 first-fold QA step — PASS

Playwright WebKit is a Safari-engine compatibility signal only; it is not a substitute for hands-on macOS Safari acceptance.


## Tropical Arcade T1/T2 release evidence

Tropical Arcade visual work is now merged to `main`.

- PR #67 — Tropical Arcade T1 — merged.
- PR #68 — Free Cloud Visual Asset Pipeline — merged.
- PR #70 — Cloud Tropical Asset Quality Pass V2 — merged.
- PR #69 — Tropical Arcade T2 Islands & Palms — merged as `384e6471a95bcd961b06f6fb1d5e61601b3baa8a`.
- T2 exact head `5c31b91667ee75e40c9fcec233125f4f29f74d43`.
- V0.11 Race Regression #108 — PASS.
- V0.11.16 Browser Release QA #74 — PASS.
- WebKit desktop 1280×720 Tropical Arcade screenshot — manually inspected.
- WebKit mobile landscape 844×390 Tropical Arcade screenshot — manually inspected.
- T2 authority boundary remains presentation-only: no collision, physics, gameplay or race-rule writes.
- Google/real-world 3D authority is respected; T2 dressing hides when the real-world visual layer is active.
- Accepted physics/performance baseline remains V0.10.4.

The Cloud Blender V2 artifact also passed Cloud Visual Assets #8 and produces an irregular shoreline / rock / varied-palm stylized island kit. The generated GLB is a visual asset only and is not collision authority.


## Tropical Arcade T3 release evidence

T3 environment / water polish is merged to `main`.

- PR #72 — Tropical Arcade T3 Environment & Water Polish — merged as `4950d8877b0fda5a87aa88dbee525f8c935f6a20`.
- T3 exact head `ea51c60706d7ef313c31a19fa547ad185263b7c8`.
- V0.11 Race Regression #113 — PASS.
- V0.11.16 Browser Release QA #79 — PASS.
- Chromium + WebKit desktop/mobile Championship flow — PASS.
- Traditional Chinese UI QA — PASS.
- Query-gated hands-on acceptance helper QA — PASS.
- Tropical Arcade visual QA — PASS.
- WebKit desktop 1280×720 and mobile 844×390 screenshots — manually inspected.
- Desktop T3 budget: 16 shoreline rocks / 4 foam rings / 4 shallow-water bands / 5 distant silhouettes.
- Mobile T3 budget: 12 shoreline rocks / 3 foam rings / 3 shallow-water bands / 3 distant silhouettes.
- T3 remains presentation-only: no collision, physics, gameplay, race-rule or water-physics writes.
- Accepted physics/performance baseline remains V0.10.4.


## Tropical Arcade T4 release evidence

T4 race-feedback polish is merged to `main`.

- PR #74 — Tropical Arcade T4 Race Feedback Polish — merged as `3ebde1d3ee61dbfa907e111bd5e065a1dade5ff2`.
- T4 exact head `bf5818fe4d698d919d80fd63b2d1654206805ad4`.
- V0.11 Race Regression #117 — PASS.
- V0.11.16 Browser Release QA #83 — PASS.
- Desktop 1280×720 and mobile 844×390 feedback screenshots — manually inspected.
- Checkpoint preview proves banner + world-ring burst visibility without mutating race progress.
- Runtime observes authoritative race/Boost state and adds presentation only; no physics, gameplay, race-rule, Boost-authority, camera or collision writes.
- Accepted physics/performance baseline remains V0.10.4.


## T5 / T6 award-quality race redesign evidence

The first award-quality gameplay pass is merged to `main`.

- PR #76 — T5 Wider Course & AI Riders — merged as `57c6d6c32123091cb3e694937186ebf326249bf0`.
- T5 exact head `23c6b0fd0a05b8452774125e810896da80130b47`.
- T5 Race Regression #119 — PASS; Browser Release QA #85 — PASS.
- T5 post-merge Race Regression #120 — PASS; Browser Release QA #86 — PASS; Pages #81 — PASS.
- T5 visual corridor: 23 m total width; checkpoint gate radius: 7.2 m.
- All three AI rivals now carry complete rider figures; reduced-order AI/player physics authority is unchanged.
- PR #77 — T6 Open Sea Grand Loop — merged as `84c578d062f92d352891d2cd64b07d748292af05`.
- T6 exact head `755f57a2641062ca6666c78d8537d7ed2f3470f0`.
- T6 Race Regression #123 — PASS; Browser Release QA #89 — PASS.
- T6 WebKit visual QA measured 734.559 m per lap, 240 m × 234 m footprint and 16 m checkpoint radius on both desktop and 844×390 mobile.
- T6 desktop/mobile screenshots were manually inspected; HUD, controls, AI riders and T1–T5 presentation remain readable.
- Accepted physics/performance baseline remains V0.10.4.


## T7 / T8 award-presentation evidence

The character and public-menu presentation passes are merged to `main`.

- PR #79 — T7 Racer Character Polish — merged as `e47187c9283d9f7626aea83b803bfbd1f35a6a01`.
- T7 exact head `17212818da0bf8b85b2c234f5d12a7c1ca30daf6`.
- T7 Race Regression #125 — PASS; Browser Release QA #91 — PASS.
- WebKit visual QA confirms one polished player rider and three polished AI riders, each with at least 13 visual child meshes.
- T7 retains the 734.559 m T6 Grand Loop and does not rewrite player physics or reduced-order AI movement.
- PR #80 — T8 Award Presentation Pass — merged as `e3e4622248bd638e06eb651c05aea764855f40de`.
- T8 exact head `8c560c3281142c835f508a11c55ca83bc2732f38`.
- T8 Race Regression #127 — PASS; Browser Release QA #93 — PASS.
- Traditional Chinese desktop and 844×390 mobile screenshots were manually inspected.
- Main menu now hides engineering HUD/help/physics/world/sea/mobile-driving chrome and preserves the compact first-fold primary actions.
- Accepted physics/performance baseline remains V0.10.4.


## T9 start-presentation evidence

The start-sequence polish is merged to `main`.

- PR #82 — T9 Start Grid Presentation Polish — merged as `08e38cd843a0b011dfa1003529658a6ab20414be`.
- T9 exact head `8fc4ac2cfc3e3354bdca57b39e581efbf2a0c107`.
- V0.11 Race Regression #130 — PASS.
- V0.11.16 Browser Release QA #96 — PASS.
- Chromium + WebKit Championship flow — PASS.
- Traditional Chinese UI QA — PASS.
- Query-gated hands-on helper QA — PASS.
- Tropical Arcade visual QA — PASS.
- WebKit desktop 1280 × 720 and mobile 844 × 390 screenshots — manually inspected.
- Desktop intro: 430 × 63.23 px; countdown: 106.72 × 106.72 px.
- Mobile intro: 360 × 46.89 px; countdown: 79.12 × 79.12 px.
- T9 presentation is UI-only and does not write gameplay, countdown authority, physics, AI or race rules.
- Accepted physics/performance baseline remains V0.10.4.


## T10 race-venue staging evidence

The race-venue staging pass is merged to `main`.

- PR #84 — T10 Race Venue Staging — merged as `03fe274d06d2efd49910cc0e05ff62ff9008bc3d`.
- T10 exact head `872b182784cc476baa952421f556f874039ffa64`.
- V0.11 Race Regression #132 — PASS.
- V0.11.16 Browser Release QA #98 — PASS.
- WebKit desktop 1280 × 720 and mobile 844 × 390 screenshots — manually inspected.
- Desktop venue budget: 12 striped water-line tiles / 2 side pylons / 6 countdown lights.
- Mobile venue budget: 10 striped water-line tiles / 2 side pylons / 6 countdown lights.
- Countdown stage is presentation-only and observes the existing countdown; it does not own countdown timing or race state.
- T10 reports no collision, physics, gameplay, checkpoint or race-rule writes.
- Accepted physics/performance baseline remains V0.10.4.

## T11–T16 final production evidence

The late award-quality production passes are merged to `main` through T16.

- PR #86 — T11 Jet Ski Craft Silhouettes — merged as `367bdaa7d4c116eab050886d075aa95b4e45e102`.
- PR #87 — T12 Wake & Spray Dynamics — merged as `4a1c8b1e77880dc75cdc302caf7be83428e5ef24`.
- PR #88 — T13 Race Audio Identity — merged as `ece55df6c6791a8bdba93ab5d457ea33528e79bf`.
- PR #89 — T14 Course Landmarks & Route Readability — merged as `24406480a4941ee5dd449e03658a63310a740336`.
- PR #90 — optional `3d-asset-server` discovery tooling — merged as `8da9e8fefc0f387af606639df2672abccf10deac`.
- PR #91 — first reviewed Kenney Watercraft Kit CC0 intake — merged as `135e542eadb678a4b404d4e3747537c697735442`.
- PR #92 — T15 vendored Open Sea venue geometry — merged as `4525303d708c8e95c40b53609977f39126b5771b`.
- PR #93 — T16 Kenney CC0 PWC craft shells — merged as `665b3fc49a171a147da2691bc3a174120b009b7b`.
- T16 exact-head V0.11 Race Regression #160 — PASS.
- T16 exact-head V0.11.16 Browser Release QA #126 — PASS.
- Chromium + WebKit desktop/mobile release flow — PASS.
- Traditional Chinese player UI and 844 × 390 first-fold QA — PASS.
- T16 keeps Ocean, physics, collision, Boost, race rules, AI movement, camera and save authority unchanged.

## Final submission polish evidence

Cloud-side submission polish is complete.

- PR #94 — Jet Ski identity + start venue framing — merged as `d17e0408166b2ebc8d19d5ace9ab0cb7941d00f9`.
- PR #94 exact head `b4cf3d658f1ae592f97ca93d654bed211f6c7f5b`.
- V0.11 Race Regression #164 — PASS.
- V0.11.16 Browser Release QA #130 — PASS.
- Chromium + WebKit desktop/mobile release flow — PASS.
- Traditional Chinese desktop/mobile UI QA — PASS.
- 844 × 390 first-fold menu QA — PASS.
- Tropical Arcade WebKit desktop/mobile screenshots — manually inspected.
- Public identity is now `Jet Ski Racing` / `水上摩托競速`.
- The vendored Open Sea finish arch is moved farther ahead and reduced in scale so it no longer dominates the chase camera or countdown view.
- Existing save/localStorage keys remain unchanged for backward compatibility.
- Ocean, physics, collision, Boost, race rules, AI movement, camera and progression authority remain unchanged.

## Current active work

Current focus: **Award Edition release acceptance (scope frozen)**. A1–A6 engineering changes are merged and the complete combined candidate passed automated QA. The following outstanding acceptance requires hands-on hardware or real external services and is intentionally separate from CI:

- full macOS Safari Championship playthrough using `?accept=1`;
- actual-phone landscape touch / safe-area feel;
- perceived audio mix / listening quality;
- real Waikīkī / Qixingtan geography loading and route feel;
- optional Google Photorealistic 3D visual/memory/performance review.

No additional gameplay / physics migration is authorized by this status.

## Accepted baseline — do not redo

Do not rewrite or retune these systems without new, scoped evidence:

- V0.9.3 irregular infinite ocean / floating origin
- `getWaveHeight()` authority
- 9-Point+ water footprint
- V0.10.4 Planar Surge baseline
- accepted Yaw baseline / cached immutable config
- Steering authority
- reverse controller
- coastline collision / OSM authority
- Boost equations / thresholds / max-speed cap
- Race checkpoint / lap ordering rules
- Progression scoring
- Garage reward logic
- Challenge logic
- Google Photorealistic 3D visual-only boundary
- disaster-event math
- Safari GPU safety budget

## Acceptance still outstanding

These are **not** automatically accepted by CI:

- full hands-on macOS Safari Championship playthrough;
- actual-phone landscape touch / safe-area feel;
- perceived audio mix / listening quality;
- real Waikīkī OSM / Overpass geography loading and route feel;
- real Qixingtan OSM / Overpass geography loading and route feel;
- Google Photorealistic 3D visual alignment / memory / performance;
- actual Safari FPS, p95 and long-frame behavior;
- V0.10.5 Sway migration acceptance;
- Natural Disaster guided hands-on acceptance.

Synthetic coast Browser QA verifies deterministic product flow only and does not replace real-world coastline acceptance.

## Next actions

1. Perform real macOS Safari full-Championship hands-on acceptance using `?accept=1`.
2. Perform actual-phone mobile landscape touch / safe-area acceptance using `?accept=1`.
3. Perform real Waikīkī / Qixingtan coastline acceptance and audio listening review.
4. Optionally validate Google Photorealistic 3D visual alignment / memory / performance on supported hardware.
5. Keep V0.10.5 Sway and Natural Disaster EXP acceptance separate from the accepted V0.10.4 baseline.

The earlier submission-polish scope is complete; the user subsequently authorized Award Edition improvements. Do not reopen accepted physics or gameplay baselines without scoped evidence.

## Award Edition A1 — 2026-12-01

- PR #96 (T16 Garage palette synchronization) merged after Race Regression #166 and Browser Release QA #132 passed.
- PR #97 (local byte-identical Three.js 0.152.2 and MIT notice) merged after Race Regression #167 and Browser Release QA #133 passed. Combined merge head: `277f684aeae85596ae5d075d9790c2110c010b46`.
- PR #98 procedural water-normal fallback merged after Race #170 and Browser #136 PASS. Original remote texture still takes precedence on successful load.
- The previous real-device-only work scope is superseded by the user-authorized Award Edition A1 reliability work. Physical Safari/phone and real-service acceptance still remain outstanding; CI cannot substitute for them. No promotion of the V0.10.4 physics baseline or V0.11.16 product label yet.

## Award Edition integrated checkpoint — 2026-12-01

- PR #99 lightweight build budget: Race #171 / Browser #137 PASS; merged `03581abdf3727da181329cf5b68506f7cc3e2132`. Standalone build receipt: 1,599,057 raw bytes / 435,702 core gzip estimate, before subsequent merges.
- PR #100 GPU quality caps: Race #172 / Browser #138 PASS; merged `9edcdd962364eb4e6ca4ec89d86f24a682aee8af`.
- PR #101 on-demand OSM cache/failover: Race #173 / Browser #139 PASS; merged `9a33837ea6be005bc33c6fe79c914c00c66274f9`.
- PR #102 original water color identities: Race #176 / Browser #142 PASS; merged `645ea0bccd436e8b69ab0502f7d85a606ed384d0`.
- PR #103 fixed AI visual pool and rider accents: Race #178 / Browser #144 PASS; merged `f68afe53304c8b0596ee1c90996f47e369d09722`.
- A1–A6 implementation scope merged; combined automated acceptance PASS. Physical hardware and manual visual acceptance remain outstanding.
- PR #104 adaptive wake budget: Race #182 / Browser #148 PASS; merged `c5ebccf5bf4022a58873a4e03c32d2d37dca05b3`.
- Current product label V0.11.16; physics V0.10.4 remains frozen. Follow `docs/AWARD_LIGHTWEIGHT_BUDGET.md`. Next: verify actual deployment and physical-device acceptance; no new unrelated features.

## Award Edition combined acceptance — 2026-12-01

- PR #105 whole-course marker coverage and event gate palettes: Race #183 / Browser #149 PASS, merged `aaabe680a4426f7acc000c07feb8176219522e0e`.
- PR #106 deterministic rival pace profiles: Race #184 / Browser #150 PASS, merged `35724eb3bc4075dae3758c068eb84acf2f4a0d20`. AI tuning remains subject to hands-on difficulty review; player physics and ranking rules unchanged.
- PR #107 combined speed feedback / reduced-motion / shared event UI accents: candidate `4b9a9bc6473a41f80053747f55cfaa6d36251f0c`, [Race #189](https://github.com/qookey109-pixel/Jet-Ski/actions/runs/46608990937) / [Browser #155](https://github.com/qookey109-pixel/Jet-Ski/actions/runs/46608990974) PASS. Merged `ef84ee1d2db5b673f2b26c933a69481cd66c5b16`.
- Candidate dist: 126 files, 1,614,997 raw bytes, 441,028 summed gzip-code bytes; 3 MB advisory target, 5 MB / 1 MB hard limits all met.
- State: ENGINEERING_COMPLETE / HANDS_ON_REQUIRED. V0.11.16 product label stays unchanged; V0.12.0 is a proposed release label, not published. Do not change physics baseline V0.10.4, save keys or experimental feature promotion.
- Public deployment could not be independently verified through the available web reader. This is an evidence gap, not proof of an outage. Follow [release gate #108](https://github.com/qookey109-pixel/Jet-Ski/issues/108) and [release evidence handoff](docs/AWARD_RELEASE_HANDOFF.md).

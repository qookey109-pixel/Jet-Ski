# Changelog

## V0.11.16
- The riders are solid: the player and the rivals can no longer pass through each other. A knock pushes both apart and trades speed.
- Scenery is solid: mountains, the volcano, cliffs, rocks, ice, islands, quays, buildings, boats, trees and the feet of the gate arches can no longer be ridden through, in races or Free Ride. Buoys, flags and course markers are ridden through without slowing. Routes, rivals and race rules are unchanged. See `docs/SCENERY.md`.
- Harbor City's hillside houses stand on the shore instead of poking out of the slope, and boat hull stripes are straight instead of saw-edged.
- Gates are now arches that stand in the water and have to be ridden through. Passing beside one no longer counts (it used to count within 16 m); a missed arch stays open, with a notice and a button that puts the rider back in front of it. Rivals follow the same rule. Best times and ghosts start afresh on every track; stars and unlocks stay. See `docs/V01116_GATE_ARCHES.md`.
- Detailed scenery on all nine tracks (`src/rendering/scenery-models.js`): gullied mountains, snow peaks, layered cliffs and rock arches, towers with windows and quays, a crane and container pier, hotels, palms, boats, icebergs, a grandstand with a crowd, and a volcano with moving lava on every side, a glowing crater and smoke. Boats, ice and buoys ride the waves; land stands at sea level. The land behind Waikīkī and Qixingtan has a beach, grass and trees and no longer folds over itself (it drew a dark band across the sky). Everything is generated in code; no asset was added, and physics, AI, routes and race rules are unchanged. See `docs/SCENERY.md`.
- Music and sound: every track, the menu, the countdown and the finish have original music played by recorded instruments (13 pieces), and engine, Boost, landings, spray, gates, laps, places, rivals and the finish have recorded effects. 436 KB, downloaded after the menu is up; the old synthesised sound stays as the fallback. The start cue no longer depends on the word on screen, which the interface translates, and a call or app switch no longer leaves the game silent. Sources are CC0 or public domain, see `docs/AUDIO_ASSETS.md`.
- Wave size and weather are the player's choice again: 海浪與天氣 in the menu, the pause screen and Free Ride offers five wave sizes (track default, 平靜, 一般, 洶湧, 狂浪) and six kinds of weather (clear, rain, downpour, thunder, snow, blizzard) with rain, wind and thunder sound. Weather is picture and sound only. Best times and ghosts only count in a track's own waves; stars and unlocks always count. Lightning is one soft flash at least 7 s apart and can be switched off. See `docs/WAVES_AND_WEATHER.md`.
- Restarting a race in the middle of a turn no longer leaves the craft turning through the countdown (it could face up to 73 degrees off the first gate).
- Launch surge: all four craft now pull hard off the line (Wave Dart 0 to 60 km/h in 2.2 s instead of 12.7 s, 83 km/h after 6 s instead of 30) and launch the same at every frame rate; top speed, steering, braking and Boost are unchanged. Rivals launch harder and chase, and none starts in the player's lane any more. Saved best times and ghosts stay. See `docs/V01116_LAUNCH_SURGE.md`.
- UI pass: every menu, dialog, results and roster button is reachable at 844 x 390; 更多 opens as a sheet above the buttons; the race HUD has larger labelled numbers, a course map and an arrow to an off-screen gate; the roster screen shows the chosen craft; touch players get a pause button (from #116) and leaving the page pauses the race; the map credit no longer covers the throttle; each gate shows one message; a browser without WebGL shows a message instead of a blank page. Physics, race rules and saves are unchanged.
- Visual pass: the sky dome was larger than the camera far plane and never drew, so every track showed one flat colour; it now renders with each track's own sky plus soft clouds. The sea and sky shaders now convert to the display colour space (they came out dark and grey), with new palettes, clearer foam and a fuller wake. Added original procedural craft and riders (`src/rendering/hero-models.js`): four distinct hulls, seated riders with legs, visors and race numbers, and matching rivals, all sitting in the water instead of hovering 0.6-0.8 m above it. The start arch now clears the chase camera and the start line follows the swell every frame. No external assets, physics, AI or race rules changed.
- Interface tidy-up, Traditional Chinese first: the menu and pause rows show every choice directly (the nine-item 更多 list is gone), 設定 holds picture, sound and saved data in one dialog, 挑戰 / 塗裝 / 最佳紀錄幽靈 open from their own status boxes, and one 怎麼玩 screen replaces the two help texts. Results show placement, stars and standings side by side on every screen. Boost is now 衝刺, with its energy inside the button on touch screens; computers without a touch screen no longer show driving buttons. Boxes with nothing in them (no best lap, no ghost) stay hidden. Wording is rewritten in natural Traditional Chinese.
- The ★ total in the menu no longer stops at 12.
- Free Ride is clean: the read-outs and 24 development buttons are gone from the screen (kept behind `?dev=1`). It now shows speed, Boost, the driving buttons and one 選項 button, whose panel holds the place, wave size, weather, two one-off giant waves and the way back to the menu. Its wave size is stored apart from the race setting.
- Joined the Championship and Themed Tracks into one nine-track tour that mixes laps with start-to-finish routes (Sunset Coast, Waikīkī, Jungle Canyon, Qixingtan). Six routes are new and longer, the older tracks are wider and have their own scenery, and new tracks need one catalogue entry. Old saves keep stars, unlocks and liveries; best times and ghosts stay on the three unchanged tracks and start afresh on the new routes. See `docs/TOUR_TRACKS.md`.
- Qixingtan now opens at once on its real shoreline: the coast ships with the game (official village boundaries, 1.4 KB compressed) instead of being requested from public map servers at race start, which took up to 12 seconds and often failed. The route now runs from the beach to the lighthouse cape, Qilaibi, so best times and ghosts on this track start afresh.
- Scenery of the last track no longer shows while the next one loads.
- Fixed thin strips of open water near sharp coastline corners that counted as land.
- Added T18 rival racecraft: CORAL / TIDE / MANGO now race at the player's pace, take the inside line, avoid and pass other craft, defend, draft and burst, and ease off or push depending on how the player is doing. They never exceed the standard craft's top speed and never move the player. See `docs/V01116_RIVAL_RACECRAFT.md`.
- Added T18 craft handling: Reef Cruiser (acceleration, grip), Storm Fin (top speed) and Lagoon Hopper (turning) now drive differently, with 1-5 bars on the select screen. Wave Dart, the default, keeps the accepted V0.10.4 handling number for number.
- Added T17 themed tracks: Harbor City Sprint, Jungle Canyon Run, Volcano Isle Loop, Sunset Coast Cruise and Glacier Drift in a new Themed Tracks menu tab. Each is a 922–1006 m open-sea lap with its own procedural visual-only landmarks, sky/water profile, gate palette, intro accent and ambience. Themed results keep PB/stars/Ghost but never change the four-event Championship unlock chain, stars or ending. No external assets were added.
- Added Rider & Craft Select: Main Menu Start Race now opens a rider and craft choice before the race (spec flow: home → rider/craft → race). 5 original player riders (KAI, NALU, RIKO, ATLAS, SOL; CORAL/TIDE/MANGO stay AI rivals) recolor the existing T7 rider and add a small helmet crest or scarf; 4 craft styles (Wave Dart, Reef Cruiser, Storm Fin, Lagoon Hopper) rescale the T11/T16 player craft visual within 0.90–1.12 and add procedural floats, tail fin/spoiler or headlights tinted by the Garage livery accent. Looks only when it shipped (T18 above adds craft handling): `ski` transform, AI, checkpoints, scoring and save schema are unchanged; selection persists in `swimRing.roster.v01116` (Save Data preference). Restart / Race Again / Next Race keep the direct start. Browser Release QA and Traditional Chinese QA cover the new screen.
- Added T10 visual-only race venue staging: striped start/finish water line, two side pylons and six countdown lights tied to the existing start countdown, with desktop/mobile budgets and no gameplay authority changes.
- Added T9 start-presentation polish: compact race-event intro, shorter dwell and a bounded arcade countdown badge; WebKit 1280×720 / 844×390 visual QA guards course visibility without changing gameplay authority.
- Added T8 award-presentation menu pass: engineering/debug HUD, physics/world/sea controls and mobile driving controls are hidden behind the public menu/pause/results presentation; desktop/mobile Browser QA guards the clean presentation.
- Added T7 racer character polish: player and CORAL/TIDE/MANGO now use complete stylized rider silhouettes with helmets, visors, life vests, arms/hands, hips and legs; player physics and reduced-order AI movement remain unchanged.
- Added T6 Open Sea Grand Loop: the opening event is now a 734.56 m asymmetric course per lap with a 240 × 234 m footprint and a 16 m checkpoint radius; checkpoint ordering and physics remain unchanged.
- Added T5 wider race presentation: 23 m visual corridor, 7.2 m checkpoint rings and complete rider figures on CORAL / TIDE / MANGO without changing reduced-order AI or player physics.
- Added Tropical Arcade T4 observer-only race feedback: checkpoint world-ring/banner, lap/final-lap banners, finish burst and subtle Boost screen pulse with bounded desktop/mobile burst pools.
- Tropical Arcade T4 exact-head Race Regression #117 and Browser Release QA #83 passed; desktop 1280×720 and mobile 844×390 feedback screenshots were manually inspected.
- Added Tropical Arcade T3 visual-only environment/water polish: shoreline rocks, shallow-water turquoise bands, foam edges and distant tropical island silhouettes with separate mobile/desktop budgets.
- Tropical Arcade T3 exact-head Race Regression #113 and Browser Release QA #79 passed; WebKit 1280×720 and 844×390 screenshots were manually inspected.
- Added Tropical Arcade T1 visual pass: elevated follow camera, red/yellow checkpoint rings, bounded race-course buoys and arcade HUD/control/Boost presentation.
- Added Tropical Arcade T2 visual-only tropical islands, sandbars and palms with deterministic course-relative placement, guarded course clearance, floating-origin rebuild and mobile/desktop budgets.
- Added cloud-only Blender asset generation on GitHub Actions with GLB + 1280×720 preview artifacts; V2 adds irregular shorelines, dry/wet sand, rocks and varied palms.
- Tropical Arcade T2 exact-head Race Regression #108 and Browser Release QA #74 passed; desktop 1280×720 and mobile 844×390 WebKit screenshots were manually inspected.
- Added Chromium/WebKit desktop/mobile Browser Release QA for the full playable Championship path.
- Added floating-origin race-local synchronization so checkpoints, gate visuals and reduced-order AI remain aligned after V0.9.3 world recentering.
- Added Traditional Chinese player-facing UI (`zh-Hant-TW`) with dedicated Traditional Chinese browser QA.
- Added WebKit 844 × 390 mobile-landscape first-fold QA; Start Race / Free Ride / More must be visible at initial scroll position.
- Added short-landscape menu compaction for title, selected-event copy and race cards without changing Progression or race rules.
- Isolated external Overpass availability and the remote `waternormals.jpg` dependency only inside deterministic Browser Release QA; production coastline/Ocean sources remain unchanged.
- Preserved the accepted **V0.10.4** physics/performance baseline and existing Safari GPU safety budget.
- Production build now combines and minifies the start scripts, loads scenery and translation in one parallel file, and loads the `?accept=1` helper only on request. Source files, script order and `file://` launch are unchanged. See `docs/LOAD_PERFORMANCE.md`.

## V0.11.15
- Added Save / Recovery export, import and reset flows for explicit browser-local game-data allowlists.
- Excluded the Google Maps Platform API key from exported backups.
- Added two-step progress reset while preserving Graphics/Audio preferences and the Google API key.
- Added production release-smoke / generated asset-graph checks.

## V0.11.0–V0.11.14
- Added the complete race game loop: start, countdown, ordered gates, laps, finish, results, restart and Free Ride.
- Added reduced-order AI rivals (CORAL / TIDE / MANGO) and live ranking.
- Added bounded Boost / Nitro energy, recharge, jet VFX/audio and camera feedback without changing the accepted max-speed/physics baseline.
- Added mouse/touch/gamepad controls and follow/orbit camera polish.
- Added Graphics presets and Auto Quality while retaining the established Safari GPU budget.
- Added four-event Championship progression, stars, PBs, unlock chain and Pacific Crown final/ending.
- Added procedural ocean/wind/music audio and world-specific art-direction/atmosphere polish.
- Added browser-local PB Ghost replay, Garage liveries, Challenges, onboarding and race presentation.
- Added mobile safe-area support, compact race HUD and secondary-action `More` grouping.

## V0.10.0–V0.10.5.2.2
- Added observer-first Unified 6DOF state/acceleration/load contracts without taking pose/physics authority from the existing runtime.
- Added canonical Calibration sources for Yaw and Surge, with identity-cached immutable config to avoid per-frame resolver/allocation regressions.
- Established **V0.10.4** as the accepted physics/performance baseline after Safari hands-on acceptance.
- Added V0.10.5 canonical Sway migration as an engineering candidate; it remains outside accepted authority pending fresh Safari acceptance.
- Added Google Photorealistic 3D visual preview scaffolding for Taiwan/Hawaii coast modes while preserving OSM coastline/collision authority.
- Added Natural Disaster EXP (Rogue Wave / Tsunami / Rain / Lightning), observer diagnostics and 8-second acceptance-capture receipts without replacing normal ocean/physics authority.

## V0.9.3–V0.9.9.3.2
- Added irregular infinite ocean / floating-origin recentering and expanded real-world world modes.
- Added Sun Moon Lake, Qixingtan→offshore and Waikīkī→Pacific world flows, reverse control and OSM cache/world-mode support.
- Added Voxel research mode, then retained 9-Point / 9-Point+ as the preferred mainline hydrodynamic authority while Voxel remained EXP.
- Added 9-Point+ explicit heave gravity/inertia and pitch/roll/yaw inertia support.
- Added Plus-only water-relative lateral force, planar Surge/Sway/Yaw state, bounded steering force and stern-lever-arm yaw moment authority.
- Added frame telemetry and Safari reflection/pixel-ratio/shadow budgets that later became the retained performance baseline.

## V0.9.2
- Added `src/v092-xorxor-atmosphere.js` as a composition overlay on top of V0.9.1 reflective water.
- Replaced the old V0.7.1 visible sky/haze with one GPU atmosphere dome so the reflection target sees a single coherent sky.
- Added a warmer lower sun disk/glow and a thin low-contrast horizon veil.
- Tuned water palette toward softer cyan/grey tones across Calm / Normal / Rough.
- Made `distortionScale` and water-normal scale sea-state dependent so Calm does not look overly noisy.
- Lowered and pulled back the follow camera slightly to emphasize large rolling wave volume.
- Reduced the V0.5 long wake particle size/opacity while preserving spray and landing splash.
- Preserved V0.9.1 mirror reflection performance budgets and all V0.7/V0.6 gameplay physics.

## V0.9.1
- Replaced the V0.9 stripe-heavy active renderer with a reflective Water-style surface based on the MIT-licensed `2050` / Three.js Water lineage credited by VirtOcean.
- Added mirror-camera render target reflection and multi-layer water-normal texture distortion.
- Tuned the base water style around `waterColor 0x5b899b` and `distortionScale 15`.
- Added broad rolling waves, a softer GPU V wake, 512² desktop / 256² mobile reflection targets and mobile reflection throttling.
- Added `docs/VIRTOCEAN_ATTRIBUTION.md`.
- Preserved `src/main.js`, `src/ocean.js`, `src/hydrodynamics.js` and RealSeaState adapters unchanged.

## V0.9
- Rebuilt the visible ocean as a clean-room VirtOcean-inspired GPU rendering layer in `src/v09-virtocean-ocean.js`.
- Added six GPU Gerstner / spectral-style wave bands driven by `Hs`, `Tp` and dominant wave direction.
- Added horizontal Gerstner displacement for thicker, sharper rolling crests without CPU mesh rewriting.
- Added near-field high-tessellation GPU ocean patch plus the existing far ocean mesh for scale and silhouette quality.
- Added Fresnel-like sky reflection, broken sun glitter, crest lighting, capillary normal detail and Hs-driven whitecaps.
- Replaced the expensive CPU per-vertex wake-event scan with a GPU V-shaped craft wake mask.
- Disabled the V0.8/V0.8.1 CPU FFT visual patch at V0.9 runtime while preserving the research code in the repository.
- Stopped per-frame legacy far-ocean vertex mutation and per-frame `computeVertexNormals()` work in the active V0.9 visual path.
- Capped renderer pixel ratio at 1.5 desktop / 1.25 mobile to reduce Retina fill-rate pressure.

## V0.8.1
- Added horizontal choppy crest displacement derived from FFT surface slopes for sharper near-field wave silhouettes.
- Added mild crest/trough asymmetry that scales with sea roughness without changing gameplay collision water.
- Reworked breaking foam into dominant-wave-aligned streaks using crest, slope and negative-curvature masks.
- Added `src/ocean-disturbance.js` with a fixed event pool for rendering-only swim-ring pressure depressions, spreading rings and V-shaped wake arms.
- Added rendering-only re-entry rings after airborne landings, complementing the existing V0.5 splash particles.
- Hard-capped local disturbance height so wake visuals cannot destabilize the near-field patch.
- Reduced mobile FFT visual update rate to 10 Hz while retaining the 32² grid.
- Added `tests/ocean-disturbance.test.js` for wake/re-entry finite output, lifetime and amplitude bounds.
- Preserved `src/main.js`, `src/hydrodynamics.js`, RealSeaState adapters and V0.7/V0.6 gameplay water authority.

## V0.8
- Added `src/fft-ocean.js` with a browser-safe 2D inverse FFT ocean-detail model.
- Added a JONSWAP + Phillips directional hybrid spectrum driven by Hs, Tp and wave direction.
- Added deterministic Gaussian spectral initialization and deep-water dispersion for FFT components.
- Added per-update Hs RMS normalization so visual spectral displacement cannot drift to unrealistic amplitudes.
- Added `src/v08-ocean-visuals.js` with a dense near-field spectral patch around the player.
- Added adaptive 64² desktop / 32² mobile FFT grids and reduced mobile update rate.
- Added FFT slope / curvature / crest based breaking-foam masks and sun-glitter detail.
- Added edge fading so the FFT detail layer blends into the V0.7.1 far-field ocean shader.
- Added `tests/fft-ocean.test.js` for FFT finite output, periodicity and Hs normalization.
- Preserved `src/main.js`, `src/hydrodynamics.js`, RealSeaState adapters and V0.7/V0.6 gameplay ocean authority.

## V0.7.1
- Added `src/ocean-visuals.js` as a rendering-only ocean upgrade over the V0.7 physics baseline.
- Replaced the visible legacy MeshPhong ocean with a custom shader while preserving the original `waterMat` for sea-state transitions and FX compatibility.
- Added Fresnel sky reflection, sun glints, micro-ripple normal detail, Hs-driven roughness and procedural crest foam.
- Added a gradient sky dome, sun glow and horizon haze for clearer sea/sky separation.
- Enabled sRGB output and ACES filmic tone mapping when supported by the current Three.js renderer.
- Preserved `src/main.js`, `src/hydrodynamics.js`, RealSeaState normalization and V0.7 ocean physics unchanged.

## V0.7
- Added `src/real-sea-data.js` with one normalized RealSeaState contract for CWA, NOAA NDBC and Copernicus Marine.
- Added CWA observation fetch adapter using a locally supplied Authorization token; no credentials are stored in the repository.
- Added NOAA NDBC realtime standard-met parser using WVHT / DPD / MWD and explicit from-direction conversion.
- Added Copernicus point mapping for VHM0 / VTPK / VMDR / VSDX / VSDY plus optional current u/v components.
- Added `src/v07-runtime.js` to blend real sea states into the existing V0.6 sea profile without rewriting V0.6 hydrodynamics.
- Added data-source / stale-state HUD feedback and preset fallback via keys 1 / 2 / 3.
- Updated `src/ocean.js` so external Stokes drift vector components override the spectrum-derived approximation when available.
- Added Node tests for direction conversion, CWA / NOAA / Copernicus normalization, profile application and explicit Stokes-vector ingestion.
- Preserved the validated V0.5 `src/main.js`, V0.6 hydrodynamics and Safari classic-script startup path.

## V0.6
- Replaced the primary wave surface with a deterministic directional JONSWAP-like spectrum driven by Hs, Tp, mean direction and directional spread.
- Added deep-water dispersion, orbital surface velocity, Stokes drift and background current.
- Added 9-point reduced-order hydrodynamics for heave, pitch and roll.
- Added planing lift, nonlinear lateral damping and slamming-dependent landing loss.
- Changed airborne gravity baseline to 9.81 m/s².
- Added `src/ocean.js`, `src/hydrodynamics.js`, `src/physics-surrogate.js` and `src/v06-runtime.js`.
- Added a PhysicsNeMo-compatible surrogate adapter contract without storing credentials.
- Preserved the validated V0.5 `src/main.js`, wake / spray / landing FX and Safari classic-script direct launch.
- Added Hs / Tp live HUD readout and physics calibration documentation.

## V0.5
- Added pooled white-water wake trails behind the swim ring.
- Added continuous rear spray that scales with speed, steering and sea roughness.
- Added landing splash bursts with a larger hard-landing effect.
- Added a short landing foam ring for clearer impact feedback.
- Added centralized VFX tuning under `effects` in `src/config.js`.
- Added V0.5 FX as `src/fx.js` so the validated V0.4.1 gameplay loop remains untouched.
- Preserved V0.4.1 classic-script Safari `file://` startup behavior.

## V0.4.1
- Fixed blank 3D scene when opening `index.html` directly with `file://` in Safari.
- Replaced ES-module startup with classic browser scripts.
- Preserved V0.4 swim-ring craft, sea states, handling and airborne/landing physics.
- Replaced rider CapsuleGeometry with basic primitives for broader Three.js compatibility.
- Corrected HUD version fallback to V0.4.1.

## V0.4
- 將玩家載具由傳統水上摩托改為程序化 3D 充氣游泳圈。
- 新增中央座椅、抓把、後置噴射單元，維持「游泳圈」辨識度與可駕駛性。
- 新增 wave launch：高速迎上陡浪可離水。
- 新增 airborne 狀態、垂直速度與重力。
- 落水以即時波面高度判定，不使用固定海平面。
- 新增普通 / 重落水速度損失。
- 空中轉向權限降低，避免空中像在水面一樣操控。
- HUD 新增 WATER / AIR 狀態。

## V0.3
- Calm / Normal / Rough 三種海況。
- 多層波浪與海況對水阻、方向、側滑的影響。

## V0.2
- Water Handling 2.0。
- 加速曲線、水阻、側滑、抓水、Pitch / Roll。

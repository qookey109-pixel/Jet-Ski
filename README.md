# Jet Ski Racing — V0.11.16

Mobile-landscape-first 3D Web water racing game built with Three.js. The player drives a stylized PWC / watercraft across an irregular ocean, real-world coast modes and a four-event Pacific championship.

- Repository: `qookey109-pixel/Jet-Ski`
- GitHub Pages: `https://qookey109-pixel.github.io/Jet-Ski/`
- Current game engineering release: **V0.11.16**
- Current player UI locale: **Traditional Chinese (`zh-Hant-TW`)**
- Accepted physics/performance baseline: **V0.10.4**

> Important: the gameplay/product release and the accepted physics baseline are intentionally separate. V0.11.x adds Race, AI, Boost, progression, UI, audio, art direction, save/recovery and delivery systems without silently promoting unverified physics changes.

## Current Game

V0.11.16 provides a complete playable championship loop:

```text
Start / How to Play
→ Race Select
→ Rider & Craft Select
→ Countdown
→ Checkpoints
→ Laps
→ AI Rivals
→ Finish / Podium
→ Stars / Personal Best
→ Unlock Next Event
→ Pacific Crown Final
→ Journey Complete
→ Ghost / Garage / Challenges / Replay
```

### Championship events

1. Open Sea Circuit
2. Waikīkī Offshore Sprint
3. Qixingtan Bluewater Run
4. Pacific Crown Final — Rough Sea / 3 laps

Waikīkī and Qixingtan race routes are materialized relative to the existing OSM-safe offshore spawn instead of using guessed fixed coordinates.

### Themed tracks (V0.11.16 T17)

A second menu tab, **主題賽道 / Themed Tracks**, holds five original themed tracks. They are open from the start, keep their own PB / stars / PB Ghost, and do not change the Championship unlock chain, 12-star tiers or ending.

| Track | Theme | Laps | Lap length | Landmarks |
| --- | --- | --- | --- | --- |
| Harbor City Sprint 海港城市衝刺賽 | Harbor city | 2 | 922 m | breakwaters, container piers, cranes, lighthouses, skyline |
| Jungle Canyon Run 叢林峽谷賽 | Jungle canyon | 2 | 945 m | canyon walls, jungle trees, waterfalls, green peaks |
| Volcano Isle Loop 火山島環島賽 | Volcano island | 2 | 965 m | central volcano with lava and smoke, lava rocks, ash isles |
| Sunset Coast Cruise 夕陽海岸巡航賽 | Sunset coast | 2 | 1006 m | sandstone cliffs, sea arches, palms, beach houses, headlands |
| Glacier Drift 極地冰川漂移賽 | Polar glacier | 2 | 968 m | icebergs, ice floes, ice shelves, snow peaks |

Each track has its own sky/water/fog profile, gate and buoy colors, race-intro accent and ambience mix. All scenery is visual-only and built from Three.js primitives (no downloaded assets); see `docs/V01116_THEMED_TRACKS.md`.

## Major V0.11 Systems

- **V0.11.0 Race Game Loop** — Start, countdown, ordered gates, laps, finish, results, restart and Free Ride.
- **V0.11.1 AI Opponents** — CORAL / TIDE / MANGO reduced-order rivals and live player ranking. Since T18 they race the player for position; see `docs/V01116_RIVAL_RACECRAFT.md`.
- **V0.11.2 Boost / Nitro** — bounded surge assist, energy/recharge, procedural jet VFX/audio and camera feedback.
- **V0.11.3 Controls / Camera** — mouse/touch orbit, gamepad movement/camera and dynamic follow camera.
- **V0.11.4 Graphics / Auto Quality** — Auto/Low/Medium/High/Ultra, resolution scale, shadows and UI motion.
- **V0.11.5 Progression / Multi-Race** — Coast Tour, stars, PBs, unlock chain and persistent local profile.
- **V0.11.6 Championship Final** — Pacific Crown Final and Journey Complete ending.
- **V0.11.7 Audio / Atmosphere** — procedural ocean/wind ambience and original tonal music layer.
- **V0.11.8 Art Direction** — world-specific light/fog/exposure identities and lightweight instanced dressing.
- **V0.11.9 PB Ghost** — browser-local course-relative Personal Best recording/replay and PB delta.
- **V0.11.10 Garage** — championship-star cosmetic livery rewards.
- **V0.11.16 Rider & Craft Select** — Start Race opens a rider/craft choice first: 5 original riders (looks only) and 4 crafts that trade top speed, acceleration and turning. Wave Dart keeps the accepted handling exactly.
- **V0.11.11 Challenges** — eight persistent replay objectives/medals.
- **V0.11.12 Onboarding** — first-run How to Play and player-status hub.
- **V0.11.13 Race Presentation** — event intro, Victory/Podium presentation and P1–P4 recap.
- **V0.11.14 Mobile UX** — safe-area support, compact race HUD and secondary-action `More` grouping.
- **V0.11.15 Save / Recovery** — profile export/import, safe reset and production release-smoke gate.
- **V0.11.16 Release QA / Delivery** — Chromium/WebKit desktop/mobile Browser Release QA, production asset/build checks and floating-origin race-local sync for checkpoints, gate visuals and reduced-order AI.
- **V0.11.16 Traditional Chinese UI** — normal player-facing pages use `zh-Hant-TW`, with dedicated Traditional Chinese browser QA.
- **V0.11.16 Mobile First-Fold Polish** — WebKit 844 × 390 menu QA requires Start Race / Free Ride / More to remain visible without initial scrolling.
- **V0.11.16 Tropical Arcade T1–T4** — elevated chase framing, arcade gates/buoys, tropical islands/palms, shoreline rocks, shallow-water color bands, foam edges, distant island silhouettes and observer-only checkpoint/lap/finish/Boost feedback; all presentation-only.
- **V0.11.16 T5 Wider Race Presentation** — 23 m visual corridor, 7.2 m checkpoint gates and full rider figures on all three AI rivals.
- **V0.11.16 T6 Open Sea Grand Loop** — first event redesigned into a 734.56 m asymmetric course per lap with a 240 × 234 m footprint and 16 m checkpoint acceptance radius.
- **V0.11.16 T7 Racer Character Polish** — player and all three AI rivals use complete stylized rider silhouettes with helmets, visors, life vests, arms/hands, hips and legs.
- **V0.11.16 T8 Award Presentation** — public menu hides engineering/debug chrome and uses a cleaner desktop/mobile presentation while retaining first-fold accessibility.
- **V0.11.16 T9–T10 Start / Venue Presentation** — compact race intro/countdown plus a staged start/finish water line, pylons and countdown lights.
- **V0.11.16 T11 PWC Craft Silhouettes** — player and AI vehicle presentation is a Jet Ski / PWC silhouette rather than the legacy inflatable-ring visual.
- **V0.11.16 T12–T14 Motion / Audio / Readability** — visual wakes and spray, centralized race audio identity, course landmarks and active-checkpoint beacon.
- **V0.11.16 T15 Vendored Venue Geometry** — reviewed Kenney Watercraft Kit CC0 buoy / flag / finish-gate geometry is offline-baked into Open Sea presentation.
- **V0.11.16 T16 Vendored PWC Shells** — reviewed Kenney CC0 `boat-speed-f.glb` is offline-baked into lightweight visual shells for the player and three AI rivals; no GLTF runtime loader is required.

## Existing Ocean / World Stack

The V0.11 gameplay layer continues to use the existing validated water/world architecture:

- V0.9.3 Irregular Infinite Ocean + floating origin
- Open Sea
- Sun Moon Lake
- Qixingtan / Taiwan coast
- Waikīkī / Oʻahu coast
- OSM water/coastline authority
- optional Google Photorealistic 3D visual preview
- Natural Disaster EXP: Rogue Wave / Tsunami / Rain / Lightning

Google Photorealistic 3D remains **visual-only**. OSM coastline/collision and the custom ocean remain gameplay authority.

## 3D Asset Discovery

Development tooling includes an optional integration with `arielshad/3d-asset-server` for searching 3D models, materials, textures and HDRIs across multiple providers.

```bash
npm run asset:search -- "low poly tropical island" --type model --free true
npm run asset:search -- "stylized jet ski" --type model --free true --downloadable true
npm run asset:providers
```

The asset server is **not** a game runtime dependency. Search results are candidates only; every asset must pass the license/attribution gate in `THIRD_PARTY_ASSETS.md` before shipping. See `docs/3D_ASSET_SERVER.md`.

## Installation

Requirements:

- Node.js 18+
- modern browser with WebGL

```bash
npm install
npm run dev
```

The development server prints a local URL. Open it in a browser.

## Production

```bash
npm ci
npm run build
npm run preview
```

`npm run build` creates `dist/`. It combines and minifies the scripts listed in `index.html` into `dist/bundle/` (see `docs/LOAD_PERFORMANCE.md`). The only build dependency is the pinned `terser` minifier; nothing from npm ships to players.

The CI delivery gate checks the generated production asset graph and starts the repository static server against `dist/` for HTTP smoke verification.

## Controls

### Desktop

- `W` / `↑` — Gas
- `S` / `↓` — Brake; after stopping, Reverse
- `A` / `D` or `←` / `→` — Steer
- `SPACE` — Boost / Nitro
- Mouse drag — Camera orbit
- Mouse wheel — Camera distance
- `ESC` — Pause / Resume

Physics/research controls remain available outside active races:

- `P` — 9-Point+ ↔ Base A/B
- `1 / 2 / 3` — Calm / Normal / Rough
- `4 / 5 / 6 / 7 / 0` — Disaster EXP controls

### Touch

The game is designed mobile-landscape first:

- Left / Right — steering
- GAS — accelerate
- BRAKE / REV — brake/reverse
- BOOST — Nitro
- drag — camera

Safe-area layout is enabled with `viewport-fit=cover`.

On short mobile-landscape screens, the main menu compacts title/copy/race cards so Start Race / Free Ride / More stay visible in the initial 844 × 390 first fold.

### Gamepad

- Left Stick — movement/steering
- RT / LT — Gas / Brake
- Right Stick — Camera
- A — Boost
- Start — Pause / Resume

## UI / Progression

Normal public/player pages use Traditional Chinese (`zh-Hant-TW`). Internal `?qa=` Browser Release QA remains language-neutral so the existing deterministic Championship runner is not coupled to translated copy.

Start and Pause menus expose:

- Race / Free Ride
- Rider & Craft (also opened by Start Race)
- Settings
- Garage
- Challenges
- How to Play
- Ghost ON/OFF
- Save Data

On compact mobile landscape, secondary actions are grouped under `More` to preserve race readability.

### Progression

- placement stars per event
- persistent Personal Bests
- event unlock chain
- Pacific Crown championship tier
- 5 cosmetic liveries
- 8 Challenge medals
- local PB Ghost

All progression is browser-local; no account or cloud save is required.

## Save & Recovery

`Save Data` can export and import an explicit allowlist of browser-local game data.

Backups may include:

- Championship progression
- PB Ghosts
- Garage selection
- Rider & Craft selection (kept on progress reset)
- Challenges
- onboarding state
- Graphics/Audio preferences

The Google Maps Platform API key is **never exported** by the backup policy.

`Reset Progress` uses a two-step confirmation and preserves Graphics/Audio preferences and the Google API key.

## Graphics Settings

- Auto
- Low
- Medium
- High
- Ultra
- Resolution Scale
- Shadows
- UI Motion

Auto Quality reads existing frame telemetry and changes quality conservatively rather than changing every frame.

Safari desktop keeps the existing safety baseline:

- pixel ratio cap: `1.15x`
- reflective-water render target: `256 × 256`
- shadow refresh: `30 Hz`
- mirror reflection: `30 FPS`
- gameplay / physics: full `requestAnimationFrame`

## Physics Authority

The formal accepted physics/performance baseline remains **V0.10.4**.

Mainline player physics:

```text
9-Point+ water footprint
        ↓
Planar 3DOF
  Surge u
  Sway v
  Yaw-rate r
        ↓
Steering force → stern lever arm → Mz
```

Base remains the trusted A/B fallback; Voxel remains EXP/research.

### Accepted V0.10.4 Surge baseline

| Parameter | Value |
|---|---:|
| Surge added mass | 12% |
| Surge response | 5.4 |
| BRAKE surge response | 10.2 |
| Max surge acceleration | 12.5 |
| Max brake acceleration | 20.0 |

### Accepted Yaw baseline retained from V0.10.3.1

| Parameter | Value |
|---|---:|
| Yaw inertia `Izz` | 165 kg·m² |
| Yaw added mass | 38% |
| Effective yaw inertia | 227.7 kg·m² |
| Max yaw acceleration | 3.2 rad/s² |
| Max yaw rate | 1.55 rad/s |
| Stern lever arm | 1.45 m |
| Max steering force | 360 N |
| Max `Mz` | 520 N·m |

Immutable migrated physics config must remain cached/pre-resolved; do not rebuild it in the per-frame hot path.

### Still uncalibrated

Do not guess these values without CFD/SPH, measurement or system-identification evidence:

- Roll inertia `Ixx`
- Pitch inertia `Iyy`
- Heave/Roll/Pitch added mass
- longitudinal/lateral CG offsets
- SI hydrodynamic damping derivatives

## Automated Validation

The V0.11 GitHub Actions chain currently covers:

```text
Race
→ AI
→ Boost
→ Camera / Controls
→ Quality
→ Progression
→ Championship
→ Themed tracks
→ Audio
→ Art Direction
→ PB Ghost
→ Cosmetics
→ Challenges
→ Onboarding
→ Race Presentation
→ Mobile UX
→ Save / Recovery
→ Floating-Origin Race Sync
→ Traditional Chinese UI
→ Production Build
→ Release Asset Graph
→ Static-server HTTP Smoke
→ Chromium/WebKit Browser Release QA
→ Traditional Chinese Browser QA
→ WebKit 844 × 390 First-Fold QA
```

Run the pure regression / build checks locally with:

```bash
npm run test:v011
npm run test:release-smoke
npm run build
```

Browser QA additionally requires Playwright 1.63.0 with Chromium and WebKit installed.

Browser Release QA isolates external Overpass availability and the remote `waternormals.jpg` dependency only inside the deterministic QA process. Production OSM/coastline and Ocean asset sources are unchanged.

## Browser Acceptance Status

Automated CI/build PASS does **not** equal hands-on browser-feel acceptance.

Engineering evidence currently includes:

- V0.10.4 physics/performance baseline — prior Safari user acceptance PASS.
- V0.11.16 Chromium/WebKit automated desktop/mobile product-flow QA — PASS on the validated release tree.
- Traditional Chinese player UI browser QA — PASS.
- WebKit 844 × 390 first-fold menu visibility QA — PASS.

Still requiring fresh hands-on verification:

- full macOS Safari Championship playthrough
- actual-phone mobile landscape touch / safe-area feel
- audio mix / perceived listening quality
- real Waikīkī and Qixingtan OSM/Overpass geography loading and route feel
- Google Photorealistic 3D visual alignment / memory / performance
- Safari FPS, p95 and long-frame behavior on the V0.11.16 product tree
- V0.10.5 Sway migration acceptance
- Natural Disaster guided acceptance

Playwright WebKit is a Safari-engine compatibility signal only; it is not a substitute for real Safari hands-on acceptance.

## Known Limitations

- Google Photorealistic 3D requires a user-provided restricted Map Tiles API key and supported coverage.
- Google 3D is not collision authority.
- OSM coast modes still depend on coast data availability; built-in coast snapshots/streaming remain future work.
- AI opponents use a reduced-order model rather than the player's full 9-Point+ hydrodynamics, and their pace adapts to the player's.
- PB Ghost is visual-only and browser-local.
- No online multiplayer/account/cloud-save system is included.
- Natural disasters remain EXP and must be explicitly enabled.
- V0.10.5 Sway still needs fresh Safari acceptance before any further physics-authority migration.

## Asset / License Policy

Most environment dressing, VFX, riders and supporting craft detail remain procedural Three.js geometry/code. The Open Sea venue and PWC outer shells also use a reviewed Kenney Watercraft Kit CC0 subset that is offline-baked into repository geometry; no runtime GLTF loader is required. Audio is generated with Web Audio; no third-party music track is bundled.

See:

- `THIRD_PARTY_ASSETS.md`
- `THIRD_PARTY_NOTICES.md`

Any future external/generated asset must record source, author/provider, license/commercial-use terms, date checked and attribution requirements before shipping.

## Project Authority Rules

- Latest `main` is authoritative over old chat context.
- Do not rewrite accepted Ocean/Base/9-Point+ systems when adding product features.
- Do not use Google 3D mesh as deterministic gameplay collision authority.
- Do not store unrestricted API keys in the repository.
- Do not claim CI PASS when there is no CI evidence.
- Do not promote hands-on browser acceptance without actual browser/user evidence.
- Keep Base A/B fallback and Safari telemetry when changing physics authority.

## Next Release Gates

The project is feature-rich enough that the next priority is **hands-on release acceptance**, not adding more unrelated systems:

1. Safari desktop full Championship playthrough.
2. Actual-phone mobile landscape race/HUD/touch acceptance.
3. Audio balance and Art Direction visual inspection.
4. Waikīkī/Qixingtan real coast-route and Google 3D overlap verification.
5. Natural Disaster Guided Acceptance receipts.
6. V0.10.5 Sway feel/frame-time acceptance.

Only after those checks are stable should the accepted release/baseline labels be promoted further.

## Award Edition lightweight contract

Small downloads and low hardware requirements are cross-stage release constraints. Every production build measures and enforces the published package and compressed-core budgets. See [Lightweight quality contract](docs/AWARD_LIGHTWEIGHT_BUDGET.md) for numeric limits, real-device FPS targets and visual optimization rules. The current performance targets are not yet verified on physical hardware.

## Award Edition integration checkpoint (2026-12-01)

A1–A6 scoped improvements are integrated in main at `ef84ee1d2db5b673f2b26c933a69481cd66c5b16`. Combined candidate `4b9a9bc6473a41f80053747f55cfaa6d36251f0c` passed Race #189 and Browser #155; production package 1,614,997 bytes, 441,028 summed gzip-code estimate. Includes local Three.js, water-normal fallback, coast caching, GPU and effect budgets, distinct course palettes, fair deterministic rival styles and unified event presentation. These are engineering receipts, not measurements of physical-device FPS or actual deployed content. See [release evidence handoff](docs/AWARD_RELEASE_HANDOFF.md) and [final release gate #108](https://github.com/qookey109-pixel/Jet-Ski/issues/108). The proposed V0.12.0 label is not yet accepted or published. No new unrelated feature work.

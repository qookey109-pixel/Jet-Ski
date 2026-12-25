# V0.11.16 T17 — Themed Tracks

> Superseded: these five tracks are now part of the single tour in `docs/TOUR_TRACKS.md`. The text below records the original T17 delivery.

Goal: the product spec's scene list (熱帶島嶼、海港城市、叢林峽谷、火山島嶼、夕陽海岸、極地冰川) asks for distinct scenes, each with its own landmarks, palette and route character, on wider and more exploratory tracks. The tropical island is already the Open Sea Circuit; T17 adds the other five.

## What ships

| Event id | Theme | Sea | Laps | Lap | Footprint | Gates | Sharpest turn |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `harbor-city-sprint` | harbor | calm | 2 | 922 m | 288 × 272 m | 9 | 89° |
| `jungle-canyon-run` | jungle | calm | 2 | 945 m | 246 × 310 m | 9 | 96° |
| `volcano-isle-loop` | volcano | normal | 2 | 965 m | 328 × 314 m | 8 | 55° |
| `sunset-coast-cruise` | sunset | calm | 2 | 1006 m | 394 × 208 m | 9 | 72° |
| `glacier-drift` | glacier | calm | 2 | 968 m | 308 × 286 m | 9 | 92° |

For comparison, the Championship laps are 679–753 m. Every themed lap is larger, has no self-crossing segments, and keeps at least 73 m between non-adjacent race corridors.

## Design boundaries

- **Championship untouched.** `Progression.EVENTS` stays at four events. Themed tracks live in `THEMED_EVENTS`; `ALL_EVENTS` is the union used for lookups. Themed results record PB, stars, completions and PB Ghost, but never add Championship unlocks, never count toward the 12-star tiers and never trigger the Pacific Crown ending.
- **Always open.** `isUnlocked()` is true for themed tracks; they are never written to `profile.unlocked`.
- **Open-sea world mode.** No coast data, OSM request or Google layer is needed, so a themed race starts immediately.
- **Visual-only scenery.** `src/rendering/themed-track-core.js` (pure, deterministic placement) and `themed-track-runtime.js` (instanced Three.js primitives). No collision, physics, checkpoint, AI or race-rule writes. The layer hides when the real-world 3D preview is active.
- **Corridor clearance.** Every prop edge stays at least 19.5 m (lane half-width 11.5 m + 8 m) from the race line; the regression test enforces this for desktop and mobile budgets.
- **Budgets.** One `InstancedMesh` per prop part: 8–18 draw meshes and 46–102 instances per desktop track; mobile uses 30–59 instances; Low/Medium quality scale side props to 60 % / 80 %. Animation is a few material uniforms plus at most three smoke instances at 20 Hz.
- **Theme identity.** Per-track entries in `art-direction-core.js` (`EVENT_PROFILES`), `tropical-arcade-core.js` gate/buoy palettes, `audio-core.js` ambience, and `race-presentation-core.js` accents. Tropical islands and shoreline polish stay on the original Open Sea events; route landmarks, the active-checkpoint beacon and the start venue remain on all open-sea events.
- **Assets.** Primitives only; nothing downloaded. See `THIRD_PARTY_ASSETS.md`.

## Menu

The race menu gains two tabs, **冠軍賽** and **主題賽道**. The themed tab shows five cards in a 3-column grid on wide screens (two rows, same height as the 2 × 2 Championship grid) so the 844 × 390 first fold still shows Start / Free Ride. After a themed race, **Next** goes to the next themed track.

## Validation

- `npm run test:themed-tracks` (also in `test:v011`): catalog, geometry, ordered-gate race completion, all three AI styles finishing every track at 1/60 and 1/20 s steps, Championship isolation, deterministic and budgeted scenery placement with corridor clearance, theme identity.
- `npm run test:themed-browser` (Browser Release QA workflow): Chromium desktop, WebKit desktop and WebKit 844 × 390 play all five tracks through the real menu, check scenery, theme profile and moving AI rivals, cross every gate for every lap, check results, PB/stars and the Next chain, and confirm the Championship is unchanged. Screenshots are uploaded as `v01116-themed-tracks-qa`.

Status labels follow the spec: Node regression **Passed** locally; browser QA and real-device Safari play are **Not verified** until CI and a hands-on run report them.

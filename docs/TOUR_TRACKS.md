# Tour tracks

One tour of nine tracks. It replaces the separate Championship and Themed Tracks lists. Some tracks are laps (`loop`), some run from a start line to a finish line somewhere else (`sprint`), with bends, S-curves and drive-through arches on the way.

| # | Event id | Format | Length | Scenery | Route |
| --- | --- | --- | --- | --- | --- |
| 1 | `open-sea-circuit` | loop × 2 | 1064 m per lap | tropical islands | new |
| 2 | `harbor-city-sprint` (Harbor City Circuit) | loop × 2 | 921 m per lap | harbour | unchanged |
| 3 | `sunset-coast-cruise` | sprint | 1610 m | cliffs, arches, beach houses | new |
| 4 | `waikiki-offshore` | sprint, along the real coast | about 1540 m | hotels, palms, Diamond Head | new |
| 5 | `glacier-drift` | loop × 2 | 968 m per lap | icebergs | unchanged |
| 6 | `jungle-canyon-run` | sprint | 1599 m | winding river canyon to the sea | new |
| 7 | `qixingtan-bluewater` | sprint, along the real coast | about 1890 m | coast range, lighthouse, boats | new |
| 8 | `volcano-isle-loop` | loop × 2 | 965 m per lap | volcano | unchanged |
| 9 | `pacific-crown-final` | loop × 3, rough sea | 1070 m per lap | grandstands, storm rocks | new, finale |

The four older tracks now have a 28 m lane (23 m on the others).

## Rules

- **Gates.** A gate counts when the craft rides through its arch, in either direction. See `V01116_GATE_ARCHES.md`.
- **Finish.** A loop ends at gate 0 after the last lap. A sprint ends at its last gate; it has one lap. `src/game/race-course.js` holds the shared helpers (`isSprint`, `finishIndex`, `segmentAt`, `gateYaw`, `routeLengthM`), and AI, ranking, gates, buoys and scenery use them.
- **Unlocks.** Three tracks are open at the start. Each track finished for the first time opens one more. The finale opens when the other eight are finished. 27 stars in total.
- **Records follow the route.** Every event has a `routeKey`, a fingerprint of its route, format, laps and arch width. A best time or ghost counts only for the route it was driven on, so changing a route retires the old record by itself.
- **Old saves** (profile version 2) load as they are: stars, finishes, unlocked tracks, liveries and an already earned tier stay. The five former themed tracks stay open. Best times and ghosts from before the arches are archived and start afresh on every track.

## Coast tracks

Waikīkī and Qixingtan routes are written as `[along, offshore]` metres and fitted to the loaded OpenStreetMap coastline by `src/game/coast-route-core.js`, so the route follows the bay. If a point would come too close to land the route is pulled in; if no fit is safe, the race keeps the older offshore-relative placement.

Waikīkī uses coastline data bundled with the game. Qixingtan asks the public Overpass servers once and keeps the answer on the device. When they do not answer, the race runs on a simplified bay (`simplifiedBay`), so the track and the final can always be reached.

`src/real-world-coast.js` used to pick the wrong side at sharp coastline corners, which made thin strips of open water count as land. That is fixed in `nearestCoast`.

## Adding a track

1. Add one `track({...})` entry before the finale in `src/game/progression-core.js`: `id`, `name`, `subtitle`, `format`, `laps` (loops), `route`, and optionally `theme`, `seaState`, `laneHalfWidth`.
2. Optional: a new theme in `src/rendering/themed-track-core.js`, plus a sky/water profile in `art-direction-core.js` and gate colours in `tropical-arcade-core.js`.
3. Add the Chinese name and subtitle in `src/ui/zh-hant-runtime.js`.
4. Run `npm run test:v011`. `tests/tour-routes.test.js` checks every track in the list: segment length, turn angle, distance between parts of the route, all AI styles finishing, scenery clear of the lane, and draw budgets.

Menu cards, unlocks, stars, finale rule, AI, HUD, buoys and records follow from the entry.

## Validation

- `npm run test:tour-routes`, `test:championship`, `test:progression`, `test:themed-tracks` (Node).
- `npm run test:browser-release` drives the whole nine-track tour; `npm run test:themed-browser` loads an old save and photographs the routes (Chromium and WebKit, desktop and 844 × 390).
- Not verified: real iPhone / Safari play, and Qixingtan on the live OpenStreetMap coastline (the tests use a synthetic bay; Waikīkī uses the bundled real coastline).

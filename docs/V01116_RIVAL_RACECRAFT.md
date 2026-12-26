# V0.11.16 T18: rival racecraft and craft handling

## Why

The three rivals cruised at 9.7 to 10.7 m/s and steered straight at the next gate. A player with Boost averages about 32 m/s. Measured on Open Sea Circuit (2 laps, 60 fps), the rivals needed 126 to 143 s and simulated players needed 43 to 99 s, so nobody could lose. The four crafts differed in looks only.

## Rivals (`src/ai/race-ai-core.js`, `src/ai/race-ai-runtime.js`)

- **Pace:** TIDE 34.2, CORAL 32.8 and MANGO 31.0 m/s, with real acceleration and braking. They never exceed 36 m/s, the top speed of the standard player craft.
- **Line:** they aim at the inside of each gate, lift for sharp turns, and stay within about 17 m of the course line (themed scenery starts at 19.5 m).
- **Traffic:** they pull out to pass, lean away when side by side, cover the side a chaser attacks, use the slipstream, and have a short burst when someone is within reach.
- **Contact:** only the rival gives way. Nothing here writes to the player's position, speed or steering.
- **Styles:** TIDE is fastest and defends hardest. CORAL dives inside. MANGO is steady in rough water and waits for the player first.
- **After the flag:** rivals race on to the line and roll past it. They used to freeze.

### Rivals adapt to the player

This is deliberate. A rival that is ahead of the player eases off, and one that is behind pushes a little. The slower the player has been covering the course, the earlier the rivals ease (`paceAssist`). Open Sea Circuit is a bit gentler and Pacific Crown Final a bit harder.

The logic needs only an ordered checkpoint list, so it works for a loop and for a course that finishes somewhere else.

### How difficulty was judged

The real page scripts were run in Node with a stub renderer and four simulated drivers, several runs each, Wave Dart, 60 fps:

- **beginner:** slow to react, steers past the line, never uses Boost
- **steady:** steers well, never uses Boost
- **casual:** steers well, uses Boost some of the time
- **expert:** steers well, uses Boost whenever it can

Finish times in seconds, Wave Dart. Before, the rivals drove the same race whoever was playing. Places are per run (3 runs each).

| Course | Rivals before (T / C / M) | Driver | Player | Rivals now (T / C / M) | Places |
| --- | --- | --- | --- | --- | --- |
| Open Sea Circuit | 126 / 136 / 143 | beginner | 98.6 | 78.3 / 85.7 / 101.0 | 3 3 3 |
| | | steady | 70.9 | 71.2 / 72.2 / 73.5 | 1 1 1 |
| | | expert | 42.8 | 44.2 / 45.5 / 49.2 | 1 1 1 |
| Harbor City Sprint | 157 / 169 / 178 | beginner | 115.0 | 96.1 / 104.6 / 117.9 | 3 3 3 |
| | | steady | 94.3 | 93.4 / 95.3 / 96.9 | 2 2 2 |
| | | expert | 62.3 | 62.7 / 63.9 / 66.3 | 1 1 1 |
| Pacific Crown Final | 208 / 218 / 224 | beginner | 138.3 | 113.2 / 122.0 / 140.2 | 3 3 3 |
| | | steady | 96.1 | 95.6 / 96.2 / 97.1 | 2 2 2 |
| | | casual | 68.5 | 68.1 / 68.5 / 69.4 | 2 2 3 |
| | | expert | 64.8 | 65.2 / 65.2 / 67.1 | 1 1 1 |

T = TIDE, C = CORAL, M = MANGO. The other courses measured (Waikīkī, Volcano, Jungle, Glacier, Sunset) follow the same pattern: beginners third or fourth, steady drivers first or second, Boost users first or second by about a second. Qixingtan was covered by the Node regression only.

Before this change every simulated driver finished first in every race.

Simulated drivers are not people. The feel still needs a hands-on check on a phone.

## Crafts (`src/game/roster-core.js`)

Wave Dart is the accepted V0.10.4 handling, number for number. A 60 s scripted drive gives the same position, speed and heading on every frame before and after this change. The others are multipliers around it:

| Craft | Top speed | Acceleration | Turning | Also |
| --- | --- | --- | --- | --- |
| Wave Dart | 1.00 | 1.00 | 1.00 | |
| Reef Cruiser | 0.965 | 1.28 | 0.94 | more grip, stronger brakes, softer landings |
| Storm Fin | 1.06 | 0.88 | 0.92 | slightly weaker brakes |
| Lagoon Hopper | 0.95 | 1.08 | 1.18 | slides a little more |

Boost, mass, buoyancy, jumping and collision are the same for all four. The select screen shows top speed, acceleration and turning out of 5.

`main.js` drives from a working copy of `GAME_CONFIG.physics`. `roster-runtime.js` fills it for the chosen craft and swaps the calibration contract for one with scaled steering. Both are always computed from the accepted values, so changing craft back restores them exactly.

## Changed since

Gates became arches that have to be ridden through (`docs/V01116_GATE_ARCHES.md`). Rivals follow that rule and aim between the feet of each arch.

The launch surge (`docs/V01116_LAUNCH_SURGE.md`) gave every craft, Wave Dart included, a much stronger start and made it the same at every frame rate. The rivals launch harder too and dig in when the player gets away. The times in the table above are from before that change and from the older routes; newer ones are in the launch document.

## Tests

- `npm run test:ai`: every course against three player paces, overlap, distance from the line, and proof that rivals do not move the player
- `npm run test:roster`: Wave Dart equals the accepted values, every other craft gains and gives up something, and the bars match the numbers

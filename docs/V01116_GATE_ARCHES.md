# V0.11.16: arches that have to be ridden through

## Why

A gate counted as soon as the craft was within 16 m of its middle, on any side, while the ring drawn there was 7.2 m in radius and shrank to 62% when it came near. A player could ride past beside it and still get it, so the rings felt fake.

## The rule (`src/game/race-course.js`)

- **Through the arch.** `gateCrossing` tests the path between two frames against the line between the feet of the arch, so a fast craft or a slow phone cannot skip one. Near does not count.
- **Width.** `gateHalfWidth(course)` is the lane half width minus 1.5 m: 20 m between the feet on the 23 m lanes, 25 m on the 28 m lanes. The drawing, the rule and the rivals use the same number.
- **Direction.** `gateYaw` stands an arch in a bend halfway between the way in and the way out. Either direction through counts, so a rider who turned round needs one turn, not two.
- **All nine tracks,** both formats. The chequered arch is the start and finish.

## Riding past

The race goes on and the clock keeps running. The gate stays the next one until it is ridden through:

- a red notice (沒穿過拱門) with the button 回到拱門前 (key R), a low cue, a red curtain in the arch, and the gate red on the course map
- the button puts the craft 38 m before the arch, facing it, at 43 km/h
- riding on for 75 m, or for 6 s away from the gate, does the same by itself, so nobody gets lost
- turning round and riding through is always possible

There is no other penalty. Being put back never gains ground: the lost speed and distance are the cost. To change it, see the `RETURN_*` numbers in `src/game/race-manager.js`.

## The arch (`src/rendering/tropical-arcade-core.js`, `-runtime.js`)

Half a circle standing in the water, striped in the track's two colours, with a float on each foot. It rides and rolls with the swell under its feet, and its legs reach 3.5 m below the surface. It stays at its true size at every distance. The next one has a faint curtain of light. Two draw calls each instead of four. The separate Kenney finish arch, 9 m behind the real line, is gone.

## Rivals

They ride through the arches by the same rule. They aim between the feet, toward the inside of a bend, and lift a little more before a sharp one. The scripted player in `tests/v0111-race-ai.test.js` now steers like a craft instead of turning on the spot.

Real page scripts in Node, four simulated drivers (`V01116_RIVAL_RACECRAFT.md`), the seven open-sea tracks, one race each, Wave Dart, 60 fps:

| Driver | Missed arches in 7 races | Places |
| --- | --- | --- |
| beginner | 4 | 1 2 2 2 2 2 3 |
| steady | 0 | 1 2 2 2 2 2 2 |
| casual | 2 | 1 1 1 1 2 2 2 |
| expert | 0 | 1 1 2 2 2 2 2 |

No rival missed an arch in these 28 races. Simulated drivers are not people, and nothing here was checked on a phone.

## Records

The arch width is part of the `routeKey`. Best times and ghosts from before are archived on every track and start afresh, because the old rule allowed shorter lines. Stars, finishes, unlocked tracks and liveries stay.

## Tests

`npm run test:race` (the rule), `test:tour-routes` (every gate of every track), `test:tropical-arcade` (the drawn arch), `test:ai`, `test:championship` (records). `npm run test:browser-release` rides past an arch, uses the button and then finishes the tour.

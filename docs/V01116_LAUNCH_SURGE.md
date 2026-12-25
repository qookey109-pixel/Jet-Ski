# V0.11.16: launch surge

## Why

The craft crept off the line. From GO with the throttle held, the default craft did 30 km/h after 6 s and needed 12.7 s to reach 60 km/h, while the rivals were at about 70 km/h after 3 s. A player without Boost was last in every simulated race 10 s after GO, about 45 m behind the nearest rival.

The cause: the planar layer (`src/v0992-planar-3dof-runtime.js`) chases a target speed that is only one frame ahead, so it passes on `frame time × 4.8` of the engine's push. That is 8% at 60 fps, 16% at 30 fps and 4% at 120 fps. A slow phone launched almost twice as hard as a 60 fps one, and a 120 Hz display half as hard.

## What changed

- **Push:** `launchSurge` (9 m/s², `src/config.js`) goes straight to the hull while the throttle is held. It is full up to 5 m/s and fades to nothing at 25 m/s (90 km/h). It scales with each craft's acceleration, and Boost takes over half of it instead of doubling it.
- **Same on every device:** off the line the engine share of a 60 fps device is used at every frame rate. A display faster than 60 Hz also gets that share at higher speeds, where it used to have half the engine.
- **Feel:** the nose lifts while the surge pushes, and the view opens up by up to 3.4° (off with reduced motion or motion effects off).
- **Not changed:** top speed, Boost, steering, braking, coasting, jumps, reverse, and everything above 90 km/h at 30 and 60 fps. A scripted 25 s weave from 112 km/h gives the same speed, heading and position as before as long as the craft stays above 90 km/h.
- **All races and Free Ride,** including after a hard brake or a landing at low speed. Base 9-Point and Voxel modes are untouched.

## Launch, before and after

Real page scripts in Node with a stub renderer, straight line from GO on Open Sea Circuit, no Boost, 60 fps.

| Craft | At 3 s | At 6 s | 0 to 60 km/h |
| --- | --- | --- | --- |
| Wave Dart | 15 → 71 km/h | 30 → 83 km/h | 12.7 → 2.2 s |
| Reef Cruiser | 20 → 77 km/h | 39 → 91 km/h | 9.9 → 1.7 s |
| Storm Fin | 13 → 67 km/h | 27 → 80 km/h | 14.5 → 2.4 s |
| Lagoon Hopper | 16 → 72 km/h | 33 → 83 km/h | 11.9 → 2.0 s |

Wave Dart by frame rate, 0 to 60 km/h: 30 fps 6.6 → 2.1 s, 60 fps 12.7 → 2.2 s, 120 fps over 25 → 2.2 s. With Boost from GO at 60 fps: 3.0 → 1.4 s.

## Rivals

- `launchAccel` 8.5 → 9.5 m/s², and a rival that the player leaves behind digs in on the straight (`chaseAccelGain`). A rival about to be run into from behind by a much faster craft now moves aside. The top speed limit of 36 m/s and the easing for slower players are unchanged.
- Open Sea Circuit pace 0.95 → 0.97.
- **Start grid:** TIDE started in the player's lane, in front of the chase camera, and had to brake around the player. The rivals now start 4.2 m left, 4.2 m right and 8.4 m left of the centre line.

The four simulated drivers of `V01116_RIVAL_RACECRAFT.md` on all nine tracks, Wave Dart, 60 fps. Before: 1 run per track on eight tracks. After: 3 runs per track on nine.

| Driver | Gap to the nearest rival 10 s after GO | Race time within 25 m of a rival | Gap to the nearest rival at the finish | Places after (1st / 2nd / 3rd / 4th) |
| --- | --- | --- | --- | --- |
| beginner, no Boost | 45 → 10 m | 41 → 76% | 1.8 → 1.8 s | 0 / 11 / 13 / 3 |
| steady, no Boost | 45 → 8 m | 69 → 99% | 0.3 → 0.2 s | 6 / 21 / 0 / 0 |
| casual, some Boost | 6 → 6 m | 86 → 98% | 0.4 → 0.2 s | 14 / 13 / 0 / 0 |
| expert, all Boost | 8 → 10 m | 84 → 91% | 0.6 → 0.3 s | 20 / 7 / 0 / 0 |

Simulated drivers are not people, and nothing here was checked on a phone.

## Records

Best times, ghosts, stars and unlocks stay. A record belongs to the route it was driven on (`routeKey`), and no route changed. Old times were set with the slower start, so they are easier to beat than before, never harder, and the first good run replaces both the time and its ghost.

## Tests

`npm run test:launch`: every craft reaches 60 km/h in under 2.8 s at 30, 40, 60, 90 and 120 fps, the crafts keep their order, and cruising, coasting and braking are unchanged. `npm run test:ai` covers the rivals.

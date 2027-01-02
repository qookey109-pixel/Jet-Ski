# Scenery

`src/rendering/scenery-models.js` generates every mountain, building, tree, boat and rock of the nine tracks in code. No model or texture file is downloaded. The models themselves only draw; what the craft runs into is decided from them by the solid layer below.

## Parts

- **Models.** `MODELS` maps a name to a function that draws into a `Mesh` builder (`grid`, `box`, `rod`, `lathe`, `blob`, `puff`, `flow`). The first half of the file is pure maths and runs in Node.
- **Three shared materials.** `solid` (Lambert, vertex colours, grain, building windows, lamps), `lava` (moving crust) and `mist` (camera-facing smoke, spray, cloud and glow). One time uniform moves all of them.
- **Placement.** `themed-track-core.js` says which models stand where. Each model, kind and variant is one instanced draw call, however many copies there are. The Open Sea islands use the same models through `tropical-island-runtime.js` and `tropical-polish-runtime.js`.
- **Water.** Props with `float: true` follow the waves. Everything else stands at the mean sea level and must reach at least 12 m below it, the depth of the troughs in the 狂浪 setting.
- **Coast land.** `coastLand` builds the ground behind a real shoreline and stops where the other shore of a cape or pier is nearer, so it never folds over the water.

## Adding or changing a model

1. Add a function to `MODELS`; use `m.segs(n)` for round shapes so phones get fewer triangles.
2. Name it in a `prop(...)` line with its kinds (`'solid'`, `'solid mist'`, ...).
3. Run `npm run test:themed-tracks`. `tests/scenery-models.test.js` checks geometry, budgets per track (46,000 triangles on desktop, 24,000 on phones, 14 draw calls), the arch openings, the depth below water and that lava can be seen from every side of the ring route.

## Solid scenery

`src/game/solid-core.js` (maths) and `src/game/solid-runtime.js` make the drawn things solid, in races and in Free Ride.

- The runtime reads the meshes on screen, so a new model is solid without any extra list. The footprint is cut from the model's own triangles between 0.3 m below and 2.2 m above the water, and anything enclosed by that outline is solid too: a volcano all round, an arch only at its feet.
- Solid: mountains, cliffs, rocks, ice, islands, quays, buildings, boats, trees and the feet of the gate arches. The craft stops or slides along; squarely head-on it loses nearly all its speed, a scrape takes little.
- Ridden through, with no loss of speed: buoys (the floating torches too), flags, start pylons and route markers. A scenery prop opts out of being solid with `passThrough: true`.
- The riders are solid too (`src/game/craft-contact-runtime.js`): the player and the rivals knock each other along and trade speed, and a rival knocked through an arch still counts it.
- Not solid: smoke, spray and foam. Coast land and the lake shore keep their own collision.
- `npm run test:solid` also checks that no solid thing stands within 7 m of any route.

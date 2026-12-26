# Scenery

`src/rendering/scenery-models.js` generates every mountain, building, tree, boat and rock of the nine tracks in code. No model or texture file is downloaded. It is visual only: no collision, physics, checkpoint, AI or race-rule authority.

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

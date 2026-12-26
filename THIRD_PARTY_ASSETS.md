# Third-Party Assets

Status: **V0.11.16 current game release**.

This file tracks distributable art/audio/model assets separately from third-party code notices.

## Current shipped asset status

### Procedural in-repository content

Most rider detail, supporting craft parts, ocean geometry, particles, distant dressing, PB Ghost visuals and race UI are generated from project-owned HTML/CSS/JavaScript and Three.js primitives. T15/T16 additionally ship a reviewed Kenney Watercraft Kit CC0 subset for the Open Sea venue and the player/AI PWC outer shells; those assets are documented below and offline-baked into repository geometry.

### Music and sound effects

`assets/audio/music.mp3` and `assets/audio/sfx.mp3` hold short instrument and effect recordings, all CC0 1.0 or Unlicense (public domain): commercial use, changes and redistribution allowed, no attribution required. Checked 2026-12-25. Source, author, commit, licence and modifications of each one are in `docs/AUDIO_ASSETS.md`; file hashes are in `assets/audio/SOURCES-SHA256.txt`. The melodies and arrangements are original to this project; no third-party music track is bundled. The older synthesised sounds remain as a fallback.

### OpenStreetMap data

Real-world water/coast geometry uses OpenStreetMap-derived data under ODbL terms. Attribution requirements are handled separately in the application and `THIRD_PARTY_NOTICES.md`. OSM map data is not treated as a project-owned art asset.

### Google Photorealistic 3D Tiles EXP

Google Photorealistic 3D content is streamed from the provider when the optional EXP mode is enabled with the user's restricted API key.

Google tile content is not bundled, extracted, repackaged, custom-prefetched or redistributed as a project asset. Provider attribution must remain visible while the layer is active.

The browser-local Save/Recovery system explicitly excludes the stored Google Maps Platform API key from exported backups.

### ABYSSAL / Natural Disasters

The project selectively adapted MIT-licensed code/math/visual ideas from Token-Gremlin/natural-disasters. It did not import an external model, texture, music track or sample pack from ABYSSAL. Code attribution is recorded in `THIRD_PARTY_NOTICES.md`.

### T17 themed-track scenery

The harbor, jungle, volcano, sunset and glacier scenery in `src/rendering/themed-track-core.js` / `themed-track-runtime.js` is project-owned procedural content built from Three.js primitives (box, cylinder, cone, sphere, icosahedron, torus). No model, texture, HDRI or audio file was downloaded or added for T17, so no new third-party license entry is required.

## Current cosmetic status

V0.11.10 Garage liveries recolor existing procedural craft materials and add only a tiny procedural Pacific Crown badge for the top reward. No downloaded livery texture is bundled.

V0.11.16 Rider & Craft Select is fully procedural: rider palettes recolor the existing T7 rider materials, helmet crests/scarf and craft floats/fin/spoiler/headlights are Three.js primitives, and the select-screen thumbnails are inline SVG drawn in `src/game/roster-runtime.js`. No new model, texture, font or audio asset is bundled.

## Candidate asset-production sources — NOT yet shipped

### 3d-asset-server discovery integration

Jet Ski may use `arielshad/3d-asset-server` during development to search multiple asset providers through its HTTP API or MCP interface.

- Upstream: `https://github.com/arielshad/3d-asset-server`
- Server code license: Apache-2.0
- Default public discovery endpoint: `https://3d.shep.bot`
- Shipped server code: **none**
- Shipped assets obtained through this source: **none at integration time**
- Production runtime dependency: **none**

The server's Apache-2.0 license covers the server software, **not the assets returned by third-party providers**. Every selected asset must be reviewed under its own listing/provider license before it may ship.

### Shipped CC0 intake — Kenney Watercraft Kit subset

Reviewed and vendored on 2026-10-07:

| Repository file | Provider ID | Source | License | Commercial use | Attribution | Intended role |
|---|---|---|---|---|---|---|
| `assets/third-party/kenney-watercraft-kit/boat-speed-f.glb` | `kenney:watercraft-kit` | Kenney Watercraft Kit 2.1 | CC0 1.0 | Allowed | Not required | visual-only PWC/venue candidate |
| `assets/third-party/kenney-watercraft-kit/buoy.glb` | `kenney:watercraft-kit` | Kenney Watercraft Kit 2.1 | CC0 1.0 | Allowed | Not required | visual-only race/venue dressing |
| `assets/third-party/kenney-watercraft-kit/buoy-flag.glb` | `kenney:watercraft-kit` | Kenney Watercraft Kit 2.1 | CC0 1.0 | Allowed | Not required | visual-only race/venue dressing |
| `assets/third-party/kenney-watercraft-kit/gate-finish.glb` | `kenney:watercraft-kit` | Kenney Watercraft Kit 2.1 | CC0 1.0 | Allowed | Not required | visual-only start/finish dressing |

Source page: `https://kenney.nl/assets/watercraft-kit`

T16 promotes the already-vendored `boat-speed-f.glb` into a **visual-only offline-baked hull shell** for the player and three AI racers (`src/rendering/vendor-pwc-geometry.js` and `vendor-pwc-runtime.js`). Original CC0 asset, license and SHA-256 provenance are retained. No collision, mass, buoyancy, AI movement, checkpoints or scoring are derived from this model.

The original Kenney license text is retained at `assets/third-party/kenney-watercraft-kit/LICENSE-KENNEY.txt`, with source metadata and SHA-256 hashes beside the assets. These files are presentation assets only and do not carry collision, physics, checkpoint, race-rule or AI authority.

The user's AI Resource Hub may also be used to discover future sources such as Meshy AI, SoundShockAudio, ElevenLabs or other tools. Discovery does not authorize redistribution.

Before any generated/downloaded asset enters the repository, record:

- Asset filename / identifier
- Source URL
- Author / provider
- License / commercial-use terms
- Date checked
- Modifications made
- Whether attribution is required

If the license or commercial-use right is unclear, the asset remains reference-only and must not ship.

### Waikīkī coastline snapshot
- Data: © OpenStreetMap contributors, [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/); [source attribution and licensing](https://www.openstreetmap.org/copyright).
- Source: OpenStreetMap API v0.6 map export, bbox `-157.837,21.270,-157.819,21.286`, retrieved 2026-12-08. Only two `natural=coastline` ways (992044784, 1353886240) and their ordered coordinates are included. No point was fabricated. The extracted data is distributed under ODbL, separately from application code.
- Distributed snapshot and provenance: `assets/coast/waikiki-osm-v1.js`.

### Qixingtan coastline snapshot
- Data: 內政部國土測繪中心 2020 [村里界圖(TWD97經緯度)](https://data.gov.tw/dataset/7438) (Village boundary map, National Land Surveying and Mapping Center, Ministry of the Interior, Taiwan).
- License: [政府資料開放授權條款－第1版 / Open Government Data License, version 1.0](https://data.gov.tw/license) (SPDX `OGDL-Taiwan-1.0`, compatible with CC BY 4.0). Commercial use and changes are allowed; attribution is required and is shown in the corner during the race.
- Obtained through: npm [`taiwan-atlas`](https://www.npmjs.com/package/taiwan-atlas) release `0.0.1` (published 2020-12-04, tarball SHA-1 `4fcedbab0982a76408b746332a04c6166b54c6a2`), file `villages-mercator-10t.json`. Package by Daniel Kao, MIT; notice in `THIRD_PARTY_NOTICES.md`. Checked and retrieved 2026-12-25.
- Changes: only the shoreline side of the boundaries between 24.0015 and 24.0927 N; Hualien Port left out; projection undone; 304 points thinned to 99 within 4 m. No point was invented. Rebuild with `scripts/extract-qixingtan-coast.js`.
- Accuracy: it is an administrative boundary that follows the shore, not a tide-line survey. Six independent OpenStreetMap-derived shoreline points along the same stretch lie 4-49 m from it. A beach moves with waves and seasons. For the game only, not for navigation.
- Distributed snapshot and provenance: `assets/coast/qixingtan-moi-v1.js`.

# Large themed water-racing courses — asset intake pass 02

User direction: larger, colorful, memorable water-racing courses inspired by arcade track art and composition, without copying Nintendo assets, characters, UI, or course layouts. Retain jet-ski racing, existing physics, real-world coast modes, save/PB compatibility and controls. The former 3 MB ideal target is superseded by the user; main still contains the advisory metric. Do not silently remove the existing 5 MB package / 1 MB core-gzip safeguards. Reconcile policy explicitly before exceeding them. Prefer low initial downloads, bounded GPU memory and measured performance to a smaller arbitrary total.

## Source shortlist (2026-12-15, public source/license pages checked)
| Priority | Provider / source | License shown | Intended use |
|---|---|---|---|
| P0 | [Kenney Pirate Kit](https://kenney.nl/assets/pirate-kit), [author-posted v2.1 archive](https://opengameart.org/content/pirate-kit) | CC0 | Palm trees, docks, rocks, ships, walls; tropical course |
| P0 | [Quaternius Ultimate Stylized Nature](https://quaternius.com/packs/ultimatestylizednature.html) | CC0 | Plants and island dressing |
| P1 | [Kenney Nature Kit](https://kenney.nl/assets/nature-kit) | CC0 | Shared foliage/rocks |
| P1 | [Kenney City Kit Commercial](https://kenney.nl/assets/city-kit-commercial) | CC0 | Harbor skyline |
| P1 | [Kenney Modular Cave Kit](https://kenney.nl/assets/modular-cave-kit) | CC0 | Sea cave/cliff set |
| P2 | [Quaternius Modular Ruins](https://quaternius.com/packs/ultimatemodularruins.html) | CC0 | Landmark structures |
| P2 | [Poly Haven Coast Land Rocks 02](https://polyhaven.com/a/coast_land_rocks_02) | CC0 | Hero rock; only after mobile optimization |
| Reuse | Existing Kenney Watercraft Kit subset | CC0 | Existing PWC/markers; no duplicate download |

These are source-screened candidates, not shipped assets. For each selected file verify archive license, bytes, SHA-256, mesh/texture dependencies and final representation. Record provenance in THIRD_PARTY_ASSETS.md only after selection; no unclear assets. Download and bake at development time; no player dependency on asset server or CDN. gltfpack (https://meshoptimizer.org/gltf/) and glTF-Transform (https://gltf-transform.dev/) are candidate offline tools, not approved runtime dependencies.

## First course: Tropical Grand Loop (proposed design)
Preserve the legacy Open Sea event and its PBs by using a distinct course ID or a versioned PB namespace. Start with an isolated playable route, approximately 1.2–1.5 km per lap and 30–40 m visual corridor, adjust from playtest. Four sections: start marina, island slalom, bridge crossing, waterfall lagoon/high-speed return. Define route geometry before selecting assets; only validated navigable water and ordered checkpoints count as race authority. Imported models initially visual-only; no invisible collision or blocking routes. Keep OSM modes unchanged. Build a coherent palette using shared materials, instancing, view culling, distance detail and reusable scene cells; use original geometry for bridges/waterfalls when suitable assets absent. Start with 4–8 Pirate Kit models; add nature kit only if needed. Keep all development artifacts outside production dist.

## Pass 02 intake acceptance
Read-only workflow on this branch downloads the author-posted ZIP, verifies the included CC0 license and archive CRC, parses only self-contained GLB candidates, records archive/member SHA-256 and geometry counts, and publishes review artifacts. No binary is committed or shipped by this workflow. Review actual candidate previews/visual scale, select small subset, bake using established repo approach, then wire into an isolated course. Require syntax/regression/build, Chromium/WebKit, mobile landscape and normal race entry, all checkpoints and old PB persistence, visual contrast and performance evidence. Separate cloud tests from physical device targets. Do not merge or deploy just because intake passes.

Existing pending PRs #110, #111, #112, #116 remain separate; do not reset their branches. Check latest main before integrating. No new paid services or schedules.

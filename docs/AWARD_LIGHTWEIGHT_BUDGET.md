# Award Edition — Lightweight quality contract

User priority: prioritize larger themed courses and visual quality while remaining playable on modest hardware. This is a cross-stage constraint, not a final cleanup step.

## Package budget (decimal bytes)

| Metric | Target / limit |
| --- | --- |
| Complete production dist, raw sum of every shipped file | 5,000,000 hard maximum (interim safety cap) |
| All shipped HTML/JS/MJS/CSS, individually gzipped at level 9, summed | 1,000,000 hard maximum |

The core gzip metric conservatively includes all shipped code, including optional modules and vendored Three.js. It is a reproducible build estimate, not a promise of network transfer size. Full package includes shipped licenses and assets. External OSM/Google tile responses, caches, browser allocations and network overhead are not counted; measure those separately. No new paid services.

Every production build reports exact counts, totals and ten largest files and fails on either hard maximum. The former 3 MB ideal is removed by user decision. Total bytes remain measured; the interim safety cap can be revised explicitly with loading/memory and device evidence. If the existing release exceeds a budget, optimize based on the report rather than silently raising limits or deleting necessary assets/licenses.

## Runtime targets (not yet measured)

- Low hardware target: sustained 30 FPS, p95 frame time <= 40 ms in a 3-minute race on an actual lower-spec phone or integrated-GPU laptop.
- Typical hardware target: sustained 60 FPS, p95 <= 22 ms, when display and hardware permit.
- Run actual macOS Safari and physical mobile landscape tests; check repeated races and at least 15 minutes of play for progressive memory growth, thermal throttling, WebGL context loss and audio/input issues.
- Capture viewport, device, browser, graphics preset, scene, FPS, p95, long frames, draw calls, triangles and GPU texture/geometry counts where available. Do not equate Playwright CI with device performance.
- Prefer existing Auto/Low/Medium/High/Ultra policy and Safari safety caps. Optimize rendering independently of accepted V0.10.4 physics; do not slow simulation or remove competitors/checkpoints to claim better FPS.
- Prefer original procedural geometry, vertex colors, shared materials/geometries, instancing, pooled effects, small textures, Web Audio and optional/lazy high-end visuals. Measure before using heavy 3D assets, shaders, compression decoders or post-processing.
- Preserve responsive controls, route visibility, four-event Championship, save compatibility, accessibility and CC0/MIT provenance. Google Photorealistic 3D remains optional; assess its cost separately.

## Current state

Targets above are engineering decisions derived from user priorities, not observed benchmark results. Existing baseline remains V0.11.16 product / V0.10.4 physics. A1–A6 are now merged. Combined candidate `4b9a9bc6473a41f80053747f55cfaa6d36251f0c` passed Race #189 and Browser #155: 126 production files, 1,614,997 raw bytes and 441,028 summed gzip-code bytes. Physical-device targets remain unmeasured. Historical receipts retain their original criteria. New work follows the revised policy above.

# Third-Party Notices

## ABYSSAL / natural-disasters

Jet-Ski V0.10.5.2 Natural Disaster Events EXP adapts the analytic tsunami / rogue-wave event concepts from:

- Project: `Token-Gremlin/natural-disasters` (ABYSSAL)
- Author: Davi (Token-Gremlin)
- License: MIT
- Source: https://github.com/Token-Gremlin/natural-disasters

The Jet-Ski integration does **not** import ABYSSAL's complete FFT ocean, volumetric-cloud renderer, post-processing stack, camera system, or Vite application. The existing Jet-Ski ocean and gameplay hydrodynamics remain authoritative; only the event-math concepts are adapted into an isolated experimental modifier layer.

### MIT License

Copyright (c) 2026 Davi (Token-Gremlin)

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.


## 3d-asset-server — development tooling integration

Jet-Ski includes a small project-owned HTTP client/adapter for optional development-time use with:

- Project: `arielshad/3d-asset-server`
- Source: https://github.com/arielshad/3d-asset-server
- Upstream license: Apache License 2.0

No source code from 3d-asset-server is copied into the Jet-Ski player runtime, and the service is not required by the production website. The integration calls its documented HTTP API/MCP interface only.

Assets discovered through the service are governed by their **individual provider/listing licenses** and are tracked separately in `THIRD_PARTY_ASSETS.md` before shipping.

## Three.js — pinned local runtime

- Version: 0.152.2 (upstream Git tag `r152`).
- Source: https://github.com/mrdoob/three.js/tree/r152
- License: MIT; complete original license in `assets/third-party/three-r152/LICENSE.txt`.
- Runtime: `assets/third-party/three-r152/three.min.js` (unmodified upstream classic build).
- Reviewed upstream Git blob SHA-1: `9b710208dc42d1a2050576d0632791ab572c2778`.
- Original license Git blob SHA-1: `d07e209686512b9ac93d7df5481a4a6f622093e7`.
- Both vendored files match their upstream blobs exactly. The release smoke gate validates these identities in source and production output.
- This removes the mandatory external Three.js CDN request without changing the engine version, ocean physics, AI, race rules or save schema. External water-normal texture and real-world coast services remain separate dependencies.

## taiwan-atlas — source file for the Qixingtan coastline

- Project: https://github.com/dkaoster/taiwan-atlas, release `0.0.1`
- Used for: `assets/coast/qixingtan-moi-v1.js`. The boundary data itself comes from the Ministry of the Interior under the Open Government Data License, version 1.0; see `THIRD_PARTY_ASSETS.md`.
- Release `0.0.1` ships the notice below; later releases name Daniel Kao as the copyright holder.

MIT License

Copyright (c) 2020 Daniel Kao
Copyright (c) 2020 Feathers Studio & Muthu Kumar

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

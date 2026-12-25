# Load performance

`index.html` lists more than 100 classic scripts. That stays the development form: it runs from `file://` and `npm run dev`, and it is where new scripts are added. `npm run build` turns it into a faster `dist/`.

## What the build does (`scripts/bundle.js`)

- Reads the script list and order from `index.html`, so a new `<script src="./src/...">` line is picked up without touching the build.
- Minifies each file with the pinned `terser`, then joins them. Top-level names are never renamed.
- Files that share global `const` / `let` / `function` names (`config.js`, `main.js`, `fx.js`) keep a file of their own, so scope and hoisting are the same as with separate tags. Every other file runs in its own `try/catch`, so one failing file does not stop the next.
- `later.js` holds the tropical scenery chain from `art-direction-runtime.js` and the Traditional Chinese runtime. It downloads in parallel and runs after the start scripts. Before, these files were requested one after another once the game was up.
- `src/ui/hands-on-acceptance.js` is requested only with `?accept=1`.
- `styles.css` is inlined. `three.min.js` stays byte-identical to upstream.
- `dist/src` still holds the readable files; a normal start does not download them.

`scripts/release-smoke.js dist` fails if the bundles do not contain exactly the scripts in `index.html`, in the same order.

## Publishing

`.github/workflows/pages-deploy.yml` publishes `dist/` on every push to `main`. It needs **Settings > Pages > Source: GitHub Actions**. While the source is "Deploy from a branch", GitHub serves the repository files directly, the workflow stops with a notice, and players get the unbundled page.

## Measuring

`npm run test:load` (after `npm run build`, with Playwright and Chromium) serves the source page and `dist/` over HTTP/2 with gzip and compares them under throttled network and a 4x slower CPU. The Load Performance workflow runs it and uploads the report. The numbers are for comparison on the same machine; they are not real-phone measurements.

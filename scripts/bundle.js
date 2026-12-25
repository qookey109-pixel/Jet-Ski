'use strict';

// Production bundling. Source files stay untouched classic scripts (index.html still runs from
// file:// and `npm run dev`); only dist/ is combined. The list of files comes from index.html, so a
// script added there is bundled automatically, in the same order.
//
// Rules that keep behaviour identical to separate <script> tags:
// - A file whose top level is only statements (an IIFE) can share a bundle. Each one runs in its own
//   try/catch, so an error in one file does not stop the files after it, as with separate tags.
// - A file with top-level const/let/function/class/directive shares global scope with other files. It
//   gets a bundle of its own so hoisting, TDZ and strictness do not change.
// - Top-level names are never renamed or removed.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ENGINE = 'assets/third-party/three-r152/three.min.js';
const DYNAMIC_LOADER = 'src/rendering/art-direction-runtime.js';
const ACCEPT_HELPER = 'src/ui/hands-on-acceptance.js';
const SCRIPT_TAG = /<script src="\.\/([^"?]+)(?:\?[^"]*)?"><\/script>/g;
const ZH_LOADER = /<script>\s*if \((.+)\) \{[^<]*?\.src = '\.\/([^'?]+)[^<]*?<\/script>/;
const RETHROW = 'catch(e){setTimeout(function(){throw e})}';

function loadTerser() {
  try { return require('terser'); } catch (_) {
    throw new Error('Production build needs the pinned minifier. Run "npm ci" once, then "npm run build".');
  }
}

function isIsolated(ast) {
  return ast.body.every(node => node.TYPE === 'SimpleStatement' || node.TYPE === 'EmptyStatement');
}

function parsePage(html) {
  const files = [...html.matchAll(SCRIPT_TAG)].map(match => match[1]);
  const tags = (html.match(/<script\b[^>]*\bsrc=/g) || []).length;
  if (tags !== files.length) throw new Error('Bundle: index.html has a <script src> form the bundler does not understand.');
  if (files[0] !== ENGINE) throw new Error('Bundle: the pinned Three.js engine must be the first script.');
  const zh = html.match(ZH_LOADER);
  if (!zh) throw new Error('Bundle: Traditional Chinese loader block not found in index.html.');
  return { files, zh: { block: zh[0], condition: zh[1], file: zh[2] } };
}

// art-direction-runtime.js loads decorative scenery one file after another once the game is up. Its own
// guards skip a chain whose <script data-...> element already exists, which is how the bundle replaces it.
function parseDynamicLoader(source) {
  return {
    files: [...source.matchAll(/\.src='\.\/(src\/[^'?]+)'/g)].map(match => match[1]),
    guards: [...source.matchAll(/querySelector\('script\[(data-[\w-]+)\]'\)/g)].map(match => match[1])
  };
}

async function bundle(root, dist) {
  const terser = loadTerser();
  const read = file => fs.readFileSync(path.join(root, file), 'utf8');
  let html = read('index.html');
  const page = parsePage(html);

  async function compact(file) {
    const result = await terser.minify({ [file]: read(file) }, { format: { ast: true, code: true, comments: /^!|@license|@preserve/ } });
    return { file, code: result.code.replace(/;?\s*$/, ';'), isolated: isIsolated(result.ast) };
  }
  const guard = item => `try{${item.code}}${RETHROW}`;

  const bundles = [];
  const outDir = path.join(dist, 'bundle');
  fs.mkdirSync(outDir, { recursive: true });
  function write(name, files, code) {
    fs.writeFileSync(path.join(outDir, name), code + '\n');
    // Stable name + content query: a cached older index.html still finds the file after a deploy.
    const version = crypto.createHash('sha256').update(code).digest('hex').slice(0, 10);
    bundles.push({ file: `bundle/${name}`, sources: files });
    return `./bundle/${name}?v=${version}`;
  }

  // 1. Everything the start needs, in index.html order.
  const startFiles = page.files.filter(file => file !== ENGINE && file !== ACCEPT_HELPER);
  const groups = [];
  for (const item of await Promise.all(startFiles.map(compact))) {
    const last = groups[groups.length - 1];
    if (item.isolated && last && last.isolated) last.items.push(item);
    else groups.push({ isolated: item.isolated, items: [item] });
  }
  const startTags = groups.map((group, index) => {
    const code = group.isolated ? group.items.map(guard).join('\n') : group.items[0].code;
    return `<script src="${write(`game-${index + 1}.js`, group.items.map(item => item.file), code)}"></script>`;
  });

  // 2. Scenery and translation: downloaded alongside, run right after the start bundles.
  const dynamic = page.files.includes(DYNAMIC_LOADER) ? parseDynamicLoader(read(DYNAMIC_LOADER)) : { files: [], guards: [] };
  const later = await Promise.all([...dynamic.files, page.zh.file].map(compact));
  for (const item of later) {
    if (!item.isolated) throw new Error(`Bundle: ${item.file} declares top-level names and cannot be bundled for later loading.`);
  }
  const laterCode = later.map(item => item.file === page.zh.file ? `if(${page.zh.condition}){${guard(item)}}` : guard(item)).join('\n');
  const attributes = dynamic.guards.map(name => ` ${name}="1"`).join('');
  const laterTag = `<script defer src="${write('later.js', later.map(item => item.file), laterCode)}"${attributes}></script>`;

  // 3. The device-acceptance helper only matters with ?accept=1, so normal players never download it.
  const acceptTag = page.files.includes(ACCEPT_HELPER)
    ? `<script>if(new URLSearchParams(location.search).has('accept')){const s=document.createElement('script');s.src='./${ACCEPT_HELPER}';s.async=false;document.body.appendChild(s);}</script>`
    : '';

  // Page: keep the engine tag and its boot check, replace every other script tag.
  html = html.replace(SCRIPT_TAG, (tag, file) => file === ENGINE ? tag : '');
  html = html.replace(page.zh.block, () => `${startTags.join('\n  ')}\n  ${acceptTag}`);
  html = html.replace(/<!--[\s\S]*?-->/g, '').replace(/^[ \t]*\n/gm, '');
  const css = read('styles.css');
  if (/<\/style|url\(|@import/i.test(css)) throw new Error('Bundle: styles.css can no longer be inlined safely.');
  html = html.replace('<link rel="stylesheet" href="./styles.css" />', () => `<style>\n${css}</style>\n  ${laterTag}`);
  if (!html.includes(laterTag) || !startTags.every(tag => html.includes(tag))) throw new Error('Bundle: index.html rewrite failed.');
  fs.writeFileSync(path.join(dist, 'index.html'), html);

  const manifest = { engine: ENGINE, onDemand: page.files.includes(ACCEPT_HELPER) ? [ACCEPT_HELPER] : [], bundles };
  fs.writeFileSync(path.join(outDir, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
  return manifest;
}

module.exports = { bundle, parsePage, parseDynamicLoader, ENGINE, ACCEPT_HELPER };

'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const rootDir = path.resolve(process.argv[2] || '.');
const expectedVersion = process.argv[3] || 'V0.11.16';
const indexPath = path.join(rootDir, 'index.html');

function fail(message) {
  console.error(`RELEASE SMOKE FAIL: ${message}`);
  process.exitCode = 1;
}

if (!fs.existsSync(indexPath)) {
  fail(`missing ${indexPath}`);
  process.exit(1);
}

const html = fs.readFileSync(indexPath, 'utf8');
if (!html.includes(expectedVersion)) fail(`index.html does not contain ${expectedVersion}`);
if (!html.includes('viewport-fit=cover')) fail('viewport-fit=cover missing');

// dist/ ships combined files; its manifest lists the sources in the order they run.
const manifestPath = path.join(rootDir, 'bundle', 'manifest.json');
const manifest = fs.existsSync(manifestPath) ? JSON.parse(fs.readFileSync(manifestPath, 'utf8')) : null;
const graph = manifest ? manifest.bundles.flatMap(item => item.sources).map(file => './' + file).join('\n') : html;
if (!graph.includes('./src/ui/save-recovery-core.js')) fail('save-recovery core script missing from index');
if (!graph.includes('./src/ui/save-recovery-runtime.js')) fail('save-recovery runtime script missing from index');
if (!graph.includes('./src/ui/release-marker-runtime.js')) fail('release marker script missing from index');
if (manifest) {
  const { parsePage } = require('./bundle.js');
  const page = parsePage(fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8'));
  const start = manifest.bundles.filter(item => item.file !== 'bundle/later.js');
  const shipped = [manifest.engine, ...start.flatMap(item => item.sources)];
  const expected = page.files.filter(file => !manifest.onDemand.includes(file));
  if (JSON.stringify(shipped) !== JSON.stringify(expected)) fail('bundled scripts differ from index.html in content or order');
  const later = manifest.bundles.find(item => item.file === 'bundle/later.js');
  if (!later || !later.sources.includes(page.zh.file)) fail('Traditional Chinese runtime missing from bundle');
  for (const file of manifest.onDemand) if (!html.includes('./' + file)) fail(`on-demand script has no loader: ${file}`);
  let position = html.indexOf(manifest.engine);
  for (const item of start) {
    const next = html.indexOf('./' + item.file);
    if (next < position) fail(`bundle missing or out of order: ${item.file}`);
    position = next;
  }
}

// The shipped engine must remain byte-identical to upstream Three.js r152
// (package version 0.152.2) and load before any game scripts.
const engineRef = './assets/third-party/three-r152/three.min.js';
const engineTag = '<script src="' + engineRef + '"></script>';
if (!html.includes(engineTag) || html.indexOf(engineTag) > html.indexOf(manifest ? './bundle/game-1.js' : './src/config.js')) {
  fail('pinned local Three.js engine missing or loaded out of order');
}
if (/<script\b[^>]*src=["']https?:[^"']*three(?:\.min)?\.js/i.test(html)) {
  fail('external Three.js runtime dependency reintroduced');
}
for (const [relative, expected] of [
  ['assets/third-party/three-r152/three.min.js', '9b710208dc42d1a2050576d0632791ab572c2778'],
  ['assets/third-party/three-r152/LICENSE.txt', 'd07e209686512b9ac93d7df5481a4a6f622093e7']
]) {
  const file = path.join(rootDir, relative);
  if (!fs.existsSync(file)) { fail('missing vendored file: ' + relative); continue; }
  const bytes = fs.readFileSync(file);
  const gitBlobSha = crypto.createHash('sha1')
    .update('blob ' + bytes.length + '\0').update(bytes).digest('hex');
  if (gitBlobSha !== expected) fail('vendored file differs from reviewed upstream: ' + relative);
}

const refs = [];
for (const match of html.matchAll(/<(?:script|link)\b[^>]+(?:src|href)=["']([^"']+)["']/gi)) {
  const ref = match[1];
  if (!ref || /^(?:https?:|data:|blob:|#)/i.test(ref)) continue;
  refs.push(ref.split(/[?#]/)[0]);
}

const duplicates = refs.filter((value, index) => refs.indexOf(value) !== index);
if (duplicates.length) fail(`duplicate local asset refs: ${[...new Set(duplicates)].join(', ')}`);

for (const ref of refs) {
  const normalized = ref.replace(/^\.\//, '');
  const target = path.resolve(rootDir, normalized);
  if (!target.startsWith(rootDir + path.sep) && target !== rootDir) {
    fail(`asset escapes root: ${ref}`);
    continue;
  }
  if (!fs.existsSync(target) || !fs.statSync(target).isFile()) fail(`missing local asset: ${ref}`);
}

const coreIndex = graph.indexOf('./src/ui/save-recovery-core.js');
const runtimeIndex = graph.indexOf('./src/ui/save-recovery-runtime.js');
const releaseIndex = graph.indexOf('./src/ui/release-marker-runtime.js');
if (coreIndex < 0 || runtimeIndex < 0 || coreIndex > runtimeIndex) fail('save recovery script order is invalid');
if (releaseIndex < runtimeIndex) fail('release marker must load after save recovery runtime');

if (/swimRing\.googleMaps3d\.apiKey\s*[=:]\s*["'][^"']+/i.test(html)) {
  fail('possible Google API key literal found in index');
}

if (!process.exitCode) {
  console.log(`Release smoke PASS · ${expectedVersion} · ${refs.length} local assets · root ${rootDir}`);
}

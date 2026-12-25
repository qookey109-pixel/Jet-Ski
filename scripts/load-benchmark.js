'use strict';

// Compares loading the source page (what GitHub Pages serves from the main branch) with dist/.
// Serves both over HTTPS + HTTP/2 + gzip like GitHub Pages, on this machine, with Chromium's network and
// CPU throttling. It is a repeatable comparison, not a measurement of a real phone.
const fs = require('fs');
const os = require('os');
const path = require('path');
const zlib = require('zlib');
const http2 = require('http2');
const { execFileSync } = require('child_process');
const { chromium } = require('playwright');
const { MIME, safePath } = require('./static-server.js');

const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, 'artifacts', 'load-benchmark');
const RUNS = Number(process.env.LOAD_RUNS) || 5;
const VARIANTS = [['before', ROOT], ['after', path.join(ROOT, 'dist')]];
const PROFILES = [
  { name: 'slow-4g', latency: 150, kbps: 1638, cpu: 4 },
  { name: 'fast-4g', latency: 60, kbps: 9000, cpu: 4 }
];

function certificate() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'jetski-load-'));
  const key = path.join(dir, 'key.pem'), cert = path.join(dir, 'cert.pem');
  execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '2', '-subj', '/CN=localhost', '-keyout', key, '-out', cert], { stdio: 'ignore' });
  return { key: fs.readFileSync(key), cert: fs.readFileSync(cert) };
}

function serve(root, tls) {
  const cache = new Map();
  const server = http2.createSecureServer(tls, (req, res) => {
    const file = safePath(root, req.url);
    if (!file || !fs.existsSync(file) || !fs.statSync(file).isFile()) { res.writeHead(404); res.end(); return; }
    if (!cache.has(file)) cache.set(file, zlib.gzipSync(fs.readFileSync(file)));
    res.writeHead(200, {
      'content-type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream',
      'content-encoding': 'gzip', 'cache-control': 'max-age=600'
    });
    res.end(cache.get(file));
  });
  return new Promise(resolve => server.listen(0, '127.0.0.1', () => resolve({ server, url: `https://localhost:${server.address().port}/` })));
}

async function measure(browser, url, profile) {
  const context = await browser.newContext({ viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true, ignoreHTTPSErrors: true });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(String(error)));
  await page.addInitScript(() => {
    const marks = window.__load = {};
    const frame = () => {
      const now = performance.now();
      if (!marks.menu && window.JETSKI_RELEASE && document.querySelector('[data-jr-screen="menu"].show')) marks.menu = now;
      if (!marks.complete && marks.menu && window.JETSKI_ZH_HANT && window.JETSKI_TROPICAL_ARCADE && window.JETSKI_TROPICAL_ISLANDS && window.JETSKI_TROPICAL_POLISH && window.JETSKI_ARCADE_FEEDBACK) marks.complete = now;
      if (!marks.complete) requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  });
  const cdp = await context.newCDPSession(page);
  const own = new Set();
  let requests = 0, bytes = 0;
  cdp.on('Network.requestWillBeSent', event => { if (event.request.url.startsWith(url) && !/favicon/.test(event.request.url)) { own.add(event.requestId); requests += 1; } });
  cdp.on('Network.loadingFinished', event => { if (own.has(event.requestId)) bytes += event.encodedDataLength; });
  await cdp.send('Network.enable');
  await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: profile.latency, downloadThroughput: profile.kbps * 1000 / 8, uploadThroughput: 750 * 1000 / 8 });
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: profile.cpu });
  await page.goto(url, { waitUntil: 'commit', timeout: 60000 });
  await page.waitForFunction(() => window.__load.complete, null, { timeout: 90000, polling: 250 });
  const times = await page.evaluate(() => {
    const paint = performance.getEntriesByName('first-contentful-paint')[0];
    return { firstPaint: paint ? paint.startTime : null, menu: window.__load.menu, complete: window.__load.complete };
  });
  await context.close();
  if (errors.length) throw new Error('Page errors: ' + errors.join(' | '));
  return { requests, bytes, ...times };
}

function median(values) {
  const sorted = values.filter(Number.isFinite).sort((a, b) => a - b);
  return sorted.length ? Math.round(sorted[Math.floor(sorted.length / 2)]) : null;
}

async function main() {
  if (!fs.existsSync(path.join(ROOT, 'dist', 'index.html'))) throw new Error('dist/index.html not found. Run npm run build first.');
  const tls = certificate();
  const sites = [];
  for (const [name, root] of VARIANTS) sites.push({ name, ...await serve(root, tls) });
  // External services (map data, remote water texture) are cut off so they cannot skew the comparison.
  const browser = await chromium.launch({ headless: true, args: ['--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE localhost', '--enable-unsafe-swiftshader'] });
  const report = [];
  try {
    for (const profile of PROFILES) {
      const samples = { before: [], after: [] };
      for (let run = 0; run < RUNS; run++) {
        for (const site of sites) samples[site.name].push(await measure(browser, site.url, profile));
      }
      for (const site of sites) {
        const rows = samples[site.name];
        const row = { profile: profile.name, variant: site.name, runs: RUNS };
        for (const key of ['requests', 'bytes', 'firstPaint', 'menu', 'complete']) row[key] = median(rows.map(item => item[key]));
        row.menuRuns = rows.map(item => Math.round(item.menu));
        report.push(row);
        console.log('LOAD_BENCHMARK ' + JSON.stringify(row));
      }
    }
  } finally {
    await browser.close();
    for (const site of sites) site.server.close();
  }
  fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify({ profiles: PROFILES, report }, null, 2));
  // Counts are deterministic, so they guard against the bundle silently falling apart. Times are reported only.
  const after = report.find(row => row.variant === 'after');
  if (after.requests > 15) throw new Error(`Production start needs ${after.requests} requests; expected 15 or fewer.`);
}

main().then(() => process.exit(0), error => { console.error(error && error.stack || error); process.exit(1); });

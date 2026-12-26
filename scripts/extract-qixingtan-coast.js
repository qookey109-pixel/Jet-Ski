'use strict';

// Rebuilds assets/coast/qixingtan-moi-v1.js. Development only: nothing in the game or the
// build runs this. Download and unpack the pinned npm package first, then:
//   npm pack taiwan-atlas@0.0.1 && tar xzf taiwan-atlas-0.0.1.tgz -C <empty folder>
//   node scripts/extract-qixingtan-coast.js <empty folder>/package/villages-mercator-10t.json
//
// Release 0.0.1 is the one with the finest shoreline (about one point every 30 m); later
// releases keep about one point every 400 m here. Its Mercator file is projected, so the
// known projection of that release is undone below. On 918 boundary corners in Hualien that
// also exist in the package's longitude/latitude file, the result agrees within 2.5 m.
const fs = require('fs');
const path = require('path');

const VIEW = Object.freeze({ west: 121.60, east: 121.66, south: 24.0015, north: 24.0935 });
const TOLERANCE_M = 4;
const EARTH_RADIUS_M = 6378137;
const RAD = Math.PI / 180;

// Inverse of d3.geoMercator().rotate([-120.97, -23.60]).scale(10000).translate([275, 300]).
function unproject([px, py]) {
  const lambda = (px - 275) / 10000;
  const phi = 2 * Math.atan(Math.exp((300 - py) / 10000)) - Math.PI / 2;
  const tilt = -23.60 * RAD;
  const x = Math.cos(lambda) * Math.cos(phi), y = Math.sin(lambda) * Math.cos(phi), z = Math.sin(phi);
  return {
    lat: Math.asin(z * Math.cos(tilt) - x * Math.sin(tilt)) / RAD,
    lon: Math.atan2(y, x * Math.cos(tilt) + z * Math.sin(tilt)) / RAD + 120.97
  };
}

function decodeArc(topology, index) {
  const { scale, translate } = topology.transform;
  let x = 0, y = 0;
  return topology.arcs[index].map(([dx, dy]) => {
    x += dx; y += dy;
    return [x * scale[0] + translate[0], y * scale[1] + translate[1]];
  });
}

// A border used by one village only has no village on its other side: it is the shoreline.
function outerArcs(topology) {
  const uses = new Map();
  const visit = value => Array.isArray(value) ? value.forEach(visit)
    : uses.set(value < 0 ? ~value : value, (uses.get(value < 0 ? ~value : value) || 0) + 1);
  for (const village of topology.objects.villages.geometries) if (village.arcs) visit(village.arcs);
  return [...uses].filter(([, count]) => count === 1).map(([index]) => index);
}

function toMetres(p) {
  return { x: p.lon * RAD * EARTH_RADIUS_M * Math.cos(24.03 * RAD), y: p.lat * RAD * EARTH_RADIUS_M };
}

function thin(points, tolerance) {
  if (points.length < 3) return points;
  const a = toMetres(points[0]), b = toMetres(points[points.length - 1]);
  const dx = b.x - a.x, dy = b.y - a.y, length2 = dx * dx + dy * dy || 1;
  let worst = 0, at = 0;
  for (let i = 1; i < points.length - 1; i++) {
    const p = toMetres(points[i]);
    const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / length2));
    const distance = Math.hypot(p.x - a.x - dx * t, p.y - a.y - dy * t);
    if (distance > worst) { worst = distance; at = i; }
  }
  if (worst <= tolerance) return [points[0], points[points.length - 1]];
  return thin(points.slice(0, at + 1), tolerance).concat(thin(points.slice(at), tolerance).slice(1));
}

function extract(topology) {
  const inView = p => p.lon > VIEW.west && p.lon < VIEW.east && p.lat > VIEW.south && p.lat < VIEW.north;
  const pieces = outerArcs(topology).map(index => decodeArc(topology, index))
    .filter(arc => arc.some(p => inView(unproject(p))));
  // South to north, so land is on the left and water on the right, as the game expects.
  let line = pieces.sort((a, b) => Math.max(...b.map(p => p[1])) - Math.max(...a.map(p => p[1])))[0];
  const rest = pieces.slice(1);
  const same = (p, q) => p[0] === q[0] && p[1] === q[1];
  while (rest.length) {
    const found = rest.findIndex(arc => [arc[0], arc[arc.length - 1]].some(end =>
      same(end, line[0]) || same(end, line[line.length - 1])));
    if (found < 0) throw new Error('The shoreline is not one connected line.');
    let next = rest.splice(found, 1)[0];
    if (same(next[0], line[0]) || same(next[next.length - 1], line[0])) line = line.slice().reverse();
    if (!same(next[0], line[line.length - 1])) next = next.slice().reverse();
    line = line.concat(next.slice(1));
  }
  let points = line.map(unproject);
  if (points[0].lat > points[points.length - 1].lat) points.reverse();
  // Everything south of the last point below the view is Hualien Port, which is left out.
  points = points.slice(points.reduce((last, p, i) => p.lat <= VIEW.south ? i : last, -1) + 1).filter(inView);
  return { detailed: points, points: thin(points, TOLERANCE_M) };
}

if (require.main === module) {
  const { detailed, points } = extract(JSON.parse(fs.readFileSync(path.resolve(process.argv[2]), 'utf8')));
  const snapshot = {
    source: 'https://data.gov.tw/dataset/7438',
    dataset: '村里界圖(TWD97經緯度)',
    provider: '內政部國土測繪中心',
    via: 'npm taiwan-atlas@0.0.1 (2020-12-04), villages-mercator-10t.json',
    retrievedAt: '2026-12-25',
    license: 'OGDL-Taiwan-1.0',
    licenseUrl: 'https://data.gov.tw/license',
    attribution: '內政部國土測繪中心 2020 村里界圖(TWD97經緯度)',
    changes: 'Shoreline part only, Hualien Port left out, thinned to 4 m.',
    elements: [{
      type: 'way', id: 'moi-village-shoreline', tags: { natural: 'coastline' },
      geometry: points.map(p => ({ lat: Number(p.lat.toFixed(6)), lon: Number(p.lon.toFixed(6)) }))
    }]
  };
  const out = path.resolve(__dirname, '../assets/coast/qixingtan-moi-v1.js');
  fs.writeFileSync(out, [
    '/*! 內政部國土測繪中心 2020 村里界圖(TWD97經緯度) — 政府資料開放授權條款第1版 https://data.gov.tw/license',
    ' * via taiwan-atlas (Daniel Kao, MIT). Details: THIRD_PARTY_ASSETS.md */',
    ';globalThis.JETSKI_QIXINGTAN_COAST_SNAPSHOT = ' + JSON.stringify(snapshot) + ';', ''
  ].join('\n'));
  console.log(`${detailed.length} shoreline points, ${points.length} kept, ${fs.statSync(out).size} bytes`);
}

module.exports = { extract, unproject, thin };

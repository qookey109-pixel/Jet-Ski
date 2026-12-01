'use strict';

// Award Edition A1: decimal byte budgets. Gzip is a reproducible estimate,
// not a measurement of actual browser transfer or GitHub Pages compression.
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const LIMITS = Object.freeze({ targetPackage: 3000000, maxPackage: 5000000, maxCoreGzip: 1000000 });

function measureRelease(root) {
  const files = [];
  function walk(dir) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const file = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(file);
      else if (entry.isFile()) {
        const bytes = fs.readFileSync(file);
        const relative = path.relative(root, file).split(path.sep).join('/');
        const core = /\.(?:js|mjs|css|html)$/i.test(relative);
        files.push({ path: relative, bytes: bytes.length, coreGzip: core ? zlib.gzipSync(bytes, { level: 9 }).length : 0 });
      }
      else throw new Error('Unexpected release entry: ' + file);
    }
  }
  walk(root);
  if (!files.some(file => file.path === 'index.html')) throw new Error('Release budget: missing index.html');
  const packageBytes = files.reduce((sum, file) => sum + file.bytes, 0);
  const coreGzipBytes = files.reduce((sum, file) => sum + file.coreGzip, 0);
  return {
    limits: LIMITS, files: files.length, packageBytes, coreGzipBytes,
    targetMet: packageBytes <= LIMITS.targetPackage,
    largest: files.sort((a, b) => b.bytes - a.bytes || a.path.localeCompare(b.path)).slice(0, 10),
    passed: packageBytes <= LIMITS.maxPackage && coreGzipBytes <= LIMITS.maxCoreGzip
  };
}

function enforceRelease(root) {
  const report = measureRelease(root);
  console.log('AWARD_RELEASE_BUDGET ' + JSON.stringify(report));
  if (!report.passed) throw new Error('Release exceeds lightweight package/core gzip budget; optimize before release.');
  return report;
}

module.exports = { LIMITS, measureRelease, enforceRelease };
if (require.main === module) enforceRelease(path.resolve(process.argv[2] || 'dist'));

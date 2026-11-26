import { readFileSync, existsSync, readdirSync, writeFileSync, mkdirSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import pixelmatch from 'pixelmatch';
import { PNG } from 'pngjs';

const BEFORE = resolve('snapshots/before');
const AFTER = resolve(process.argv[2] || 'snapshots/g2');
const DIFF = resolve('snapshots/diff');
const THRESHOLD = 0.001;

if (!existsSync(AFTER)) { console.error('missing after dir: ' + AFTER); process.exit(2); }
if (!existsSync(DIFF)) mkdirSync(DIFF, { recursive: true });

let pairs = 0;
let failed = 0;
const rows = [];

for (const vp of readdirSync(BEFORE)) {
  const beforeDir = resolve(BEFORE, vp);
  const afterDir = resolve(AFTER, vp);
  if (!existsSync(afterDir)) { rows.push('MISSING DIR  ' + vp); failed++; continue; }

  for (const file of readdirSync(beforeDir)) {
    if (!file.endsWith('.png')) continue;
    const afterPath = resolve(afterDir, file);
    if (!existsSync(afterPath)) { rows.push('MISSING  ' + vp + '/' + file); failed++; continue; }

    const a = PNG.sync.read(readFileSync(resolve(beforeDir, file)));
    const b = PNG.sync.read(readFileSync(afterPath));
    pairs++;

    if (a.width !== b.width || a.height !== b.height) {
      rows.push('SIZE     ' + vp + '/' + file + '  ' + a.width + 'x' + a.height + ' -> ' + b.width + 'x' + b.height);
      failed++;
      continue;
    }

    const diff = new PNG({ width: a.width, height: a.height });
    const n = pixelmatch(a.data, b.data, diff.data, a.width, a.height, { threshold: 0.1, includeAA: false });
    const ratio = n / (a.width * a.height);

    if (ratio > THRESHOLD) {
      const outPath = resolve(DIFF, vp, file);
      mkdirSync(dirname(outPath), { recursive: true });
      writeFileSync(outPath, PNG.sync.write(diff));
      rows.push('DIFF     ' + vp + '/' + file + '  ' + (ratio * 100).toFixed(3) + '%  (' + n + ' px)');
      failed++;
    } else {
      rows.push('SAME     ' + vp + '/' + file + '  ' + (ratio * 100).toFixed(4) + '%');
    }
  }
}

if (pairs === 0) { console.error('ABORT: zero pairs compared'); process.exit(2); }

console.log('PIXEL COMPARISON  before vs ' + AFTER);
console.log('='.repeat(72));
for (const r of rows) console.log(r);
console.log('='.repeat(72));
console.log('pairs: ' + pairs + '  changed: ' + failed + '  threshold: ' + (THRESHOLD * 100).toFixed(1) + '%');

if (failed > 0) { console.log('\nRESULT: FAIL'); process.exit(1); }
console.log('\nRESULT: PASS');

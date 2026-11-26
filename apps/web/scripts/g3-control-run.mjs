import { readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import pixelmatch from 'pixelmatch';
import { PNG } from 'pngjs';

const BEFORE = resolve('snapshots/before');
const A = resolve('snapshots/g3-after');
const B = resolve('snapshots/g3-after2');
const SIDEBAR_MAX_X = 260;

function compare(dirA, dirB) {
  let sidebar = 0, outside = 0;
  const detail = [];
  for (const vp of readdirSync(BEFORE)) {
    for (const file of readdirSync(resolve(dirA, vp))) {
      if (!file.endsWith('.png')) continue;
      const a = PNG.sync.read(readFileSync(resolve(dirA, vp, file)));
      const b = PNG.sync.read(readFileSync(resolve(dirB, vp, file)));
      if (a.width !== b.width || a.height !== b.height) { detail.push(`SIZE ${vp}/${file}`); continue; }

      const out = new PNG({ width: a.width, height: a.height });
      for (let i = 0; i < out.data.length; i += 4) out.data[i + 3] = 0;
      pixelmatch(a.data, b.data, out.data, a.width, a.height, { threshold: 0.1, includeAA: false, diffColor: [255, 0, 0] });

      let i2 = 0, o2 = 0;
      const outsidePts = [];
      for (let y = 0; y < a.height; y++) {
        for (let x = 0; x < a.width; x++) {
          const i = (a.width * y + x) << 2;
          if (!(out.data[i] === 255 && out.data[i + 1] === 0 && out.data[i + 2] === 0)) continue;
          if (x <= SIDEBAR_MAX_X) i2++;
          else { o2++; outsidePts.push([x, y]); }
        }
      }
      sidebar += i2;
      outside += o2;
      if (o2) detail.push(`${vp}/${file}: ${o2} px outside at ${JSON.stringify(outsidePts.slice(0, 3))}`);
    }
  }
  return { sidebar, outside, detail };
}

const sameBuild = compare(A, B);
console.log('CONTROL RUN — same build, two consecutive captures');
console.log('  sidebar diff:', sameBuild.sidebar, '(should be 0, sidebar did not change)');
console.log('  outside diff:', sameBuild.outside);
for (const d of sameBuild.detail) console.log('   ', d);
console.log('');
console.log(sameBuild.outside === 0
  ? 'CONTROL PASS — same build is pixel-identical outside the sidebar'
  : 'CONTROL: the above pixels are volatile across runs, not caused by G3');

const g3 = compare(BEFORE, A);
console.log('\nG3 RESULT');
console.log('  sidebar diff:', g3.sidebar);
console.log('  outside diff:', g3.outside);
for (const d of g3.detail) console.log('   ', d);

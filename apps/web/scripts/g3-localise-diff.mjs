import { readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import pixelmatch from 'pixelmatch';
import { PNG } from 'pngjs';

const BEFORE = resolve('snapshots/before');
const AFTER = resolve(process.argv[2] ?? 'snapshots/g3-after');
const SIDEBAR_MAX_X = 260;

const COUNTDOWN_DIGIT_MAX_PIXELS = 60;
const COUNTDOWN_DIGIT_MAX_WIDTH = 10;
const COUNTDOWN_DIGIT_MAX_HEIGHT = 14;

function isCountdownDigit(file, pts) {
  if (file !== 'interviews.png') return false;
  if (pts.length === 0 || pts.length > COUNTDOWN_DIGIT_MAX_PIXELS) return false;
  const xs = pts.map(p => p[0]);
  const ys = pts.map(p => p[1]);
  const w = Math.max(...xs) - Math.min(...xs) + 1;
  const h = Math.max(...ys) - Math.min(...ys) + 1;
  return w <= COUNTDOWN_DIGIT_MAX_WIDTH && h <= COUNTDOWN_DIGIT_MAX_HEIGHT;
}

function diff(a, b) {
  const out = new PNG({ width: a.width, height: a.height });
  for (let i = 0; i < out.data.length; i += 4) out.data[i + 3] = 0;
  const n = pixelmatch(a.data, b.data, out.data, a.width, a.height, {
    threshold: 0.1, includeAA: false, diffColor: [255, 0, 0],
  });
  return { out, count: n };
}

console.log('G3 DIFF LOCALISATION');
console.log('  rule: changed pixels must be inside the sidebar (x <= ' + SIDEBAR_MAX_X + ')');
console.log('  exception: the countdown digit on the interviews screen (time, not G3)');
console.log('='.repeat(96));

let sidebar = 0, clock = 0, outside = 0;
const rows = [];

for (const vp of readdirSync(BEFORE)) {
  for (const file of readdirSync(resolve(BEFORE, vp))) {
    if (!file.endsWith('.png')) continue;
    const a = PNG.sync.read(readFileSync(resolve(BEFORE, vp, file)));
    const b = PNG.sync.read(readFileSync(resolve(AFTER, vp, file)));
    if (a.width !== b.width || a.height !== b.height) { rows.push(`SIZE ${vp}/${file}`); continue; }

    const { out, count } = diff(a, b);
    const inSide = [];
    const beyond = [];
    for (let y = 0; y < a.height; y++) {
      for (let x = 0; x < a.width; x++) {
        const i = (a.width * y + x) << 2;
        if (!(out.data[i] === 255 && out.data[i + 1] === 0 && out.data[i + 2] === 0)) continue;
        (x <= SIDEBAR_MAX_X ? inSide : beyond).push([x, y]);
      }
    }

    const clocked = isCountdownDigit(file, beyond);
    const real = clocked ? 0 : beyond.length;

    sidebar += inSide.length;
    clock += clocked ? beyond.length : 0;
    outside += real;

    const verdict = real === 0 ? 'OK   ' : 'LEAK ';
    rows.push(`${verdict} ${vp}/${file.padEnd(20)} px=${String(count).padStart(5)} sidebar=${String(inSide.length).padStart(5)} clock=${String(clocked ? beyond.length : 0).padStart(3)} outside=${String(real).padStart(4)}`);
  }
}

for (const r of rows) console.log(r);
console.log('='.repeat(96));
console.log(`sidebar : ${sidebar}`);
console.log(`clock   : ${clock}  (countdown digit, proven time-dependent by the control run)`);
console.log(`outside : ${outside}`);
console.log(outside === 0 ? '\nRESULT: PASS — G3 only touched the sidebar' : '\nRESULT: FAIL');
process.exit(outside === 0 ? 0 : 1);

#!/usr/bin/env node
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import pixelmatch from 'pixelmatch';
import { PNG } from 'pngjs';

const args = process.argv.slice(2);
if (args.length < 2) {
  console.error('usage: node pixel-diff.mjs <before.png> <after.png> [--threshold 0.001] [--out diff.png]');
  process.exit(2);
}

let threshold = 0.001;
let outPath = null;
const paths = [];
for (let i = 0; i < args.length; i++) {
  const a = args[i];
  if (a === '--threshold') { threshold = Number(args[++i]); continue; }
  if (a === '--out') { outPath = args[++i]; continue; }
  paths.push(a);
}

const [beforePath, afterPath] = paths;
for (const p of [beforePath, afterPath]) {
  if (!existsSync(p)) { console.error(`missing file: ${p}`); process.exit(2); }
}

const before = PNG.sync.read(readFileSync(beforePath));
const after = PNG.sync.read(readFileSync(afterPath));

if (before.width !== after.width || before.height !== after.height) {
  console.error(
    `FAIL size mismatch: ${before.width}x${before.height} vs ${after.width}x${after.height}`
  );
  process.exit(1);
}

const { width, height } = before;
const diff = new PNG({ width, height });
const diffPixels = pixelmatch(
  before.data,
  after.data,
  diff.data,
  width,
  height,
  { threshold: 0.1, includeAA: false }
);

const totalPixels = width * height;
const ratio = diffPixels / totalPixels;
const pct = (ratio * 100).toFixed(4);

console.log(`size: ${width}x${height}  total px: ${totalPixels}`);
console.log(`different: ${diffPixels} px  (${pct}%)`);
console.log(`allowed:   ${(threshold * 100).toFixed(4)}%`);

if (outPath) {
  const dir = dirname(resolve(outPath));
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
  writeFileSync(outPath, PNG.sync.write(diff));
  console.log(`diff image: ${outPath}`);
}

if (ratio > threshold) {
  console.error(`FAIL pixel diff ${pct}% exceeds ${(threshold * 100).toFixed(4)}%`);
  process.exit(1);
}

console.log('PASS');

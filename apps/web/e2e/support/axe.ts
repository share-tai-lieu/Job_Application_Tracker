import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import type { Page } from '@playwright/test';

const source = gunzipSync(readFileSync(new URL('../fixtures/axe-core-4.10.3.min.js.gz', import.meta.url)));
const digest = createHash('sha256').update(source).digest('hex');
if (digest !== '880970c081707360e64f34cea25ff91892f5bc95675b0776925b9709dd8a68bb') {
  throw new Error('The pinned axe-core fixture does not match its reviewed digest');
}

export function injectAxe(page: Page) {
  return page.addScriptTag({ content: source.toString('utf8') });
}
